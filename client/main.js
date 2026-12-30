// Ties it together: menus, connection, match flow and messages.
import { GAMES, GAME_IDS } from '/shared/games/index.js';
import { BTN, MOVE } from '/shared/move.js';
import { LAMPS, LOOK_PARTS, LOOK_SIZES } from '/shared/looks.js';
import { LEVERS, readyWorld } from '/shared/worlds.js';
import { prepare, setLevel, sound, unlock } from './audio.js';
import { clearJump, lock, read, startInput } from './input.js';
import { online, solo } from './net.js';
import { Pilot } from './pilot.js';
import { TIERS, View } from './view.js';

const write = (id, text) => { const e = $(id); if (e.textContent !== text) e.textContent = text; }; // the page is only laid out again when words change
const $ = (id) => document.getElementById(id), body = document.body;
function load(key, base) { try { return { ...base, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return base; } }
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private window */ } }
const settings = load('s9-settings', { mouse: 35, volume: 70, brightness: 40, auto: true, quality: 'medium', motion: !matchMedia('(prefers-reduced-motion: reduce)').matches });
const handheld = matchMedia('(pointer: coarse)').matches;
if (settings.auto || !TIERS[settings.quality]) settings.quality = handheld ? 'low' : 'medium';
const profile = load('s9-profile', { name: '', look: [0, 0, 0, 27] });
if (!Array.isArray(profile.look) || LOOK_SIZES.some((n, i) => !(profile.look[i] >= 0 && profile.look[i] < n))) profile.look = [0, 0, 0, 27];

await Promise.allSettled([document.fonts.load('40px "Saira Stencil One"'), document.fonts.load('20px "B612 Mono"')]);
let view;
try { view = new View($('view'), settings); } catch (e) { $('liftNote').textContent = 'This browser cannot draw 3D graphics. Turn on hardware acceleration in its settings, or try Chrome or Edge.'; throw e; }
let link = null, pilot = null, me = null, room = null, state = null, isSolo = false, timers = [], lastCount = 0, dead = false, allOut = false, doorRun = 0, tooSlow = false;

// ---- the world your own body collides with ----
const worlds = {};
const world = () => (room?.game && room.phase !== 'lobby' && room.phase !== 'launch' ? (worlds[room.game] ??= GAMES[room.game].world(() => state)) : readyWorld);
const free = () => ['lobby', 'launch', 'play', 'end'].includes(room?.phase) && !dead;
const playing = () => !!pilot && !!room && !$('pause').open;

// ---- screens ----
const SAMPLE = [{ id: 'a', name: 'Osric', look: [1, 2, 1, 14] }, { id: 'b', name: 'Vesna', look: [2, 1, 2, 8] }];
function show(screen) {
  view.living();
  body.dataset.screen = screen;
  view.mode = 'menu';
  view.fly = null;
  view.target = undefined;
  body.classList.remove('playing', 'cctv');
  const crew = screen === 'locker' ? [{ id: 'you', name: 'You', look: profile.look }] : [{ id: 'you', name: 'You', look: profile.look }, ...SAMPLE];
  view.setRoom('ready');
  view.setPlayers(crew, null);
  view.info = { phase: 'menu', players: [], code: '----' };
  const spots = screen === 'locker' ? [[1.4, 1.3]] : [[1.3, 0.75], [1.75, -1.2], [0.2, -1.9]];
  const p = crew.map((c, i) => [c.id, spots[i][0], 0, spots[i][1], 0, 0, 0, 0, 0, Math.atan2(spots[i][0] - 2.05, spots[i][1] - 3.9) + [0.2, -0.5, 0.35][i], 0, 3, 0]);
  view.frames = [{ at: 0, p }];
}

