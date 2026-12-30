// The same messages either go to the server, or to a room running inside this page (solo).
import { Room } from '/shared/room.js';

export function online(first, { message, closed }) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  let open = true;
  ws.onopen = () => ws.send(JSON.stringify(first));
  ws.onmessage = (e) => { if (open) message(JSON.parse(e.data)); };
  ws.onclose = () => { if (open) closed(); };
  return { send(m) { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, close() { open = false; ws.close(); } };
}

export function solo({ name, look, games }, { message }) {
  let open = true, last = performance.now(), paused = false;
  const room = new Room('SOLO', { games }), me = room.add({ name, look, send: (m) => { const copy = JSON.stringify(m); queueMicrotask(() => open && message(JSON.parse(copy))); } });
  for (let i = 0; i < 3; i++) room.add({});
  queueMicrotask(() => { message({ t: 'you', id: me.id, links: [] }); room.announce(); me.ready = true; room.checkReady(); }); // alone, there is nobody to wait for
  const timer = setInterval(() => { const now = performance.now(); if (!paused) room.tick((now - last) / 1000); last = now; }, 8);
  return { send: (m) => room.handle(me, m), close() { open = false; clearInterval(timer); }, pause(on) { paused = on; } };
}
