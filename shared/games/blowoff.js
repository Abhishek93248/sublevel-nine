// BLOW-OFF: steam lines cross under the floor. The ones about to vent light up; stand where none of them cross.
import { CHAMBER } from '../worlds.js';
import { STEP } from '../move.js';
import { Game } from './base.js';

export const LANES = { cols: 6, rows: 8, w: (CHAMBER.x * 2) / 6, d: (CHAMBER.z * 2) / 8 };
const LAST = 18;
export const cellAt = (x, z) => [Math.max(0, Math.min(5, Math.floor((x + CHAMBER.x) / LANES.w))), Math.max(0, Math.min(7, Math.floor((z + CHAMBER.z) / LANES.d)))];
export const cellPos = (c, r) => [(c + 0.5) * LANES.w - CHAMBER.x, (r + 0.5) * LANES.d - CHAMBER.z];

export class BlowOff extends Game {
  static id = 'blowoff';
  static title = 'Blow-off';
  static brief = 'Lines that light up are about to vent steam. Get to a patch of floor that no lit line crosses.';
  static fate = ['You were caught in the steam', 'was caught in the steam'];
  static death = 'choke';
  static world() { return { ...CHAMBER, boxes: [], floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-2.5, 2.4], [2.5, 2.4], [-2.5, -2.4], [2.5, -2.4]]);
    this.cols = [];
    this.rows = [];
  }

  pick() {
    this.cycle++;
    const mix = (n) => [...Array(n).keys()].map((v) => [this.rand(), v]).sort((a, b) => a[0] - b[0]).map((a) => a[1]);
    const n = Math.min(12, 3 + Math.floor(this.cycle * 0.8)), c = Math.max(n - 7, Math.min(5, Math.round(n * (0.25 + this.rand() * 0.35))));
    this.cols = mix(6).slice(0, c); // at least one column and one row always stay clear
    this.rows = mix(8).slice(0, n - c);
  }
  hot(x, z) { const [c, r] = cellAt(x, z); return this.cols.includes(c) || this.rows.includes(r); }

  play() {
    if (this.t <= 0) {
      if (this.stage === 'rest') {
        if (this.cycle >= LAST) { this.over = true; return; }
        this.pick();
        this.go('warn', Math.max(1.05, 2.7 - this.cycle * 0.12));
        for (const p of this.players) if (p.bot) this.plan(p);
      } else if (this.stage === 'warn') this.go('blast', 0.6);
      else { this.go('rest', 0.7); this.cols = []; this.rows = []; }
    }
    if (this.stage === 'blast') for (const p of this.alive) if (this.hot(p.x, p.z)) this.out(p);
  }

  plan(p) {
    const spots = [];
    for (let c = 0; c < 6; c++) for (let r = 0; r < 8; r++) if (!this.cols.includes(c) && !this.rows.includes(r)) { const [x, z] = cellPos(c, r); spots.push([Math.hypot(x - p.x, z - p.z), x, z]); }
    spots.sort((a, b) => a[0] - b[0]);
    const [, x, z] = spots[this.rand() < 0.8 ? 0 : Math.min(1, spots.length - 1)], slip = this.rand() < 0.05 + this.cycle * 0.01 ? LANES.w : 0;
    p.ai = { x: x + (this.rand() - 0.5) * 1.1 + slip, z: z + (this.rand() - 0.5) * 1.1, wait: 0.2 + this.rand() * 0.55 };
  }
  think(p) {
    p.ai.wait -= STEP;
    return p.ai.x === undefined || p.ai.wait > 0 || (this.stage === 'blast' && !this.hot(p.x, p.z)) ? this.walk(p, p.x, p.z) : this.walk(p, p.ai.x, p.ai.z);
  }

  state() { return { ...super.state(), cols: this.cols, rows: this.rows }; }
}