// ---- steel doors between rooms ----
function doors(then) {
  const d = $('doors');
  d.className = 'shut';
  void d.offsetWidth;
  d.className = 'shut close';
  const run = ++doorRun, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  (async () => {
    await wait(440);
    if (run !== doorRun) return;
    sound('slam'); view.shake = 0.6;
    await Promise.all([Promise.race([then(), wait(5000)]), wait(460)]); // they stay shut until the next room can be drawn
    if (run !== doorRun) return;
    d.className = 'shut open'; sound('shutter', 0.5);
    await wait(850);
    if (run === doorRun) d.className = '';
  })();
}

// ---- connecting ----
const handlers = { message, closed() { const had = !!room; stop(); show('crew'); $('error').textContent = had ? 'Lost the connection. Check that the server is still running, then join again.' : 'Could not reach the server.'; } };
function stop() {
  link?.close();
  timers.forEach(clearTimeout);
  timers = [];
  link = pilot = room = state = me = null;
  dead = allOut = false;
  doorRun++;
  $('doors').className = '';
  for (const id of ['brief', 'report']) $(id).classList.remove('on');
  $('prompt').textContent = $('feed').textContent = $('cam').textContent = $('links').textContent = '';
  if (document.pointerLockElement) document.exitPointerLock();
}
function begin(first) {
  $('error').textContent = '';
  if (first && (window.SOLO_BUILD || location.protocol === 'file:')) { $('error').textContent = 'This is the solo version. To work with others, run the game server and open the address it shows.'; return; }
  stop();
  isSolo = !first;
  view.look.yaw = view.look.pitch = 0;
  pilot = new Pilot((m) => link?.send(m));
  link = first ? online({ ...first, name: profile.name, look: profile.look }, handlers) : solo({ name: profile.name || 'You', look: profile.look, games: picks }, handlers);
  if (!first) lock();
}

function message(m) {
  if (m.t === 'error') { stop(); show('crew'); $('error').textContent = m.text; return; }
  if (m.t === 'you') { me = pilot.body.id = m.id; $('links').textContent = m.links.length ? `${m.online ? 'Invite' : 'On the same Wi-Fi'}: ${m.links.join(' or ')}` : ''; return; }
  if (m.t === 'room') return onRoom(m);
  if (m.t === 's' && room) onState(m);
}

// ---- match flow ----
function onRoom(m) {
  const changed = room?.phase !== m.phase || room?.roundNo !== m.roundNo;
  if (isSolo && room?.phase === 'final' && m.phase === 'lobby') { stop(); show('pick'); return; } // the shift is over: choose again
  room = m;
  body.classList.toggle('host', m.host === me);
  view.setPlayers(m.players, me);
  view.info = { ...view.info, title: GAMES[m.game]?.title, phase: m.phase, players: m.players, code: m.code, solo: isSolo, results: m.results, left: m.left };
  if (!changed) return;
  body.classList.add('playing');
  if (m.phase === 'lobby') {
    const enter = () => { body.dataset.screen = 'ready'; state = null; dead = false; firstPerson(); view.setRoom('ready'); pilot.snap(); view.look.yaw = view.look.pitch = 0; $('report').classList.remove('on'); };
    if (view.roomId === 'ready') enter(); else doors(enter);
  }
  if (m.phase === 'launch') sound('shutter');
  if (m.phase === 'intro') {
    state = null;
    pilot.snap();
    doors(() => {
      const G = GAMES[m.game];
      if (tooSlow) { tooSlow = false; if (settings.auto && settings.quality !== 'low') setDetail('low', 0.85); } // changing detail rebuilds every surface, so only while the doors are shut
      body.dataset.screen = 'game';
      dead = allOut = false;
      firstPerson();
      const drawn = view.prepare(m.game);
      pilot.snap();
      view.look.pitch = -0.12;
      view.look.yaw = spawnYaw;
      view.startFly();
      $('report').classList.remove('on');
      const [title, text, keys] = $('brief').children;
      title.textContent = G.title;
      text.textContent = G.brief;
      keys.textContent = `Round ${m.roundNo} of ${m.rounds}. ` + (body.classList.contains('touch') ? 'Left thumb walks, right thumb looks. Use is your click.' : G.keys);
      if (room?.phase === 'intro') $('brief').classList.add('on');
      return drawn;
    });
    lastCount = 9;
  }
  if (m.phase === 'play') { $('brief').classList.remove('on'); clearJump(); sound('go'); }
  if (m.phase === 'end' || m.phase === 'final') report(m);
}
let spawnYaw = 0;
function firstPerson() { view.living(); if (room) view.setPlayers(room.players, me); view.mode = 'first'; view.alive = true; view.target = undefined; body.classList.remove('cctv'); $('cam').textContent = ''; }
function securityCamera() {
  view.mode = 'cctv';
  view.outside = true;
  view.setPlayers(room.players, me);
  view.fly = null;
  view.target = undefined;
  body.classList.add('cctv');
  sound('static');
}

