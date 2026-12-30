// NIGHT FREIGHT: the hall is a rail tunnel. Get into a green alcove before the train; red ones have a press inside.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game } from './base.js';

export const ALCOVES = [-1, 1].flatMap((side) => [-6, 0, 6].map((z) => ({ side, z, x: side * 5.95 })));
export const MOUTH = 5.3, HALF = 0.78;
export const WALLS = [-1, 1].flatMap((s) => [[s * 7.1, 0, 0.5, CHAMBER.z], ...[[-9.6, -6 - HALF], [-6 + HALF, -HALF], [HALF, 6 - HALF], [6 + HALF, 9.6]].map(([a, b]) => [s * 5.95, (a + b) / 2, 0.65, (b - a) / 2])]);
const slotOf = (p) => (Math.abs(p.x) < MOUTH + 0.12 ? -1 : ALCOVES.findIndex((a) => Math.sign(p.x) === a.side && Math.abs(p.z - a.z) < HALF));

export class Freight extends Game {
  static id = 'freight';
  static title = 'Night freight';
  static brief = 'A train is coming. Get into an alcove with a green lamp. Red ones have a press inside, and lamps can change their mind.';
  static fate = ['The night freight did not stop', 'was hit by the night freight'];
  static death = 'hit';
  static world() { return { ...CHAMBER, boxes: WALLS, floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-2, 3], [2, 3], [-2, -3], [2, -3]]);
    this.safe = [];
    this.dir = 1;
  }

  // The train fills the track between these two points. dir says which way it runs.
  get train() { const head = -CHAMBER.z - 1 + (1 - this.t / this.length) * 52; return [head - 24, head]; }

  play() {
    if (this.stage === 'signal' && this.swap && this.t < this.swap) {
      this.swap = 0;
      const free = ALCOVES.map((_, i) => i).filter((i) => !this.safe.includes(i));
      this.safe[Math.floor(this.rand() * this.safe.length)] = this.pickOne(free);
      this.events.push({ e: 'swap' });
      this.plan();
    }
    if (this.stage === 'train') {
      const [tail, head] = this.train;
      for (const p of this.alive) { const z = p.z * this.dir; if (slotOf(p) < 0 && z < head && z > tail) { p.kz = this.dir * 16; p.vy = 5; this.out(p); } }
    }
    if (this.t > 0) return;
    if (this.stage === 'rest') {
      this.cycle++;
      this.dir = this.rand() < 0.5 ? 1 : -1;
      this.safe = ALCOVES.map((_, i) => [this.rand(), i]).sort((a, b) => a[0] - b[0]).slice(0, Math.max(1, this.alive.length - (this.cycle > 1))).map((a) => a[1]);
      const t = Math.max(1.25, 4.7 - this.cycle * 0.36);
      this.swap = this.cycle > 2 && this.rand() < 0.55 ? t * 0.62 : 0;
      this.go('signal', t);
      this.plan();
    } else if (this.stage === 'signal') {
      for (const p of this.alive) if (slotOf(p) >= 0 && !this.safe.includes(slotOf(p))) this.out(p, 'crush');
      this.go('train', 1.5);
    } else { this.safe = []; this.go('rest', 1.6); }
  }

  plan() {
    for (const p of this.alive.filter((q) => q.bot)) {
      const list = this.safe.map((i) => ({ i, d: Math.hypot(ALCOVES[i].x - p.x, ALCOVES[i].z - p.z) + this.rand() * 4 })).sort((a, b) => a.d - b.d);
      p.ai = { go: list[0].i, wait: 0.15 + this.rand() * 0.6 };
    }
  }
  think(p) {
    const ai = p.ai, a = ALCOVES[ai.go];
    ai.wait -= STEP;
    if (this.stage === 'rest') return this.walk(p, p.x * 0.3, p.z * 0.6, 1);
    if (!a || ai.wait > 0) return this.walk(p, p.x, p.z);
    if (slotOf(p) === ai.go) { // defend it
      const [q, d] = this.near(p, this.alive);
      if (q && d < 1.4 && this.rand() < 0.03) return { ...this.face(p, q.x, 1.2, q.z, 0.4), b: 2 };
      return this.walk(p, a.x + a.side * 0.2, a.z, 0.15);
    }
    const lined = Math.abs(p.z - a.z) < 0.4;
    return this.walk(p, lined ? a.x : a.side * 4.6, a.z, 0.1);
  }
  static hint(s, p) { return s.stage === 'signal' ? (Math.abs(p.x) > MOUTH + 0.12 ? 'Hold your place' : 'Get to a green lamp') : ''; }
  state() { return { ...super.state(), safe: this.safe, dir: this.dir }; }
}
