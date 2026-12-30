// LOADING BAY: everyone drives a pallet truck. Fill your bay, rob the others. The emptiest bay is shut down each shift.
import { CHAMBER } from '../worlds.js';
import { Game, r2 } from './base.js';

export const BAYS = [[-5.4, 7.2], [5.4, 7.2], [-5.4, -7.2], [5.4, -7.2]], BAY = 1.95;
export const RACKS = [[-4.6, 0, 0.5, 1.4], [4.6, 0, 0.5, 1.4]];
const bayOf = (x, z) => BAYS.findIndex(([a, b]) => Math.abs(x - a) < BAY && Math.abs(z - b) < BAY);

export class Loading extends Game {
  static id = 'loading';
  static title = 'Loading bay';
  static brief = 'Drive onto a crate to lift it, then back to your own bay to drop it. You can rob other bays. The emptiest bay is shut down each shift.';
  static keys = 'W and S to drive, mouse to steer, click to ram.';
  static fate = ['Your bay was shut down', 'was shut down with their bay'];
  static world() { return { ...CHAMBER, boxes: RACKS, floor: () => 0, drive: true, grip: 2.6, pace: () => 1.65 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => BAYS[p.slot].map((v) => v * 0.86)));
    this.stock();
  }
  stock() {
    const n = this.alive.length * 3 + 1;
    this.crates = Array.from({ length: n }, (_, i) => ({ x: ((i % 4) - 1.5) * 1.7, z: (Math.floor(i / 4) - (Math.ceil(n / 4) - 1) / 2) * 1.6, by: 0 }));
    this.cycle++;
    this.go('shift', 19);
  }
  get score() { return Object.fromEntries(this.players.map((p) => [p.id, this.crates.filter((c) => !c.by && bayOf(c.x, c.z) === p.slot).length])); }

  drop(p, x = p.x, z = p.z) { const c = this.crates.find((k) => k.by === p.id); if (c) Object.assign(c, { by: 0, x, z }); return c; }
  shoved(q, by) { q.kx *= 1.3; q.kz *= 1.3; if (this.drop(q, q.x + (q.x - by.x) * 0.9, q.z + (q.z - by.z) * 0.9)) { q.wait = 40; this.events.push({ e: 'spill', id: q.id }); } }

  play() {
    if (this.stage === 'shift') for (const p of this.alive) {
      p.wait = Math.max(0, (p.wait || 0) - 1);
      const bay = bayOf(p.x, p.z), has = this.crates.some((c) => c.by === p.id);
      if (has && bay === p.slot) { // stack it in a free corner
        const n = this.score[p.id], [bx, bz] = BAYS[p.slot];
        this.drop(p, bx + Math.sign(bx) * (1 - (n % 3)) * 1.15, bz + Math.sign(bz) * (1.2 - Math.floor(n / 3) * 1.15));
        p.wait = 25;
        this.events.push({ e: 'plug', id: p.id, quiet: 1 });
      } else if (!has && !p.wait) {
        const fx = p.x - Math.sin(p.yaw) * 0.8, fz = p.z - Math.cos(p.yaw) * 0.8, c = this.crates.find((k) => !k.by && bayOf(k.x, k.z) !== p.slot && Math.hypot(k.x - fx, k.z - fz) < 0.85);
        if (c) { c.by = p.id; this.events.push({ e: 'pick', id: p.id }); }
      }
    }
    if (this.t > 0) return;
    if (this.stage === 'shift') {
      const score = this.score, low = Math.min(...this.alive.map((p) => score[p.id])), worst = this.alive.filter((p) => score[p.id] === low);
      this.final = score;
      if (worst.length < this.alive.length) for (const p of worst) this.out(p); // level all round: nobody goes this time
      this.go('count', 2.4);
    } else if (this.cycle >= 4) this.over = true; else this.stock();
  }

  think(p) {
    const has = this.crates.some((c) => c.by === p.id), [hx, hz] = BAYS[p.slot], ai = p.ai;
    if (this.stage !== 'shift') return this.walk(p, p.x, p.z);
    if (has) return this.steer(p, hx, hz);
    const [q, d] = this.near(p, this.alive);
    if (q && d < 1.6 && this.crates.some((c) => c.by === q.id) && this.rand() < 0.03) return { ...this.face(p, q.x, 1.2, q.z, 0.3), f: 1, b: 2 };
    if (!ai.c || ai.c.by || !this.crates.includes(ai.c) || bayOf(ai.c.x, ai.c.z) === p.slot) ai.c = this.crates.filter((c) => !c.by && bayOf(c.x, c.z) !== p.slot).map((c) => ({ c, d: Math.hypot(c.x - p.x, c.z - p.z) + (bayOf(c.x, c.z) >= 0 ? 4 : 0) + this.rand() * 4 })).sort((a, b) => a.d - b.d)[0]?.c;
    return ai.c ? this.steer(p, ai.c.x, ai.c.z) : this.walk(p, p.x, p.z);
  }
  steer(p, x, z) { const i = this.walk(p, x, z, 0.2), d = Math.hypot(x - p.x, z - p.z); if (p.ai.side > 0) { i.yaw += p.ai.dir * 0.1; i.f = -0.5; } else if (d < 2) i.f *= 0.55; return i; }
  static hint(s, p) { return s.crates.some((c) => c[2] === p.id) ? 'Back to your bay' : s.stage === 'shift' ? 'Drive onto a crate' : ''; }
  state() { return { ...super.state(), score: this.stage === 'count' ? this.final : this.score, crates: this.crates.map((c) => [r2(c.x), r2(c.z), c.by]) }; }
}