function report(m) {
  const final = m.phase === 'final', by = (id) => m.players.find((p) => p.id === id);
  const rows = final ? [...m.players].sort((a, b) => b.score - a.score).map((p, i, all) => ({ id: p.id, place: all.findIndex((q) => q.score === p.score) + 1, value: `${p.score} pts` })) : m.results.map((r) => ({ id: r.id, place: r.place, value: `+${r.points}` }));
  const top = rows.filter((r) => r.place === 1), won = top.some((r) => r.id === me), name = by(top[0]?.id)?.name;
  const [h, list] = $('report').children;
  h.textContent = final ? (top.length > 1 ? 'Shift ends level' : won ? 'You are kept on' : `${name} is kept on`) : top.length > 1 ? 'No sole survivor' : won ? 'You held' : `${name} held`;
  view.info.verdict = final ? 'SHIFT OVER' : top.length > 1 ? 'DRAW' : (name || 'NOBODY').toUpperCase();
  list.replaceChildren(...rows.filter((r) => by(r.id)).map((r) => {
    const p = by(r.id), li = document.createElement('li');
    li.className = p.id === me ? 'me' : '';
    li.style.setProperty('--c', LAMPS[p.look[0]][1]);
    for (const [tag, text] of [['span', r.place], ['i', ''], ['span', p.name], ['span', final ? '' : `total ${p.score}`], ['b', r.value]]) { const e = document.createElement(tag); e.textContent = text; li.append(e); }
    return li;
  }));
  let waits = 0;
  const go = () => { if (view.deaths.busy && waits++ < 20) { timers.push(setTimeout(go, 200)); return; } $('report').classList.add('on'); sound(won ? 'win' : 'lose'); };
  if (final) { $('report').classList.add('on'); if (view.mode !== 'cctv') securityCamera(); sound(won ? 'win' : 'lose'); } else timers.push(setTimeout(go, 900));
}

function onState(m) {
  const was = state?.stage;
  state = m.g;
  view.info.left = m.left;
  if (view.roomId === (room.game && !['lobby', 'launch'].includes(room.phase) ? room.game : 'ready')) view.push(m);
  view.info.lamps = room.players.map((p) => [LAMPS[p.look[0]][1], !!(m.p.find((r) => r[0] === p.id)?.[11] & 1)]);
  view.info.tally = state?.score ? room.players.map((p) => state.score[p.id] ?? 0) : null;
  const mine = m.p.find((r) => r[0] === me);
  allOut = room.phase === 'play' && room.players.every((p) => p.bot || !((m.p.find((r) => r[0] === p.id)?.[11] ?? 0) & 1));
  if (mine) {
    if (room.phase === 'intro') spawnYaw = GAMES[room.game].face ?? (mine[3] > 0 ? 0 : Math.PI);
    if (!dead) pilot.correct(mine, world());
  }
  for (const ev of m.ev) onEvent(ev, m);
  if (room.phase === 'intro') { const n = Math.ceil(m.left); if (n < lastCount && n <= 3 && n > 0) sound('beep'); lastCount = n; }
  if (state?.stage === 'dark') { const n = Math.ceil(state.t * 2); if (n !== lastCount && was === 'dark') sound('tick', 0.35 + (1 - state.t / state.len) * 0.5); lastCount = n; }
}

