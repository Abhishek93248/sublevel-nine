// SWEEP ARM: a motor swings a steel arm around a round deck. Jump it, or it knocks you into the shaft.
import { CHAMBER } from '../worlds.js';
import { STEP } from '../move.js';
import { Game, wrap } from './base.js';

export const DECK = { r: 5.8, hub: 0.6, second: 2.5 }; // `second`: how far the second arm trails the first
const LIMIT = 60;

export class Sweeper extends Game {
  static id = 'sweeper';
  static title = 'Sweep arm';
  static brief = 'Jump the arm each time it comes round. It speeds up, it can reverse, and a second arm joins in.';
  static fate = ['You were swept off', 'was swept off'];
  static world() { return { ...CHAMBER, boxes: [[0, 0, DECK.hub, DECK.hub]], floor: (x, z) => (Math.hypot(x, z) <= DECK.r + 0.12 ? 0 : null) }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-2.7, 2.7], [2.7, 2.7], [-2.7, -2.7], [2.7, -2.7]]);
    Object.assign(this, { a: 0, w: 0, dir: rand() < 0.5 ? 1 : -1, clock: 0, turnAt: 13, arms: 1, stage: 'spin', t: LIMIT, length: LIMIT });
  }

  play() {
    this.clock += STEP;
    if (this.t <= 0) { this.over = true; return; }
    const want = this.dir * Math.min(3.5, 1.15 + this.clock * 0.05);
    this.w += (want - this.w) * 0.05;
    this.a = wrap(this.a + this.w * STEP);
    if (this.arms === 1 && this.clock > 22) { this.arms = 2; this.events.push({ e: 'arm' }); }
    this.stage = this.clock > this.turnAt - 1 ? 'turn' : 'spin';
    if (this.stage === 'turn' && this.was !== 'turn') this.events.push({ e: 'turn' });
    this.was = this.stage;
    if (this.clock > this.turnAt) { this.dir = -this.dir; this.turnAt = this.clock + 5 + this.rand() * 6; }
    for (const p of this.alive) {
      p.hit = Math.max(0, (p.hit || 0) - STEP);
      const r = Math.hypot(p.x, p.z), th = Math.atan2(p.z, p.x);
      if (p.hit || p.y > 0.5 || p.y < -0.6 || r > DECK.r + 0.1) continue;
      for (let k = 0; k < this.arms; k++) {
        if (Math.abs(wrap(th - this.a - k * DECK.second)) * r > 0.33) continue;
        const s = Math.sign(this.w), push = 7.5 + Math.abs(this.w) * 1.7;
        p.kx = -Math.sin(th) * s * push + Math.cos(th) * 5.5;
        p.kz = Math.cos(th) * s * push + Math.sin(th) * 5.5;
        Object.assign(p, { vy: 5, ground: false, hit: 0.8 });
        this.events.push({ e: 'shoved', id: p.id });
        break;
      }
    }
  }

  think(p) {
    const ai = p.ai, r = Math.hypot(p.x, p.z) || 1, th = Math.atan2(p.z, p.x), i = this.walk(p, (p.x / r) * (3 + p.slot * 0.35), (p.z / r) * (3 + p.slot * 0.35), 0.5);
    let eta = 9;
    for (let k = 0; k < this.arms; k++) { const gap = wrap((th - this.a - k * DECK.second) * Math.sign(this.w)); if (gap > 0) eta = Math.min(eta, gap / Math.max(0.4, Math.abs(this.w))); }
    if (eta > 0.5) ai.lead = this.rand() < 0.03 + this.clock * 0.0022 ? 0.03 : 0.17 + this.rand() * 0.06; // now and then it jumps too late
    if (eta < (ai.lead ?? 0.2) && p.ground) i.b = 1;
    return i;
  }

  state() { return { ...super.state(), a: Math.round(this.a * 1000) / 1000, w: Math.round(this.w * 1000) / 1000, arms: this.arms }; }
}
