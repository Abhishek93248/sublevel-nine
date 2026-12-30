// STEAM LUNGS: hold to breathe in, let go inside the green. Greed makes you choke.
import { BTN, STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2 } from './base.js';

export const STOOLS = [[-3.9, 1.4], [-1.3, 1.4], [1.3, 1.4], [3.9, 1.4]];

export class Lungs extends Game {
  static id = 'lungs';
  static face = 0;
  static title = 'Steam lungs';
  static brief = 'Hold to breathe in, and let go inside the green band. Dead centre counts double and shakes the leader\'s gauge. Too much and you choke.';
  static keys = 'Hold click (or E) to breathe in. Let go to breathe out.';
  static fate = ['You ran out of air', 'ran out of air'];
  static death = 'choke';
  static world() { return { ...CHAMBER, boxes: [], floor: () => 0, fixed: () => true }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => STOOLS[p.slot]));
    this.air = {}; this.band = {}; this.score = {}; this.choke = {}; this.shake = {};
    for (const p of players) { this.air[p.id] = 0; this.score[p.id] = 0; this.choke[p.id] = 0; this.shake[p.id] = 0; this.aim(p); p.yaw = 0; }
    this.cycle = 1;
    this.go('breathe', 21);
  }
  aim(p) { const wide = Math.max(0.09, 0.2 - (this.score[p.id] || 0) * 0.004 - this.cycle * 0.012), at = 0.34 + this.rand() * (0.6 - wide); this.band[p.id] = [r2(at), r2(at + wide)]; p.rate = 0.55 + this.rand() * 0.5 + this.cycle * 0.08; }
  act() { return true; }

  input(p, i) {
    const down = !!(i.b & BTN.hold), id = p.id;
    if (this.choke[id] > 0 || this.stage !== 'breathe') { p.pull = false; return; }
    if (down && this.air[id] <= 0.001 && !p.was) { p.pull = true; this.events.push({ e: 'inhale', id }); }
    if (down && p.pull) {
      this.air[id] += STEP * p.rate * (0.7 + this.air[id]) * (this.shake[id] > 0 ? 1 + Math.sin(this.steps * 0.5) * 1.3 : 1);
      if (this.air[id] >= 1) { this.air[id] = 0; p.pull = false; this.choke[id] = 1.7; this.score[id] = Math.max(0, this.score[id] - 1); this.events.push({ e: 'cough', id }); this.aim(p); }
    } else if (p.pull) {
      p.pull = false;
      const [lo, hi] = this.band[id], v = this.air[id];
      if (v >= lo && v <= hi) {
        const perfect = Math.abs(v - (lo + hi) / 2) < (hi - lo) * 0.17;
        this.score[id] += perfect ? 2 : 1;
        this.events.push({ e: perfect ? 'perfect' : 'exhale', id });
        const top = this.alive.filter((q) => q !== p).sort((a, b) => this.score[b.id] - this.score[a.id])[0];
        if (perfect && top) this.shake[top.id] = 2.2;
      } else this.events.push({ e: 'puffed', id });
      this.aim(p);
    }
    p.was = down;
  }
  play() {
    for (const p of this.alive) { const id = p.id; this.choke[id] = Math.max(0, this.choke[id] - STEP); this.shake[id] = Math.max(0, this.shake[id] - STEP); if (!p.pull) this.air[id] = Math.max(0, this.air[id] - STEP * 3.2); }
    if (this.t > 0) return;
    if (this.stage === 'breathe') { // the weakest pair of lungs goes; level all round, nobody does
      const low = Math.min(...this.alive.map((p) => this.score[p.id])), worst = this.alive.filter((p) => this.score[p.id] === low);
      if (worst.length < this.alive.length) for (const p of worst) this.out(p);
      this.go('count', 2.2);
    } else if (this.cycle >= 4) this.over = true; else { this.cycle++; for (const p of this.alive) { this.score[p.id] = 0; this.aim(p); } this.go('breathe', 14); }
  }

  think(p) {
    const ai = p.ai, i = { f: 0, s: 0, yaw: 0, pitch: -0.05, b: 0 }, [lo, hi] = this.band[p.id];
    if (ai.wait > 0) { ai.wait--; return i; }
    if (!p.pull) { if (this.air[p.id] > 0.001 || p.was) return i; ai.stop = (lo + hi) / 2 + (this.rand() + this.rand() - 1) * 0.15; i.b = 4; return i; }
    if (this.air[p.id] >= ai.stop) { ai.wait = 8 + Math.floor(this.rand() * 14); return i; }
    i.b = 4;
    return i;
  }
  static hint(s, p) { return s.choke[p.id] > 0 ? 'Choking' : s.stage === 'breathe' ? 'Hold click, let go in the green' : ''; }
  state() { const r = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r2(v)])); return { ...super.state(), score: this.score, air: r(this.air), band: this.band, choke: r(this.choke), shake: r(this.shake) }; }
}
