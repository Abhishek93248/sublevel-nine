// RETURN BELT: four conveyors, each running its own way, with shredders at both ends.
import { CHAMBER } from '../worlds.js';
import { STEP } from '../move.js';
import { Game } from './base.js';

export const BELTS = { n: 4, w: (CHAMBER.x * 2) / 4, end: 7.2 };
export const beltAt = (x) => Math.max(0, Math.min(3, Math.floor((x + CHAMBER.x) / BELTS.w)));
export const beltX = (i) => (i + 0.5) * BELTS.w - CHAMBER.x;
const LAST = 20;

export class Belts extends Game {
  static id = 'belts';
  static title = 'Return belt';
  static brief = 'Every belt runs its own way and they keep changing. Walk against them, or cross to another, and stay out of the shredders.';
  static fate = ['You went into the shredder', 'went into the shredder'];
  static world(get) { return { ...CHAMBER, boxes: [], floor: (x, z) => (Math.abs(z) <= BELTS.end + 0.1 ? 0 : null), push: (x) => get()?.v?.[beltAt(x)] || 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-5.7, 1], [5.7, 1], [-1.9, -1], [1.9, -1]]);
    this.v = [0, 0, 0, 0];
    this.next = this.v;
  }

  plan() {
    this.cycle++;
    const speed = 1.7 + this.cycle * 0.42, dirs = [0, 1, 2, 3].map(() => (this.rand() < 0.5 ? 1 : -1));
    if (Math.abs(dirs.reduce((a, b) => a + b)) === 4) dirs[Math.floor(this.rand() * 4)] *= -1; // one always runs the other way
    this.next = dirs.map((d) => Math.round(d * speed * (0.8 + this.rand() * 0.4) * 100) / 100);
  }

  play() {
    if (this.t > 0) return;
    if (this.stage === 'warn') {
      this.v = this.next;
      this.go('run', Math.max(1.6, 3.8 - this.cycle * 0.15));
      for (const p of this.players) p.ai.wait = 0.15 + this.rand() * 0.6;
    } else {
      if (this.cycle >= LAST) { this.over = true; return; }
      this.plan();
      this.go('warn', 1);
    }
  }

  think(p) {
    const ai = p.ai;
    ai.wait = (ai.wait ?? 0) - STEP;
    if (ai.wait <= 0) {
      ai.wait = 0.25 + this.rand() * 0.25;
      let best = Infinity;
      for (let i = 0; i < 4; i++) {
        const x = beltX(i), late = Math.abs(x - p.x) / 4.7, score = Math.abs(p.z + this.v[i] * 0.9) + late * 2.4 + this.rand() * 1.6;
        if (score < best) { best = score; ai.goal = [x, -Math.sign(this.v[i]) * Math.min(4, Math.abs(this.v[i]))]; }
      }
    }
    return ai.goal ? this.walk(p, ...ai.goal) : this.walk(p, p.x, p.z);
  }

  state() { return { ...super.state(), v: this.v, next: this.next }; }
}