const nameOf = (id) => room?.players.find((p) => p.id === id)?.name ?? 'Someone';
function near(id, base = 1, ev) { // loudness and direction of something another worker did
  if (id === me || (id === undefined && ev?.x === undefined)) return [base, 0];
  const a = id === undefined ? ev : view.people.get(id), c = view.camera.position;
  if (!a) return [base * 0.4, 0];
  const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz), yaw = view.look.yaw;
  return [base / (1 + d * 0.22), (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (d + 1)];
}
let feedTimer = 0;
function feed(text) { $('feed').textContent = text; clearTimeout(feedTimer); feedTimer = setTimeout(() => { $('feed').textContent = ''; }, 2600); }

const TELL = { // what each thing that happens says to you, and to everyone else
  finish: ['You made it', (n) => `${n} made it`], found: ['You have the injector. Jab someone!', (n) => `${n} has the injector. Run!`], empty: ['Nothing useful'], armed: ['Your nail gun is loaded', (n) => `${n} has a nail gun`],
  gunner: ['You are on the gun', (n) => `${n} is on the gun`], hit: ['You were hit. Back to the start', (n) => `${n} was hit`], jam: ['Your arrows were turned red', (n) => `${n}'s arrows were turned red`], cough: ['You choked'], swap: [null, 'A lamp changed'],
};
const LOUD = ['swap', 'signal', 'train', 'open', 'press', 'found', 'jab', 'gunner', 'rule', 'rustle', 'watch', 'study', 'carve', 'judge', 'count', 'armed', 'jam', 'finish', 'hunt'];
const NEARBY = ['ping', 'saw', 'clang', 'throw', 'thud', 'rummage', 'empty', 'fire', 'hit', 'stepup', 'slip', 'burn', 'pack', 'wrong', 'fork', 'eat', 'inhale', 'exhale', 'perfect', 'puffed', 'cough', 'chip'];
const OWN = ['stepup', 'burn', 'pack', 'fork', 'eat', 'inhale', 'exhale', 'puffed']; // quiet when somebody else does it
function onEvent(ev, m) {
  view.event(ev);
  if (LOUD.includes(ev.e)) sound(ev.e);
  if (NEARBY.includes(ev.e)) sound(ev.e, ...near(ev.id, OWN.includes(ev.e) && ev.id !== me ? 0.25 : 1, ev));
  if (TELL[ev.e]) { const [mine, other] = TELL[ev.e], text = ev.id !== undefined && ev.id === me ? mine : typeof other === 'function' ? other(nameOf(ev.id)) : other; if (text) feed(text); }
  if (ev.e === 'gunner') { view.look.yaw = ev.id === me ? Math.PI : 0; view.look.pitch = ev.id === me ? -0.12 : 0; }
  if (ev.e === 'fire' && ev.id === me) view.shake = Math.max(view.shake, 0.5);
  if (['hit', 'wrong', 'slip', 'cough'].includes(ev.e) && ev.id === me) { view.pain = 1; view.shake = Math.max(view.shake, 0.6); }
  if (['show', 'dark', 'reset', 'warn', 'turn', 'arm', 'call', 'beam'].includes(ev.e)) sound(ev.e);
  if (ev.e === 'blast') { sound('blast'); view.shake = 0.6; }
  if (ev.e === 'boom') { sound('boom', ...near(ev.id, 1.6)); view.shake = 1; }
  if (['pick', 'plug', 'spill', 'pass', 'spot', 'grab', 'home', 'strike'].includes(ev.e)) sound(ev.e, ...near(ev.id));
  if (ev.e === 'spot' && ev.id === me) feed('Get out of the light');
  if (ev.e === 'beam') feed('Another beam');
  if (ev.e === 'strike') feed(ev.id === me ? 'Last there. One life left' : `${nameOf(ev.id)} was last`);
  if (ev.e === 'pick' && ev.id === me && room.game === 'fuserun') feed('Take it to the socket in your colour');
  if (ev.e === 'spill' && ev.id === me) feed('You dropped it');
  if (ev.e === 'plug' && !ev.quiet) feed(`${ev.id === me ? 'You have' : `${nameOf(ev.id)} has`} ${m.g?.score?.[ev.id] ?? ''} in`);
  if (ev.e === 'pass') feed(ev.id === me ? room.game === 'hotcore' ? 'You have the core. Throw it!' : 'You have it' : `${nameOf(ev.id)} has the core`);
  if (ev.e === 'drop') { sound('drop'); view.shake = 0.85; }
  if (ev.e === 'lever') sound('lever', ...near(ev.id));
  if (ev.e === 'shove') { sound('shove', ...near(ev.id)); if (ev.id !== me) view.people.get(ev.id)?.body.shove(); }
  if (ev.e === 'shoved') { sound('shoved', ...near(ev.id)); if (ev.id === me) { view.shake = 0.8; view.pain = 1; } }
  if (ev.e === 'alone') feed('You need at least one more worker. Press Esc to add an automated one.');
  if (ev.e === 'out') {
    if (ev.id === me) dead = true;
    view.kill(ev, world());
    if (ev.how === 'fall') sound('out', ...near(ev.id));
  }
}

