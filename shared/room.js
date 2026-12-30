// A room: players walking around, readying up, playing rounds and scoring.
import { BTN, MOVE, STEP, movePlayer } from './move.js';
import { fell } from './games/base.js';
import { GAMES, GAME_IDS } from './games/index.js';
import { LEVERS, readyWorld } from './worlds.js';
import { LOOK_SIZES } from './looks.js';

export const MAX_PLAYERS = 4;
const POINTS = [3, 2, 1, 0], ROUNDS = 5;
const TIMES = { launch: 3.2, intro: 6, end: 8, final: 11 };
const NAMES = ['Osric', 'Vesna', 'Halden', 'Marrow', 'Pike', 'Ludo'];
const r3 = (v) => Math.round(v * 1000) / 1000;
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0);

export const cleanLook = (look) => LOOK_SIZES.map((size, i) => (Number.isInteger(look?.[i]) && look[i] >= 0 && look[i] < size ? look[i] : 0));

export const cleanGames = (list) => (Array.isArray(list) ? [...new Set(list)].filter((id) => typeof id === 'string' && Object.hasOwn(GAMES, id)) : []);

export class Room {
  static nextId = 1;

  constructor(code, { open = false, every = 1, only, games } = {}) {
    Object.assign(this, { games: cleanGames(games), // chosen by hand: each is played once; none chosen: five at random
      code, open, every, only, bag: [], members: [], phase: 'lobby', t: 0, clock: 0, steps: 0, game: null, roundNo: 0, results: null, events: [] });
  }

  get humans() { return this.members.filter((m) => m.send); }
  get rounds() { return this.games.length || ROUNDS; }
  get host() { return this.humans[0]?.id; }
  get joinable() { return this.phase === 'lobby' && this.humans.length < MAX_PLAYERS; }

  add({ name, look, send }) {
    if (this.phase !== 'lobby') return null;
    if (this.members.length >= MAX_PLAYERS) {
      const bot = send ? this.members.findIndex((m) => !m.send) : -1;
      if (bot < 0) return null;
      this.members.splice(bot, 1);
    }
    const slot = [0, 1, 2, 3].find((s) => !this.members.some((m) => m.slot === s)), used = new Set(this.members.map((m) => m.name));
    const m = {
      id: Room.nextId++, slot, send, bot: !send, ready: !send, score: 0, seq: 0, queue: [], credit: 0, shoveCool: 0,
      name: name || NAMES.find((n) => !used.has(n)),
      look: send ? cleanLook(look) : LOOK_SIZES.map((n) => Math.floor(Math.random() * n)),
    };
    const lamps = new Set(this.members.map((x) => x.look[0]));
    if (lamps.has(m.look[0])) m.look[0] = [...Array(LOOK_SIZES[0]).keys()].find((c) => !lamps.has(c)); // lamps tell workers apart in the dark
    this.members.push(m);
    this.place(m);
    return m;
  }

  place(m) {
    Object.assign(m, { x: [-1.5, 1.5, -0.5, 0.5][m.slot], y: 0, z: [3.2, 3.2, 4.2, 4.2][m.slot], vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, ground: true, alive: true, yaw: 0, pitch: 0, ai: {} });
    if (m.bot) { const [lx, lz] = LEVERS[m.slot]; m.x = lx * 0.78; m.z = lz + 0.3; m.yaw = lx > 0 ? 1.2 : -1.2; }
  }

  remove(id) {
    const m = this.members.find((x) => x.id === id);
    this.members = this.members.filter((x) => x !== m);
    if (this.game && m) {
      if (m.alive) { m.alive = false; this.game.outs.push({ cycle: -1, list: [m] }); }
      this.game.players = this.game.players.filter((x) => x !== m);
    }
    if (this.humans.length) { this.announce(); this.checkReady(); }
  }

  broadcast(msg) { for (const m of this.humans) m.send(msg); }

  announce() {
    this.broadcast({
      t: 'room', code: this.code, open: this.open, phase: this.phase, host: this.host, left: r3(this.t), roundNo: this.roundNo, rounds: this.rounds, games: this.games,
      game: this.game?.constructor.id, results: this.results,
      players: this.members.map(({ id, slot, name, look, score, bot, ready }) => ({ id, slot, name, look, score, bot, ready })),
    });
  }

