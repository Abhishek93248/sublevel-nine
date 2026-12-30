// ASSEMBLY LINE: fetch four parts in the order your bench asks for, and you have a nail gun. The others are building one too.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2, shoot } from './base.js';

export const BENCHES = [[-6.7, 5.6], [6.7, 5.6], [-6.7, -5.6], [6.7, -5.6]];
export const STACKS = [[-2.6, 3.4, 0.7, 0.7, 2.4], [2.6, -3.4, 0.7, 0.7, 2.4], [2.6, 3.4, 0.7, 0.7, 1.2], [-2.6, -3.4, 0.7, 0.7, 1.2], [0, 0, 1.2, 0.5, 2.4]];
export const PARTS = ['BARREL', 'SPRING', 'GRIP', 'DRUM'];
const NAILS = 3;

export class Assembly extends Game {
  static id = 'assembly';
  static title = 'Assembly line';
  static brief = 'Bring your bench the part it asks for, four times, and you have a nail gun with three nails. Shove people to make them drop parts.';
  static keys = 'WASD to walk. Walk over a part to take it. Click to shove, or to fire.';
  static fate = ['You were nailed', 'was nailed'];
  static death = 'gunned';
  static world() { return { ...CHAMBER, boxes: [...STACKS, ...BENCHES.map(([x, z]) => [x, z, 0.75, 1.1])], floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => [BENCHES[p.slot][0] * 0.76, BENCHES[p.slot][1]]));
    this.need = {}; this.built = {}; this.carry = {}; this.nails = {};
    for (const p of players) this.plan(p);
    this.parts = [];
    this.go('build', 80);
  }
  plan(p) { this.need[p.id] = [0, 1, 2, 3].map((k) => [this.rand(), k]).sort((a, b) => a[0] - b[0]).map((a) => a[1]); this.built[p.id] = 0; }
  get score() { return this.built; }
  lay() { // always one more of each part on the floor than anyone can hold up
    for (let k = 0; k < 4; k++) while (this.parts.filter((q) => q.k === k).length < Math.max(1, this.alive.length - 1)) {
      let x, z;
      do { x = (this.rand() - 0.5) * 9; z = (this.rand() - 0.5) * 16; } while (STACKS.some(([a, b, hx, hz]) => Math.abs(x - a) < hx + 0.5 && Math.abs(z - b) < hz + 0.5) || (Math.abs(x) > 4.4 && Math.abs(z) > 4));
      this.parts.push({ k, x, z });
    }
  }
  drop(p) { const k = this.carry[p.id]; if (k === undefined) return; delete this.carry[p.id]; p.wait = 45; this.parts.push({ k, x: p.x, z: p.z }); this.events.push({ e: 'spill', id: p.id }); }
  shoved(q) { this.drop(q); }

  act(p) {
    if (!this.nails[p.id]) return false;
    if (p.cool > 0) return true;
    p.cool = 0.7;
    const hit = shoot(p, this.alive, STACKS);
    this.events.push({ e: 'fire', id: p.id, line: hit.line });
    if (!--this.nails[p.id]) { delete this.nails[p.id]; this.plan(p); }
    if (hit.q) { const d = Math.hypot(hit.q.x - p.x, hit.q.z - p.z) || 1; hit.q.kx = ((hit.q.x - p.x) / d) * 9; hit.q.kz = ((hit.q.z - p.z) / d) * 9; hit.q.vy = 3; this.out(hit.q); }
    return true;
  }

  play() {
    this.lay();
    for (const p of this.alive) {
      p.cool = Math.max(0, (p.cool || 0) - STEP);
      p.wait = Math.max(0, (p.wait || 0) - 1);
      if (this.nails[p.id]) continue;
      const [bx, bz] = BENCHES[p.slot], has = this.carry[p.id], want = this.need[p.id][this.built[p.id]];
      if (has !== undefined && Math.hypot(p.x - bx * 0.84, p.z - bz) < 1.3) {
        delete this.carry[p.id];
        if (has === want) {
          if (++this.built[p.id] === 4) { this.nails[p.id] = NAILS; this.events.push({ e: 'armed', id: p.id }); } else this.events.push({ e: 'plug', id: p.id, quiet: 1 });
        } else this.events.push({ e: 'empty', id: p.id }); // the wrong part goes in the bin
      } else if (has === undefined && !p.wait) {
        const i = this.parts.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.65 && (!p.bot || q.k === want));
        if (i >= 0) { this.carry[p.id] = this.parts.splice(i, 1)[0].k; this.events.push({ e: 'pick', id: p.id, quiet: 1 }); }
      }
    }
    if (this.t <= 0) this.over = true;
  }

  think(p) {
    const ai = p.ai, [q, d] = this.near(p, this.alive), armed = this.alive.find((a) => a !== p && this.nails[a.id]);
    if (!q) return this.walk(p, p.x, p.z);
    if (this.nails[p.id]) {
      if (d > 7) return this.walk(p, q.x, q.z);
      if (!(ai.n-- > 0)) { ai.n = 40; ai.ex = (this.rand() - 0.5) * 0.9; }
      const i = this.face(p, q.x + ai.ex, q.y + 1.1, q.z, 0.07);
      const clear = shoot({ ...p, yaw: Math.atan2(p.x - q.x, p.z - q.z), pitch: -0.05 }, this.alive, STACKS).q;
      return clear ? { ...i, f: d > 3 ? 0.5 : 0, b: i.off < 0.07 && this.rand() < 0.06 ? 2 : 0 } : this.walk(p, q.x, q.z);
    }
    if (armed && Math.hypot(armed.x - p.x, armed.z - p.z) < 8 && p.slot % 2) { // put something solid in between
      const s = STACKS.filter((w) => w[4] > 2).map((w) => { const dx = w[0] - armed.x, dz = w[1] - armed.z, r = Math.hypot(dx, dz) || 1; return [w[0] + (dx / r) * 1.5, w[1] + (dz / r) * 1.5]; }).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0];
      return this.walk(p, s[0], s[1], 0.3);
    }
    if (d < 1.5 && this.carry[q.id] !== undefined && this.rand() < 0.03) return { ...this.face(p, q.x, 1.2, q.z, 0.5), b: 2 };
    if (this.carry[p.id] !== undefined) return this.walk(p, BENCHES[p.slot][0] * 0.8, BENCHES[p.slot][1], 0.1);
    const [part] = this.near(p, this.parts.filter((k) => k.k === this.need[p.id][this.built[p.id]]));
    return part ? this.walk(p, part.x, part.z, 0.05) : this.walk(p, p.x, p.z);
  }
  static hint(s, p) { const n = s.nails[p.id], c = s.carry[p.id], want = PARTS[s.need[p.id]?.[s.built[p.id]]]; return n ? `${n} nail${n > 1 ? 's' : ''} left. Click to fire` : c !== undefined ? (PARTS[c] === want ? 'Take it to your bench' : `Wrong part. Your bench wants a ${want?.toLowerCase()}`) : want ? `Find a ${want.toLowerCase()}` : ''; }
  state() { return { ...super.state(), score: this.built, need: this.need, built: this.built, carry: this.carry, nails: this.nails, parts: this.parts.map((q) => [q.k, r2(q.x), r2(q.z)]) }; }
}
