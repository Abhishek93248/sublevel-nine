// WEIGHT LIMIT: lit plates hold only so many workers. When the timer ends, overloaded and unlit plates drop.
import { CHAMBER } from '../worlds.js';
import { STEP } from '../move.js';
import { Game } from './base.js';

export const PLATES = { cols: 4, rows: 5, w: (CHAMBER.x * 2) / 4, d: (CHAMBER.z * 2) / 5, count: 20 };
export const platePos = (i) => [((i % 4) + 0.5) * PLATES.w - CHAMBER.x, (Math.floor(i / 4) + 0.5) * PLATES.d - CHAMBER.z];
export const plateAt = (x, z) => Math.max(0, Math.min(3, Math.floor((x + CHAMBER.x) / PLATES.w))) + 4 * Math.max(0, Math.min(4, Math.floor((z + CHAMBER.z) / PLATES.d)));
const LAST = 14;

export class WeightLimit extends Game {
  static id = 'weightlimit';
  static title = 'Weight limit';
  static brief = 'Lit plates show how many workers they can hold. One too many and the plate drops with everyone on it. So does every unlit plate.';
  static world(get) { return { ...CHAMBER, boxes: [], floor: (x, z) => { const up = get()?.up; return !up || up.includes(plateAt(x, z)) ? 0 : null; } }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-1.9, 3.8], [1.9, 3.8], [-1.9, -3.8], [1.9, -3.8]]);
    this.limits = {};
    this.up = null;
  }

  load(i) { return this.alive.filter((p) => p.y > -0.5 && plateAt(p.x, p.z) === i).length; }

  pick() {
    this.cycle++;
    const alive = this.alive.length;
    let room = Math.max(1, alive + (this.cycle < 3 ? 1 : this.cycle < 5 ? 0 : -1)); // before long there is not room for everyone
    this.limits = {};
    while (room > 0) {
      const i = Math.floor(this.rand() * PLATES.count), n = Math.min(room, this.rand() < 0.6 ? 1 : 2);
      if (this.limits[i]) continue;
      this.limits[i] = n;
      room -= n;
    }
  }

  play() {
    if (this.t > 0) return;
    if (this.stage === 'rest') {
      if (this.cycle >= LAST) { this.over = true; return; }
      this.pick();
      this.go('call', Math.max(2.6, 5 - this.cycle * 0.25));
      for (const p of this.players) p.ai = { wait: 0.2 + this.rand() * 0.6 };
    } else if (this.stage === 'call') {
      this.up = Object.keys(this.limits).map(Number).filter((i) => this.load(i) <= this.limits[i]);
      this.go('drop', 1.5);
    } else if (this.stage === 'drop') this.go('reset', 0.7);
    else { this.up = null; this.limits = {}; this.go('rest', 0.8); }
  }

  think(p) {
    const ai = p.ai;
    ai.wait = (ai.wait ?? 1) - STEP;
    if (this.stage !== 'call') return this.walk(p, p.x, p.z);
    if (ai.wait <= 0) {
      ai.wait = 0.35 + this.rand() * 0.4;
      const here = plateAt(p.x, p.z);
      let best = Infinity;
      for (const key of Object.keys(this.limits)) {
        const i = +key, [x, z] = platePos(i), others = this.load(i) - (here === i ? 1 : 0), score = Math.hypot(x - p.x, z - p.z) + (others >= this.limits[i] ? 7 : 0) + this.rand() * 2;
        if (score < best) { best = score; ai.goal = [x + (p.slot % 2 - 0.5) * 1.2, z + (p.slot > 1 ? 0.6 : -0.6)]; }
      }
    }
    if (!ai.goal) return this.walk(p, p.x, p.z);
    const i = this.walk(p, ...ai.goal), here = plateAt(p.x, p.z);
    if (this.t < 1.2 && p.shoveCool <= 0 && this.limits[here] && this.load(here) > this.limits[here]) { // too many aboard: push someone off
      const q = this.alive.find((o) => o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 1.6);
      if (q && this.rand() < 0.06) { i.yaw = Math.atan2(p.x - q.x, p.z - q.z); i.b = 2; }
    }
    return i;
  }

  state() { return { ...super.state(), limits: this.limits, up: this.up, load: Object.fromEntries(Object.keys(this.limits).map((i) => [i, this.load(+i)])) }; }
}
