// Serves the game and runs multiplayer rooms. The server decides everything that happens;
// browsers only send their controls.
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { gzipSync } from 'node:zlib';
import { Room } from './shared/room.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''); // set when hosted online
const MAX_CONNECTIONS = 200, MAX_MESSAGES = 150; // messages per second from one browser
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const THREE_DIR = path.join(ROOT, 'node_modules', 'three');
const MOUNTS = [
  ['/vendor/', path.join(THREE_DIR, 'build')],
  ['/addons/', path.join(THREE_DIR, 'examples', 'jsm')],
  ['/shared/', path.join(ROOT, 'shared')],
  ['/', path.join(ROOT, 'client')],
];
const BUILT = path.join(ROOT, 'dist', 'web');
if (PUBLIC_URL && existsSync(path.join(BUILT, 'index.html'))) MOUNTS.splice(0, MOUNTS.length, ['/', BUILT]); // hosted: serve the packed version
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };

const packed = new Map(); // compressed files, kept in memory when hosted online
const server = http.createServer(async (req, res) => {
  if (req.url === '/health') return res.end('ok');
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const [prefix, base] = MOUNTS.find(([p]) => url.startsWith(p));
    const file = path.resolve(base, url.slice(prefix.length) || 'index.html');
    if (!file.startsWith(base + path.sep)) throw new Error('outside the served folders');
    const headers = { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': PUBLIC_URL && url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' };
    if (PUBLIC_URL && !file.endsWith('.woff2') && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      if (!packed.has(file)) packed.set(file, gzipSync(await readFile(file)));
      res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
      return res.end(packed.get(file));
    }
    const body = await readFile(file);
    res.writeHead(200, headers);
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map((a) => a.address)
    .sort((a, b) => b.startsWith('192.168.') - a.startsWith('192.168.'));
}

const rooms = new Map();
function openRoom(options) {
  const letters = 'BCDFGHJKLMNPQRSTVWXZ';
  let code;
  do code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  while (rooms.has(code));
  const room = new Room(code, { ...options, every: PUBLIC_URL ? 2 : 1 });
  rooms.set(code, room);
  return room;
}

function findRoom(m) {
  if (m.t === 'join') {
    const room = rooms.get(String(m.code || '').trim().toUpperCase());
    return room || 'No room has that code. Check it and try again.';
  }
  if (m.t === 'quick') {
    const waiting = [...rooms.values()].filter((r) => r.open && r.joinable).sort((a, b) => b.humans.length - a.humans.length);
    if (waiting[0]) return waiting[0];
  }
  if (rooms.size >= 50) return 'Too many rooms are open right now.';
  return openRoom({ open: m.t === 'quick', games: m.t === 'create' ? m.games : [] });
}

const wss = new WebSocketServer({ server, maxPayload: 1024 });
let lastMsg = null, lastText = ''; // everyone in a room gets the same message, so encode it once
const encode = (msg) => { if (msg !== lastMsg) { lastMsg = msg; lastText = JSON.stringify(msg); } return lastText; };
wss.on('connection', (ws) => {
  if (wss.clients.size > MAX_CONNECTIONS) return ws.close(1013, 'Server is full');
  let count = 0, second = 0;
  let room = null, me = null;
  const send = (msg) => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(encode(msg)); };
  ws.live = true;
  ws._socket?.setNoDelay(true);
  ws.on('pong', () => { ws.live = true; });
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    if (!room) return;
    room.remove(me.id);
    if (!room.humans.length) rooms.delete(room.code);
  });
  ws.on('message', (raw) => {
    const now = Math.floor(performance.now() / 1000);
    if (now !== second) { second = now; count = 0; }
    if (++count > MAX_MESSAGES) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (room) return room.handle(me, m);
    if (!['quick', 'create', 'join'].includes(m.t)) return;
    const found = findRoom(m);
    if (typeof found === 'string') return send({ t: 'error', text: found });
    const name = String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Worker';
    me = found.add({ name, look: m.look, send });
    if (!me) return send({ t: 'error', text: found.phase === 'lobby' ? 'That room is full.' : 'That shift has already started. Try again when it ends.' });
    room = found;
    send({ t: 'you', id: me.id, online: !!PUBLIC_URL, links: PUBLIC_URL ? [`${PUBLIC_URL}/?room=${room.code}`] : lanAddresses().slice(0, 2).map((a) => `http://${a}:${PORT}/?room=${room.code}`) });
    room.announce();
  });
});

let last = performance.now();
setInterval(() => {
  const now = performance.now(), elapsed = (now - last) / 1000;
  last = now;
  for (const room of rooms.values()) room.tick(elapsed);
}, 8);

setInterval(() => { // drop devices that went to sleep
  for (const ws of wss.clients) {
    if (!ws.live) { ws.terminate(); continue; }
    ws.live = false;
    ws.ping();
  }
}, 10000);

const onError = (err) => {
  console.error(err.code === 'EADDRINUSE' ? `\n  Port ${PORT} is already in use. Is the game already running in another window?\n` : err);
  process.exit(1);
};
server.on('error', onError);
wss.on('error', onError);
server.listen(PORT, () => {
  console.log(`\n  SUBLEVEL NINE is running\n\n  On this PC:     http://localhost:${PORT}`);
  for (const a of lanAddresses()) console.log(`  On your Wi-Fi:  http://${a}:${PORT}`);
  console.log('\n  Press Ctrl+C to stop.\n');
});