  handle(m, msg) {
    if (msg.t === 'i' && Array.isArray(msg.a)) {
      for (const a of msg.a.slice(0, 8)) {
        if (!Array.isArray(a) || !Number.isInteger(a[0]) || a[0] <= (m.queue.at(-1)?.seq ?? m.seq)) continue;
        m.queue.push({ seq: a[0], f: num(a[1], -1, 1), s: num(a[2], -1, 1), yaw: num(a[3], -1e4, 1e4), pitch: num(a[4], -1.5, 1.5), b: a[5] & 7 });
      }
      if (m.queue.length > 24) m.queue.splice(0, m.queue.length - 24);
    }
    if (msg.t === 'games' && m.id === this.host && this.phase === 'lobby') { this.games = cleanGames(msg.list); this.bag = []; this.announce(); }
    if (msg.t === 'bots' && m.id === this.host && this.phase === 'lobby') {
      if (msg.n > 0) { if (this.members.length < MAX_PLAYERS) this.add({}); } else {
        const i = this.members.findLastIndex((x) => x.bot);
        if (i >= 0) this.members.splice(i, 1);
      }
      this.announce();
    }
  }

  checkReady() {
    if (this.phase !== 'lobby' || !this.humans.length || !this.members.every((m) => m.ready)) return;
    if (this.members.length < 2) this.events.push({ e: 'alone' });
    else this.go('launch', TIMES.launch);
  }

  go(phase, t = 0) { this.phase = phase; this.t = t; this.announce(); }

