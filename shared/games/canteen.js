// CANTEEN: clear your plate while the supervisor reads the paper. Move while they are looking and you are finished.
import { BTN, STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2 } from './base.js';

export const SEATS = [[-3.6, 1.6], [-1.2, 1.6], [1.2, 1.6], [3.6, 1.6]], PEAS = 36;
const GRACE = 0.16, BITE = 2;

export class Canteen extends Game {
  static id = 'canteen';
  static face = 0;
  static title = 'Canteen';
  static brief = 'Clear your plate first. When the supervisor lowers the paper, touch nothing. Fast eating is loud, and loud makes them look.';
  static keys = 'Click to load your fork, Space to eat it.';
  static fate = ['You were seen eating', 'was seen eating'];
  static death = 'gunned';
  static world() { return { ...CHAMBER, boxes: [], floor: () => 0, fixed: () => true }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => SEATS[p.slot]));
    this.peas = {}; this.fork = {};
    for (const p of players) { this.peas[p.id] = PEAS; this.fork[p.id] = 0; p.yaw = 0; p.pitch = -0.3; }
    this.noise = 0;
    this.go('read', 4);
  }
  get score() { return this.peas; }
  ranking() { const left = this.racing; return [...this.done.filter((p) => this.players.includes(p)).map((p) => [p]), ...[...new Set(left.map((p) => this.peas[p.id]))].sort((a, b) => a - b).map((v) => left.filter((p) => this.peas[p.id] === v)), ...this.outs.map((o) => o.list).reverse()].filter((g) => g.length); }
  act() { return true; }

  input(p, i) {
    const keys = i.b | (Math.abs(i.f) + Math.abs(i.s) > 0.3 ? 8 : 0), fresh = keys & ~(p.was || 0);
    p.was = keys;
    if (!fresh || this.done.includes(p)) return;
    if (this.stage === 'watch') { if (this.length - this.t > GRACE) { this.events.push({ e: 'fire', id: p.id, line: [0, 1.75, -4.6, p.x, 1.3, p.z] }); this.out(p, 'gunned', [p.x, p.z + 4.6]); } return; }
    if (p.chew > 0) return;
    if (fresh & BTN.act && !this.fork[p.id] && this.peas[p.id]) { this.fork[p.id] = Math.min(BITE, this.peas[p.id]); p.chew = 0.2; this.noise += 0.05; this.events.push({ e: 'fork', id: p.id }); } else if (fresh & BTN.jump && this.fork[p.id]) {
      this.peas[p.id] -= this.fork[p.id];
      this.fork[p.id] = 0;
      p.chew = 0.26;
      this.noise += 0.09;
      this.events.push({ e: 'eat', id: p.id });
      if (this.peas[p.id] <= 0) this.finish(p);
    }
  }
  play() {
    this.noise = Math.max(0, this.noise - STEP * 0.22);
    for (const p of this.alive) p.chew = Math.max(0, (p.chew || 0) - STEP);
    if (this.stage === 'read' && this.noise > 1) this.t = Math.min(this.t, 0); // too loud
    if (this.t > 0) return;
    if (this.stage === 'read') this.go('rustle', 0.75 - Math.min(0.35, this.cycle * 0.04));
    else if (this.stage === 'rustle') { if (this.rand() < 0.28) this.go('read', 0.8 + this.rand() * 1.6); else { this.cycle++; this.noise = 0; this.go('watch', 1.1 + this.rand() * 1.9); } } // sometimes they only turn a page
    else if (this.cycle > 16) this.over = true; else this.go('read', 1.3 + this.rand() * 3);
  }

  think(p) {
    const ai = p.ai, i = { f: 0, s: 0, yaw: 0, pitch: -0.3, b: 0 };
    ai.pace ??= 0.27 + this.rand() * 0.12;
    if (ai.on !== this.stage) { ai.on = this.stage; ai.late = this.stage === 'rustle' ? 0.12 + this.rand() * 0.4 + (this.rand() < 0.05 ? 1.2 : 0) : 0; if (this.stage === 'read') ai.t = 0.2 + this.rand() * 0.3; }
    if (this.stage !== 'read' && (ai.late -= STEP) <= 0) return i;
    if ((ai.t = (ai.t ?? 0.4) - STEP) > 0) return i;
    ai.t = ai.pace * (0.8 + this.rand() * 0.5);
    i.b = this.fork[p.id] ? 1 : 2;
    return i;
  }
  static hint(s, p) { return s.stage === 'watch' ? 'Do not move' : s.fork[p.id] ? 'Space to eat' : 'Click to load your fork'; }
  state() { return { ...super.state(), score: this.peas, fork: this.fork, noise: r2(Math.min(1, this.noise)) }; }
}