// ---- how it sounds and reads when someone loses; deaths.js says when ----
const FATES = { crush: ['The press closed on you', 'was crushed in the press'], last: ['You lost, so you were shot', 'lost, and was shot'], mines: ['You stepped on a mine', 'stepped on a mine'], grinder: ['The grinder caught you', 'was caught by the grinder'], fall: ['You fell', 'fell'] };
function cue(name, d) {
  if (!room) return;
  const [vol, pan] = d.mine ? [1, 0] : near(undefined, name === 'shot' ? 1.5 : 1, d);
  if (name === 'dark') { timers.push(setTimeout(() => { if (dead && view.mode === 'first') securityCamera(); }, 420)); return; }
  sound(DEATH_SOUND[name] || name, vol, pan);
  if (d.mine && name !== 'sentry' && name !== 'rack') { view.pain = 1; view.shake = 1; }
  if (name !== d.how) return; // the rest is for the moment it happens
  if (d.mine && ['shot', 'gunned', 'blast'].includes(name)) sound('ringing');
  const g = room.game, fate = d.ev.last ? FATES.last : name === 'crush' ? FATES.crush : g === 'mines' ? FATES[name === 'grind' ? 'grinder' : 'mines'] : GAMES[g]?.fate || FATES.fall;
  feed(d.mine ? fate[0] : `${nameOf(d.id)} ${fate[1]}`);
}
const DEATH_SOUND = { shot: 'execute', gunned: 'splat', blast: 'splat', hit: 'splat', slash: 'slice', land: 'collapse', burn: 'ablaze', poison: 'gag', choke: 'gag', fall: '' };
view.cue = cue;

