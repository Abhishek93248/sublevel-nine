// LOAD TEST: 48 plates over a shaft. Rated plates light up, the lights go out, and the rest drop.
import { fell } from './base.js';
import { MOVE, STEP } from '../move.js';
import { FLOOR, chamberWorld, tileAt, tilePos } from '../worlds.js';

const SAFE = [14, 11, 9, 7, 6, 5, 4, 3, 2, 2, 1];
const LAST = 16; // surviving this many tests is a draw

export class LoadTest {
  static id = 'loadtest';
  static title = 'Load test';
  static brief = 'Rated plates show a circle. Remember where they are. When the lights go out, stand on one.';
  static fate = ['You fell', 'fell'];
  static world(get) { return chamberWorld((i) => !get()?.up || get().up.includes(i)); } // as the browser sees it
  static spawns = [14, 15, 32, 33];

  constructor(players, rand = Math.random) {
    this.players = players;
    this.rand = rand;
    this.events = [];
    this.outs = [];
    this.over = false;
    this.cycle = 0;
    this.stage = 'rest';
    this.t = this.length = 1.4;
    this.signs = new Array(48).fill(0); // 1 circle, 2 cross
    this.safe = new Set();
    this.world = chamberWorld((i) => this.isUp(i));
    players.forEach((p, i) => {
      [p.x, p.z] = tilePos(LoadTest.spawns[i]);
      Object.assign(p, { y: 0, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, ground: true, alive: true, yaw: p.z > 0 ? 0 : Math.PI, pitch: 0, ai: {}, gone: 0 });
    });
  }

  get alive() { return this.players.filter((p) => p.alive); }
  isUp(i) { return (this.stage !== 'drop' && this.stage !== 'reset') || this.safe.has(i); }

  go(stage, t) { this.stage = stage; this.t = this.length = t; this.events.push({ e: stage }); }

  pickPlates() {
    this.cycle++;
    const order = [...Array(48).keys()];
    for (let i = 47; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const n = SAFE[Math.min(this.cycle, SAFE.length) - 1];
    this.safe = new Set(order.slice(0, n));
    this.signs.fill(0);
    for (const i of this.safe) this.signs[i] = 1;
    // From the third test, crosses light up as well to confuse the picture.
    if (this.cycle > 2) for (const i of order.slice(n, n + Math.min(26, 4 + this.cycle * 3))) this.signs[i] = 2;
  }

  step() {
    this.t -= STEP;
    if (this.t <= 0) {
      const c = this.cycle;
      if (this.stage === 'rest') {
        if (c >= LAST) { this.over = true; return; }
        this.pickPlates();
        this.go('show', Math.max(0.85, 2.3 - c * 0.14));
        for (const p of this.players) if (p.bot) this.brief(p);
      } else if (this.stage === 'show') this.go('dark', Math.max(1.9, 3.1 - c * 0.12));
      else if (this.stage === 'dark') this.go('drop', 1.9);
      else if (this.stage === 'drop') this.go('reset', 0.9);
      else this.go('rest', 0.7);
    }
    for (const p of this.players) if (!p.alive && ++p.gone === 8) p.y = -20;
    const fallen = this.alive.filter((p) => p.y < -5);
    if (fallen.length) {
      for (const p of fallen) { p.alive = false; this.events.push(fell(p, 'fall')); }
      const last = this.outs.at(-1);
      if (last && last.cycle === this.cycle) last.list.push(...fallen); else this.outs.push({ cycle: this.cycle, list: fallen });
    }
    // Let everyone who is already falling finish, so two people dropping together tie.
    if (this.alive.length <= 1 && !this.alive.some((p) => p.y < -0.2)) this.over = true;
  }

  ranking() { return [this.alive, ...this.outs.map((o) => o.list).reverse()].filter((g) => g.length); }

  // ---- bots: they see the signs, then rely on an imperfect memory ----
  brief(p) {
    const ai = p.ai;
    const known = [...this.safe].filter(() => this.rand() < 0.93 - this.cycle * 0.03);
    const by = (i) => { const [x, z] = tilePos(i); return Math.hypot(x - p.x, z - p.z); };
    const pick = known.sort((a, b) => by(a) - by(b))[this.rand() < 0.75 ? 0 : 1] ?? known[0] ?? Math.floor(this.rand() * 48);
    const slip = this.rand() < 0.05 + this.cycle * 0.012 ? (this.rand() < 0.5 ? 1 : -1) : 0; // off by one plate
    const [x, z] = tilePos(Math.max(0, Math.min(47, pick + slip)));
    Object.assign(ai, { x: x + (this.rand() - 0.5) * 0.7, z: z + (this.rand() - 0.5) * 0.7, wait: 0.35 + this.rand() * 0.9 });
  }

  think(p) {
    const ai = p.ai, i = { f: 0, s: 0, yaw: p.yaw, pitch: 0, b: 0 };
    ai.wait = (ai.wait ?? 0) - STEP;
    if (ai.x === undefined || ai.wait > 0) return i;
    let dx = ai.x - p.x, dz = ai.z - p.z;
    const d = Math.hypot(dx, dz), standing = this.stage === 'drop' || this.stage === 'reset';
    const rival = this.alive.find((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 1.35);
    if (rival && this.cycle > 3 && d < 0.9 && this.stage === 'dark' && p.shoveCool <= 0 && this.rand() < 0.006) { dx = rival.x - p.x; dz = rival.z - p.z; i.b |= 2; }
    const want = Math.atan2(-dx, -dz), turn = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw));
    if (d > 0.3 || i.b) i.yaw = p.yaw + Math.max(-0.16, Math.min(0.16, turn));
    if (i.b) i.yaw = want;
    if (d > 0.3 && !(standing && !this.safe.has(tileAt(p.x + Math.sign(dx) * 0.4, p.z + Math.sign(dz) * 0.4)))) i.f = Math.abs(turn) < 1.1 ? 1 : 0.25;
    return i;
  }

  state() {
    return { stage: this.stage, t: Math.round(Math.max(0, this.t) * 100) / 100, len: this.length, cycle: this.cycle, signs: this.stage === 'show' ? this.signs.join('') : '', up: this.stage === 'drop' || this.stage === 'reset' ? [...this.safe] : null };
  }
}
