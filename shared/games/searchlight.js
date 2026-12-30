// SEARCHLIGHT: the lamps go down and beams roam the floor. Too long in a beam and you are caught.
import { CHAMBER } from '../worlds.js';
import { STEP } from '../move.js';
import { Game } from './base.js';

export const COVER = [[-3.6, 0, 0.5, 1.1], [3.6, 0, 0.5, 1.1], [0, -4.6, 1.1, 0.5], [0, 4.6, 1.1, 0.5]];
const LIMIT = 60, HOLD = 0.75; // seconds of light a worker can take
const r2 = (v) => Math.round(v * 100) / 100;

export class Searchlight extends Game {
  static id = 'searchlight';
  static title = 'Searchlight';
  static brief = 'Keep out of the beams. Too long in the light and you are caught. More beams come, and some follow you.';
  static fate = ['The light caught you', 'was caught in the light'];
  static death = 'shot';
  static world() { return { ...CHAMBER, boxes: COVER, floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-5, 6], [5, 6], [-5, -6], [5, -6]]);
    Object.assign(this, { stage: 'hunt', t: LIMIT, length: LIMIT, clock: 0, beams: [], heat: new Map() });
    this.add();
  }

  add() {
    this.beams.push({ x: 0, z: 0, tx: 0, tz: 0, r: 1.35 + this.beams.length * 0.1, hunter: this.beams.length % 2 === 1 });
    if (this.beams.length > 1) this.events.push({ e: 'beam' });
  }

  play() {
    this.clock += STEP;
    if (this.t <= 0) { this.over = true; return; }
    if (this.beams.length < 6 && this.clock > this.beams.length * 6) this.add();
    const speed = Math.min(4.9, 2.3 + this.clock * 0.05), alive = this.alive;
    for (const b of this.beams) {
      if (b.hunter && alive.length) { const p = alive.reduce((m, q) => (Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(m.x - b.x, m.z - b.z) ? q : m)); b.tx = p.x; b.tz = p.z; }
      const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz), v = speed * (b.hunter ? 0.72 : 1) * STEP;
      if (d < 0.3) { if (!b.hunter) { b.tx = (this.rand() - 0.5) * 13; b.tz = (this.rand() - 0.5) * 17; } } else { b.x += (dx / d) * v; b.z += (dz / d) * v; }
    }
    for (const p of alive) {
      const lit = this.clock > 1.5 && this.beams.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.r);
      const h = Math.max(0, (this.heat.get(p.id) || 0) + (lit ? STEP / HOLD : -STEP * 0.5));
      if (lit && !p.lit) this.events.push({ e: 'spot', id: p.id });
      p.lit = lit;
      this.heat.set(p.id, h);
      if (h >= 1) this.out(p);
    }
  }

  think(p) {
    const ai = p.ai;
    if (this.steps % 14 === p.slot || !ai.goal) { // bots glance around a few times a second, and judge roughly
      let best = -Infinity;
      for (let n = 0; n < 6; n++) {
        const x = (this.rand() - 0.5) * 13.5, z = (this.rand() - 0.5) * 17.5, d = Math.hypot(x - p.x, z - p.z) || 1, k = Math.min(1, 2.2 / d);
        const mx = p.x + (x - p.x) * k, mz = p.z + (z - p.z) * k; // where it would be in half a second
        const v = Math.min(...this.beams.map((b) => Math.min(Math.hypot(b.x - mx, b.z - mz) - b.r, 4))) + this.rand() * 0.9;
        if (v > best) { best = v; ai.goal = [x, z]; }
      }
      ai.calm = this.beams.every((b) => Math.hypot(b.x - p.x, b.z - p.z) > b.r + 2.4);
    }
    return ai.calm ? this.walk(p, p.x, p.z) : this.walk(p, ...ai.goal);
  }

  state() { return { ...super.state(), beams: this.beams.map((b) => [r2(b.x), r2(b.z), r2(b.r), b.hunter ? 1 : 0]), heat: Object.fromEntries([...this.heat].map(([k, v]) => [k, r2(v)])) }; }
}
