// What every minigame shares: who is still in, the order they went out, and steering for bots.
import { MOVE, STEP } from '../move.js';

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const r2 = (v) => Math.round(v * 100) / 100;

// What the browsers need to act out a death: who, how, where, and which way the blow came. Without a
// direction, a body already flying from a hit keeps going that way.
export function fell(p, how, dir) {
  const v = dir || (Math.hypot(p.kx, p.kz) > 3 ? [p.kx, p.kz] : null), r = v && (Math.hypot(...v) || 1);
  return { e: 'out', id: p.id, how, x: r2(p.x), y: r2(p.y), z: r2(p.z), yaw: r2(p.yaw), ground: p.ground ? 1 : 0, ...(v && { dx: r2(v[0] / r), dz: r2(v[1] / r) }) };
}

export class Game {
  static keys = 'WASD to walk, Space to jump, click to shove.';
  static fate = ['You fell', 'fell']; // what the screen says when you, or someone else, goes out
  static death = 'shot'; // how, unless the game says otherwise: see KINDS in client/deaths.js

  constructor(players, rand, spawns) {
    Object.assign(this, { players, rand, events: [], outs: [], done: [], over: false, cycle: 0, steps: 0, stage: 'rest', t: 1.5, length: 1.5 });
    players.forEach((p, i) => {
      [p.x, p.z] = spawns[i];
      Object.assign(p, { y: 0, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, ground: true, alive: true, yaw: p.z > 0 ? 0 : Math.PI, pitch: 0, ai: {}, gone: 0 });
    });
    this.world = this.constructor.world(() => this);
  }

  get alive() { return this.players.filter((p) => p.alive); }
  go(stage, t) { this.stage = stage; this.t = this.length = t; this.events.push({ e: stage }); }

  out(p, how = p.y < -3 ? 'fall' : this.constructor.death, dir) {
    if (!p.alive || this.done.includes(p)) return;
    p.alive = false;
    this.events.push(fell(p, how, dir));
    const last = this.outs.at(-1);
    if (last && last.step === this.steps) last.list.push(p); else this.outs.push({ step: this.steps, list: [p] });
  }

  finish(p) { if (!this.done.includes(p)) { this.done.push(p); this.events.push({ e: 'finish', id: p.id }); } } // safe, and ranked by who got here first
  get racing() { return this.players.filter((p) => p.alive && !this.done.includes(p)); }

  step() {
    this.steps++;
    this.t -= STEP;
    this.play();
    for (const p of this.players) {
      if (p.alive && p.y < -5) this.out(p);
      if (!p.alive && ++p.gone === 8) p.y = -20; // out of sight, once everyone has seen where it happened
    }
    if (this.racing.length <= 1) this.over = true;
  }

  // Finishers in order, then whoever is still in (best score first), then the others, last out first.
  ranking() {
    const left = this.racing, points = (p) => this.score?.[p.id] ?? 0, tiers = [...new Set(left.map(points))].sort((a, b) => b - a);
    return [...this.done.filter((p) => this.players.includes(p)).map((p) => [p]), ...tiers.map((v) => left.filter((p) => points(p) === v)), ...this.outs.map((o) => o.list).reverse()].filter((g) => g.length);
  }
  state() { return { stage: this.stage, t: r2(Math.max(0, this.t)), len: this.length, cycle: this.cycle }; }

  // Bot controls that walk towards a point. A bot that is stuck on something sidesteps.
  walk(p, x, z, near = 0.3) {
    const ai = p.ai, i = { f: 0, s: 0, yaw: p.yaw, pitch: 0, b: 0 }, dx = x - p.x, dz = z - p.z;
    if (Math.hypot(dx, dz) < near) return i;
    const turn = wrap(Math.atan2(-dx, -dz) - p.yaw);
    i.yaw = p.yaw + Math.max(-0.16, Math.min(0.16, turn));
    i.f = Math.abs(turn) < 1.1 ? 1 : 0.25;
    ai.stuck = i.f === 1 && Math.hypot(p.x - (ai.px ?? 99), p.z - (ai.pz ?? 99)) < 0.02 ? (ai.stuck || 0) + 1 : Math.max(0, (ai.stuck || 0) - 1);
    ai.px = p.x; ai.pz = p.z;
    if (ai.stuck > 12) { ai.stuck = 0; ai.side = 30; ai.dir = this.rand() < 0.5 ? 1 : -1; }
    if (ai.side > 0) { ai.side--; i.s = ai.dir; }
    return i;
  }

  // Bot controls that look at a point. `off` is how far from it the bot is still looking.
  face(p, x, y, z, rate = 0.12) {
    const dx = x - p.x, dz = z - p.z, turn = wrap(Math.atan2(-dx, -dz) - p.yaw), up = Math.atan2(y - p.y - MOVE.eye, Math.hypot(dx, dz)) - p.pitch, lim = (v) => Math.max(-rate, Math.min(rate, v));
    return { f: 0, s: 0, yaw: p.yaw + lim(turn), pitch: p.pitch + lim(up), b: 0, off: Math.abs(turn) + Math.abs(up) };
  }
  pickOne(list) { return list[Math.floor(this.rand() * list.length)]; }
  near(p, list) { let best = null, d = Infinity; for (const q of list) { const e = Math.hypot(q.x - p.x, q.z - p.z); if (q !== p && e < d) { d = e; best = q; } } return [best, d]; }
}

// Where a worker is looking, as a line from the eyes.
export function sight(p) {
  const c = Math.cos(p.pitch);
  return { x: p.x, y: p.y + MOVE.eye, z: p.z, dx: -Math.sin(p.yaw) * c, dy: Math.sin(p.pitch), dz: -Math.cos(p.yaw) * c };
}
// Distance along a line to a box given by its middle and half sizes, or Infinity.
export function rayBox(r, x, y, z, hx, hy, hz) {
  let near = 0, far = Infinity;
  for (const [o, d, c, h] of [[r.x, r.dx, x, hx], [r.y, r.dy, y, hy], [r.z, r.dz, z, hz]]) {
    if (Math.abs(d) < 1e-6) { if (Math.abs(o - c) > h) return Infinity; continue; }
    const a = (c - h - o) / d, b = (c + h - o) / d;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : Infinity;
}
// First worker a shot from p meets, with walls [x, z, hx, hz, height] in the way. Returns { q, d }.
export function shoot(p, targets, walls) {
  const r = sight(p);
  let d = 30, q = null;
  for (const [x, z, hx, hz, h = 9] of walls) d = Math.min(d, rayBox(r, x, h / 2, z, hx, h / 2, hz));
  for (const t of targets) { const e = rayBox(r, t.x, t.y + 0.92, t.z, 0.36, 0.92, 0.36); if (t !== p && e < d) { d = e; q = t; } }
  return { q, d, line: [r.x, r.y - 0.25, r.z, r.x + r.dx * d, r.y + r.dy * d, r.z + r.dz * d].map(r2) };
}