  startRound() {
    this.rush = false;
    if (!this.bag.length) { // every game once, in random order, before any comes back
      this.bag = this.games.length ? [...this.games] : [...GAME_IDS];
      for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; }
    }
    const G = GAMES[this.only] || GAMES[this.bag.pop()];
    this.roundNo++;
    this.results = null;
    this.game = new G(this.members);
    this.go('intro', TIMES.intro);
  }

  endRound() {
    this.results = [];
    let place = 0;
    for (const group of this.game.ranking()) {
      for (const p of group) {
        const points = group.length > 1 && group[0].alive === false && place === 0 ? 1 : POINTS[place] ?? 0;
        this.results.push({ id: p.id, place: place + 1, points });
        p.score += points;
      }
      place += group.length;
    }
    // Nobody walks away from losing: whoever is still standing, but did not win or reach safety, is shot.
    let n = 0;
    for (const { id, place: p } of this.results) {
      const m = this.members.find((x) => x.id === id);
      if (p === 1 || !m?.alive || this.game.done?.includes(m)) continue;
      m.alive = false;
      this.events.push({ ...fell(m, 'shot', this.game.constructor.topple), last: 1, wait: n++ * 0.6 });
    }
    this.go('end', TIMES.end);
  }

  toLobby() {
    this.game = this.results = null;
    this.bag = [];
    this.roundNo = 0;
    for (const m of this.members) { m.ready = m.bot; m.score = 0; this.place(m); }
    this.go('lobby');
  }

  get world() { return this.game ? this.game.world : readyWorld; }

  act(m) {
    if (this.phase === 'lobby') {
      const [lx, lz] = LEVERS[m.slot];
      if (Math.hypot(m.x - lx, m.z - lz) < 1.9 && !m.held) {
        m.ready = !m.ready;
        this.events.push({ e: 'lever', id: m.id });
        this.announce();
        this.checkReady();
        return;
      }
    }
    if (!m.alive || (this.phase === 'play' && this.game.act?.(m))) return; // the game may have its own use for the button
    if (m.shoveCool > 0) return;
    m.shoveCool = MOVE.shoveWait;
    this.events.push({ e: 'shove', id: m.id });
    const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
    for (const q of this.members) {
      if (q === m || !q.alive || Math.abs(q.y - m.y) > 1.1) continue;
      const dx = q.x - m.x, dz = q.z - m.z, d = Math.hypot(dx, dz);
      if (d > MOVE.shoveReach || (d > 0.4 && (dx * fx + dz * fz) / d < 0.55)) continue;
      q.kx = fx * MOVE.shoveForce;
      q.kz = fz * MOVE.shoveForce;
      q.vy = Math.max(q.vy, 1.6);
      q.ground = false;
      this.events.push({ e: 'shoved', id: q.id, by: m.id });
      if (this.phase === 'play') this.game.shoved?.(q, m);
    }
  }

  stepMember(m) {
    m.shoveCool = Math.max(0, m.shoveCool - STEP);
    const free = this.phase === 'lobby' || this.phase === 'launch' || this.phase === 'play' || this.phase === 'end';
    if (m.bot) {
      if (!free || !m.alive) return;
      const i = this.phase === 'play' && this.game ? this.game.think(m) : { f: 0, s: 0, yaw: m.yaw, pitch: 0, b: 0 };
      this.apply(m, i, free);
      return;
    }
    // One step of input per step of time, with a small allowance for uneven connections.
    m.credit = Math.min(12, m.credit + 1);
    let used = 0;
    while (m.queue.length && m.credit > 0 && used < 4) {
      const i = m.queue.shift();
      m.credit--;
      used++;
      m.seq = i.seq;
      this.apply(m, i, free);
    }
    m.idle = used ? 0 : (m.idle || 0) + 1;
    if (m.idle > 20 && free && m.alive) { movePlayer(m, { f: 0, s: 0, yaw: m.yaw, b: 0 }, this.world); m.credit = 0; } // connection stalled: gravity still applies
  }

  // Nobody has to sit and watch: with every person out, a press plays the rest at once; alone, a press moves on from the results.
  hurry() {
    if (this.phase === 'play') { if (this.steps - (this.lastOut || 0) > 150 && !this.humans.some((m) => m.alive)) this.rush = true; } else if ((this.phase === 'end' || this.phase === 'final') && this.humans.length === 1 && this.t < TIMES[this.phase] - 3.5) this.t = 0;
  }

  apply(m, i, free) {
    m.yaw = i.yaw;
    m.pitch = i.pitch;
    const pressed = i.b & BTN.act, any = i.b & (BTN.act | BTN.jump);
    if (any && !m.heldAny && m.send) this.hurry();
    m.heldAny = !!any;
    if (free && m.alive) {
      if (this.phase === 'play') this.game.input?.(m, i);
      if (pressed && !m.held) this.act(m);
      if (m.alive) movePlayer(m, i, this.world);
    }
    m.held = !!pressed;
  }

  spread() { // bodies don't overlap
    const list = this.members.filter((m) => m.alive);
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const p = list[a], q = list[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01, gap = MOVE.radius * 2;
      if (d >= gap || Math.abs(p.y - q.y) > 1.5) continue;
      const k = (gap - d) / 2 / d;
      p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k;
    }
  }

  tick(elapsed) {
    this.clock = Math.min(this.clock + elapsed, 0.2);
    let send = false;
    while (this.clock >= STEP) {
      this.clock -= STEP;
      this.steps++;
      for (const m of this.members) this.stepMember(m);
      this.spread();
      if (this.phase === 'play') {
        this.game.step();
        if (this.game.events.some((e) => e.e === 'out' && this.humans.some((m) => m.id === e.id))) this.lastOut = this.steps;
        if (this.game.events.length) this.events.push(...this.game.events.splice(0));
        if (this.game.over) this.endRound(); else if (this.rush) this.runOn();
      } else if (this.phase !== 'lobby') {
        this.t -= STEP;
        if (this.t <= 0) this.next();
      }
      if (this.steps % (this.every * 2) === 0) send = true;
    }
    if (send && !this.rush) this.sendState();
  }

  // Plays on without showing it, a slice at a time so other rooms are not held up. Only the last to go are seen going.
  runOn() {
    const began = performance.now();
    while (!this.game.over && performance.now() - began < 6) {
      for (const m of this.members) if (m.bot) this.stepMember(m);
      this.spread();
      this.game.step();
      const outs = this.game.events.splice(0).filter((e) => e.e === 'out');
      if (outs.length) this.lastSeen = outs;
    }
    if (!this.game.over) return;
    this.events.push(...(this.lastSeen || []));
    this.lastSeen = null;
    this.rush = false;
    this.endRound();
  }

  next() {
    if (this.phase === 'launch') this.startRound();
    else if (this.phase === 'intro') this.go('play');
    else if (this.phase === 'end') { if (this.roundNo < this.rounds && this.members.length > 1) this.startRound(); else this.go('final', TIMES.final); } else if (this.phase === 'final') this.toLobby();
  }

  sendState() {
    this.broadcast({
      t: 's', n: this.steps, left: r3(Math.max(0, this.t)), ev: this.events.splice(0), g: this.game ? this.game.state() : null,
      p: this.members.map((m) => [m.id, r3(m.x), r3(m.y), r3(m.z), r3(m.vx), r3(m.vy), r3(m.vz), r3(m.kx), r3(m.kz), r3(m.yaw), r3(m.pitch), (m.alive ? 1 : 0) | (m.ground ? 2 : 0), m.seq]),
    });
  }
}