// ---- your own gauge: a word or number, and a bar with an optional green band ----
let hudKey = '';
function drawHud() {
  const h = room?.phase === 'play' && !dead ? view.hud : null, box = $('gauge');
  if (!h) { if (hudKey) { hudKey = ''; box.className = ''; } return; }
  const key = [h.small, h.big, h.color, h.tone, h.lo, h.hi, h.next, h.bar === undefined].join('|');
  if (key !== hudKey) {
    hudKey = key;
    const [small, line, bar] = box.children;
    box.className = `on ${h.tone || ''}`;
    small.textContent = h.small || '';
    line.replaceChildren(...[[h.big ?? '', h.color], ...(h.next || [])].map(([text, color]) => { const b = document.createElement('b'); b.textContent = text; if (color) b.style.color = color; return b; }));
    bar.hidden = h.bar === undefined;
    Object.assign(bar.lastElementChild.style, { display: h.lo === undefined ? 'none' : 'block', left: `${(h.lo || 0) * 100}%`, width: `${((h.hi || 0) - (h.lo || 0)) * 100}%` });
  }
  if (h.bar !== undefined) box.children[2].firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, h.bar))})`;
}

// ---- main loop ----
let shown = null, faults = 0, last = performance.now(), spent = 0, drawn = 0, calm = 0, patience = 10, best = 1, shoveAt = 0, leverBefore = false, airBefore = false;
function readAll() {
  const i = read();
  if (i.b & BTN.act && !leverBefore) {
    const now = performance.now(), slot = room?.players.find((p) => p.id === me)?.slot, [lx, lz] = LEVERS[slot ?? 0];
    const atLever = room?.phase === 'lobby' && Math.hypot(pilot.body.x - lx, pilot.body.z - lz) < 1.9;
    if (!atLever && free() && now - shoveAt > MOVE.shoveWait * 1000) { shoveAt = now; view.shove(); }
  }
  leverBefore = !!(i.b & BTN.act);
  return i;
}
function tick() {
  const now = performance.now(), raw = (now - last) / 1000, dt = Math.min(0.05, raw);
  last = now;
  if (pilot && room && !(isSolo && $('pause').open)) {
    pilot.advance(raw, readAll, world(), free());
    if (pilot.body.ground && !airBefore && !dead) sound('land', 0.5);
    else if (!pilot.body.ground && airBefore && pilot.body.vy > 3) { sound('jump', 0.6); clearJump(); }
    airBefore = pilot.body.ground;
  }
  if (room?.phase === 'lobby') {
    const p = room.players.find((q) => q.id === me), [lx, lz] = LEVERS[p?.slot ?? 0], close = Math.hypot(pilot.body.x - lx, pilot.body.z - lz) < 1.9;
    const key = body.classList.contains('touch') ? 'Tap Use' : 'Press E';
    write('prompt', !p ? '' : close ? `${key} to ${p.ready ? 'release' : 'pull'} your lever` : p.ready ? 'Waiting for the others' : `Find the lever with your name on it, on the ${lx < 0 ? 'left' : 'right'} wall`);
  } else {
    const p = room?.phase === 'play' && !dead && pilot && state && GAMES[room.game].hint?.(state, { ...pilot.body, id: me });
    const next = isSolo && $('report').classList.contains('on') && view.info.left < (room?.phase === 'final' ? 7.4 : 4.4), key = body.classList.contains('touch') ? 'Tap Use' : 'Space or click';
    write('prompt', p || (allOut && view.mode === 'cctv' ? `${key} to skip to the result` : next ? `${key} to go on` : ''));
  }
  drawHud();
  if (view.mode === 'cctv') write('cam', `Camera 2   ${new Date().toTimeString().slice(0, 8)}`);
  view.info.wave = view.fly?.t;
  if (!room || ['lobby', 'launch'].includes(room.phase)) shown = null; else if (view.roomId === room.game) shown = state; // while the doors close, the old room must not be given the next game's state
  try { view.frame(now, dt, pilot, shown); } catch (e) { if (!faults++) console.error(e); } // one bad picture must not stop the game
  for (const s of view.steps) sound('step', ...near(s.id, s.id === me ? 0.4 : 0.6));
  if (!document.hidden && raw < 0.1) { spent += raw; drawn++; } // single long pauses don't count
  if (drawn >= 45) {
    const mean = spent / drawn;
    spent = drawn = 0;
    if (mean > 1 / 50) {
      if (calm < 4) patience = Math.min(80, patience * 2); // the last raise was too much: wait longer before the next
      calm = 0;
      slower(mean);
    } else if (++calm >= patience && view.scale < best) { calm = 0; view.scale = Math.min(best, view.scale * 1.12); view.resize(); } // it was only a passing slowdown
  }
}
// Trade resolution, then detail, for a steady picture.
function slower(mean) {
  if (view.scale > 0.6) { view.scale = Math.max(0.55, view.scale * Math.max(0.75, Math.min(0.92, Math.sqrt(0.0155 / mean)))); view.resize(); } else if (settings.auto && settings.quality !== 'low') { if (room) tooSlow = true; else setDetail('low', 0.85); }
}
function setDetail(q, scale = 1) { best = 1; settings.quality = q; view.scale = scale; view.setQuality(); drawSettings(); }

// ---- locker and settings ----
function drawParts() {
  $('parts').replaceChildren(...LOOK_PARTS.map(([title, names], part) => {
    const box = document.createElement('div'), row = document.createElement('div');
    if (names) names.forEach((name, i) => {
      const b = document.createElement('button');
      if (part === 0) { b.className = 'sw'; b.style.setProperty('--c', LAMPS[i][1]); b.setAttribute('aria-label', name); } else b.textContent = name;
      b.setAttribute('aria-pressed', profile.look[part] === i);
      b.onclick = () => { profile.look = profile.look.map((v, k) => (k === part ? i : v)); save('s9-profile', profile); drawParts(); show('locker'); $('parts').querySelectorAll('div > div')[part].children[i].focus(); };
      row.append(b);
    }); else {
      const n = Object.assign(document.createElement('input'), { value: String(profile.look[part]).padStart(2, '0'), maxLength: 2, inputMode: 'numeric' });
      n.setAttribute('aria-label', title);
      n.onchange = () => { profile.look = profile.look.map((v, k) => (k === part ? Math.max(0, Math.min(99, parseInt(n.value, 10) || 0)) : v)); save('s9-profile', profile); drawParts(); show('locker'); };
      row.append(n);
    }
    box.append(title, row);
    return box;
  }));
}
function drawSettings() { for (const b of $('quality').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === (settings.auto ? 'auto' : settings.quality)); }
for (const id of ['mouse', 'volume', 'brightness']) {
  $(id).value = settings[id];
  $(id).oninput = () => { settings[id] = +$(id).value; save('s9-settings', settings); setLevel(settings.volume / 100); view.applyLight(); };
}
$('motion').checked = settings.motion;
$('motion').onchange = () => { settings.motion = $('motion').checked; save('s9-settings', settings); };
$('quality').onclick = (e) => { if (!e.target.dataset.v) return; const v = e.target.dataset.v; settings.auto = v === 'auto'; setDetail(settings.auto ? (handheld ? 'low' : 'medium') : v); save('s9-settings', settings); };
function openPause() { if ($('pause').open) return; $('pauseTitle').textContent = room ? 'Paused' : 'Settings'; $('pause').showModal(); link?.pause?.(true); }
$('pause').addEventListener('close', () => link?.pause?.(false)); // solo shifts stop while the menu is open

// ---- choosing games ----
let picks = load('s9-picks', { list: [] }).list, pickFor = 'solo';
picks = Array.isArray(picks) ? picks.filter((id) => Object.hasOwn(GAMES, id)) : [];
const asked = new URLSearchParams(location.search).get('game');
if (Object.hasOwn(GAMES, asked || '')) picks = [asked]; // an address ending in ?game=belts arrives with that one chosen
function drawPicks() {
  const extra = Object.keys(GAMES).filter((id) => !GAME_IDS.includes(id)), n = picks.length, words = n ? `${n} game${n > 1 ? 's' : ''}` : '5 random games';
  const button = (id) => {
    const b = document.createElement('button');
    b.append(document.createElement('i'), GAMES[id].title);
    b.title = GAMES[id].brief;
    b.setAttribute('aria-pressed', picks.includes(id));
    b.onclick = () => { picks = picks.includes(id) ? picks.filter((k) => k !== id) : [...picks, id]; save('s9-picks', { list: picks }); const at = [...$('picker').querySelectorAll('button')].indexOf(b); drawPicks(); $('picker').querySelectorAll('button')[at].focus(); };
    return b;
  };
  $('picker').replaceChildren(...GAME_IDS.map(button), Object.assign(document.createElement('h3'), { textContent: 'Extra games' }), ...extra.map(button));
  $('pickNote').textContent = n ? 'Each one you chose is played once.' : 'Tap the games you want, or start with 5 at random.';
  $('pickAll').lastChild.textContent = n ? 'Clear' : 'Select all 15';
  $('pickDone').lastChild.textContent = pickFor === 'solo' ? `Start ${words}` : 'Done';
  $('crewGames').textContent = `Games in your room: ${words}`;
}

const ACTIONS = {
  solo() { pickFor = 'solo'; drawPicks(); show('pick'); }, pickCrew() { pickFor = 'crew'; drawPicks(); show('pick'); },
  pickAll() { picks = picks.length ? [] : [...GAME_IDS]; save('s9-picks', { list: picks }); drawPicks(); },
  pickDone() { if (pickFor === 'solo') begin(null); else show('crew'); }, crew() { $('error').textContent = ''; show('crew'); }, locker() { drawParts(); show('locker'); }, menu: () => show('menu'),
  settings: openPause, resume() { $('pause').close(); if (room) lock(); }, leave() { $('pause').close(); stop(); show('menu'); },
  quick: () => begin({ t: 'quick' }), create: () => begin({ t: 'create', games: picks }),
  botAdd: () => link?.send({ t: 'bots', n: 1 }), botDrop: () => link?.send({ t: 'bots', n: -1 }),
};
addEventListener('click', (e) => { unlock(); setLevel(settings.volume / 100); const b = e.target.closest('button'); if (!b) return; sound('button'); ACTIONS[b.dataset.act]?.(); });
$('name').value = profile.name;
$('name').oninput = () => { profile.name = $('name').value.trim(); save('s9-profile', profile); };
$('joinForm').onsubmit = (e) => { e.preventDefault(); const code = $('code').value.trim(); if (code.length !== 4) { $('error').textContent = 'Enter the 4-letter room code.'; return; } begin({ t: 'join', code }); };

drawPicks();
startInput({ look: view.look, settings, active: playing, menu: openPause });
drawSettings();
const invite = new URLSearchParams(location.search).get('room');
if (invite) { $('code').value = invite.slice(0, 4).toUpperCase(); show('crew'); } else show('menu');

// ---- arrival: the lift ride plays while the rooms are built, then its doors open on the ready room ----
async function arrive() {
  const lift = $('lift'), began = performance.now(), ride = settings.motion ? 3600 : 0; // the ride itself is timed in style.css
  let skip = () => {};
  const skipped = new Promise((done) => { skip = done; }), stop = (e) => { if (e.type === 'keydown' && e.key === 'Tab') return; skip(true); };
  addEventListener('pointerdown', stop);
  addEventListener('keydown', stop);
  await new Promise((r) => setTimeout(r, 60));
  prepare();
  if (settings.auto) { // pick the detail this computer can draw smoothly, judging by the heaviest room
    const time = async () => { await view.warm(['loadtest']); return view.measure(); };
    let ms = await time();
    if (ms > 13 && settings.quality !== 'low') { setDetail('low'); ms = await time(); } else if (ms < 3.5 && !handheld) { setDetail('high'); ms = await time(); if (ms > 11) { setDetail('medium'); ms = 0; } }
    if (ms > 13) { view.scale = Math.max(0.6, Math.sqrt(13 / ms)); view.resize(); }
  }
  await view.warm();
  best = view.scale;
  $('liftNote').textContent = 'Click to skip';
  const early = await Promise.race([skipped, new Promise((r) => setTimeout(r, Math.max(0, ride - (performance.now() - began)), false))]);
  last = performance.now();
  if (settings.motion && !early) view.arrive = 1;
  view.renderer.setAnimationLoop(tick);
  lift.className = early || !settings.motion ? 'gone' : 'open';
  const finish = () => { removeEventListener('pointerdown', stop); removeEventListener('keydown', stop); lift.remove(); view.arrive = 0; body.classList.add('ready'); };
  if (lift.className === 'gone') return finish();
  await Promise.race([skipped, new Promise((r) => setTimeout(r, 2300))]);
  finish();
}
window.s9 = { view, get pilot() { return pilot; }, get room() { return room; }, get state() { return state; }, get me() { return me; }, get link() { return link; } };
await arrive();
