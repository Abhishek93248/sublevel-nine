// What every minigame shares: who is still in, the order they went out, and steering for bots.
import { STEP } from '../move.js';

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const r2 = (v) => Math.round(v * 100) / 100;

export class Game {
  static fate = ['You fell', 'fell']; // what the screen says when you, or someone else, goes out

  constructor(players, rand, spawns) {
    Object.assign(this, { players, rand, events: [], outs: [], over: false, cycle: 0, steps: 0, stage: 'rest', t: 1.5, length: 1.5 });
    players.forEach((p, i) => {
      [p.x, p.z] = spawns[i];
      Object.assign(p, { y: 0, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, ground: true, alive: true, yaw: p.z > 0 ? 0 : Math.PI, pitch: 0, ai: {}, gone: 0 });
    });
    this.world = this.constructor.world(() => this);
  }

  get alive() { return this.players.filter((p) => p.alive); }
  go(stage, t) { this.stage = stage; this.t = this.length = t; this.events.push({ e: stage }); }

  out(p) {
    p.alive = false;
    this.events.push({ e: 'out', id: p.id });
    const last = this.outs.at(-1);
    if (last && last.step === this.steps) last.list.push(p); else this.outs.push({ step: this.steps, list: [p] });
  }

  step() {
    this.steps++;
    this.t -= STEP;
    this.play();
    for (const p of this.players) {
      if (p.alive && p.y < -5) this.out(p);
      if (!p.alive && ++p.gone === 8) p.y = -20; // out of sight, once everyone has seen where it happened
    }
    if (this.alive.length <= 1) this.over = true;
  }

  ranking() { return [this.alive, ...this.outs.map((o) => o.list).reverse()].filter((g) => g.length); }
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
}
