// HOT CORE: a live core with legs. Throw it at someone; if it lands loose it crawls to whoever is nearest.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2, sight } from './base.js';

export const PILLARS = [[-3.4, -4, 0.5, 0.5], [3.4, -4, 0.5, 0.5], [-3.4, 4, 0.5, 0.5], [3.4, 4, 0.5, 0.5], [0, 0, 0.9, 0.9]];

export class HotCore extends Game {
  static id = 'hotcore';
  static title = 'Hot core';
  static brief = 'Whoever has the core when it blows is out. Throw it at someone, or shove them. If it lands loose, it gets up and walks.';
  static keys = 'WASD to walk, Space to jump, click to throw the core or shove.';
  static fate = ['The core blew up in your arms', 'was holding the core'];
  static death = 'blast';
  static world(get) { return { ...CHAMBER, boxes: PILLARS, floor: () => 0, pace: (p) => (p.id && get()?.holder === p.id ? 1.15 : 1) }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-3, 7], [3, 7], [-3, -7], [3, -7]]);
    this.holder = 0;
    this.loose = null;
  }

  give(p) {
    this.holder = p.id;
    this.loose = null;
    this.hold = 0.45; // a moment before it can be thrown on
    p.shoveCool = Math.max(p.shoveCool, 0.5);
    this.events.push({ e: 'pass', id: p.id });
  }
  shoved(q, by) { if (this.stage === 'hot' && by.id === this.holder) this.give(q); }
  act(p) {
    if (this.stage !== 'hot' || p.id !== this.holder || this.hold > 0) return this.stage === 'hot' && p.id === this.holder;
    if (this.near(p, this.alive)[1] < 1.6) return false; // close enough to shove it into them
    const r = sight(p);
    this.loose = { x: p.x + r.dx * 0.5, y: p.y + 1.4, z: p.z + r.dz * 0.5, vx: r.dx * 13 + p.vx * 0.5, vy: r.dy * 13 + 2.6, vz: r.dz * 13 + p.vz * 0.5, by: p.id, age: 0, walk: false };
    this.holder = 0;
    this.events.push({ e: 'throw', id: p.id });
    return true;
  }

  fly(c) {
    c.age += STEP;
    if (c.walk) {
      const [q] = this.near(c, this.alive.filter((a) => a.id !== c.by || c.age > 1.6));
      if (q) { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz) || 1, v = Math.min(6.2, 3 + c.age * 0.8); c.vx += ((dx / d) * v - c.vx) * 0.1; c.vz += ((dz / d) * v - c.vz) * 0.1; }
    } else c.vy -= 18 * STEP;
    c.x += c.vx * STEP; c.z += c.vz * STEP; c.y += c.vy * STEP;
    for (const [k, lim] of [['x', CHAMBER.x - 0.3], ['z', CHAMBER.z - 0.3]]) if (Math.abs(c[k]) > lim) { c[k] = Math.sign(c[k]) * lim; c[`v${k}`] *= -0.5; }
    for (const [x, z, hx, hz] of PILLARS) { const ox = hx + 0.3 - Math.abs(c.x - x), oz = hz + 0.3 - Math.abs(c.z - z); if (ox > 0 && oz > 0) { if (ox < oz) { c.x += Math.sign(c.x - x || 1) * ox; if (!c.walk) c.vx *= -0.5; else c.vz += 0.8 * (c.vz >= 0 ? 1 : -1); } else { c.z += Math.sign(c.z - z || 1) * oz; if (!c.walk) c.vz *= -0.5; else c.vx += 0.8 * (c.vx >= 0 ? 1 : -1); } } }
    if (c.y < 0.3 && !c.walk) { c.y = 0.3; if (Math.abs(c.vy) < 3) { c.walk = true; c.vy = 0; } else { c.vy *= -0.45; c.vx *= 0.7; c.vz *= 0.7; } }
    for (const q of this.alive) if ((q.id !== c.by || c.age > 1.6) && Math.hypot(q.x - c.x, q.z - c.z) < 0.75 && c.y - q.y < 2.1 && c.y - q.y > -0.4) { this.give(q); return; }
  }

  play() {
    this.hold = Math.max(0, (this.hold || 0) - STEP);
    if (this.stage === 'hot') {
      if (this.holder && !this.alive.some((p) => p.id === this.holder)) { this.holder = 0; this.go('rest', 1.2); return; } // they left the game
      if (this.loose) this.fly(this.loose);
    }
    if (this.t > 0) return;
    if (this.stage === 'rest') {
      this.cycle++;
      this.go('hot', 14 - this.cycle * 1.6 + this.rand() * 3);
      this.give(this.pickOne(this.alive));
    } else {
      const c = this.loose, who = c ? this.near(c, this.alive)[0] : this.alive.find((p) => p.id === this.holder); // loose, it takes whoever is closest
      this.events.push({ e: 'boom', id: who.id });
      this.holder = 0;
      this.loose = null;
      this.out(who);
      this.go('rest', 2);
    }
  }

  think(p) {
    const ai = p.ai, c = this.loose, [q, d] = this.near(p, this.alive);
    if (!q) return this.walk(p, p.x, p.z);
    if (this.holder === p.id) {
      if (d < 1.5) return { ...this.face(p, q.x, 1.2, q.z, 0.3), f: 1, b: this.rand() < 0.2 ? 2 : 0 };
      if (d < 6 && this.hold <= 0) { const i = this.face(p, q.x + q.vx * d * 0.07, q.y + 1.1 + d * 0.05, q.z + q.vz * d * 0.07, 0.14); return { ...i, f: 0.6, b: i.off < 0.12 && this.rand() < 0.08 ? 2 : 0 }; }
      return this.walk(p, q.x, q.z);
    }
    const from = c || this.alive.find((a) => a.id === this.holder);
    if (!from) { if (!(ai.t-- > 0)) { ai.t = 100; ai.x = (this.rand() - 0.5) * 12; ai.z = (this.rand() - 0.5) * 16; } return this.walk(p, ai.x, ai.z, 0.6); }
    const dx = p.x - from.x, dz = p.z - from.z, r = Math.hypot(dx, dz) || 1, side = p.slot % 2 ? 1 : -1;
    if (r > 7) return this.walk(p, p.x, p.z);
    let x = p.x + (dx / r) * 3 + (-dz / r) * side * 1.6, z = p.z + (dz / r) * 3 + (dx / r) * side * 1.6;
    if (Math.abs(x) > 6.8) { x = Math.sign(x) * 6.2; z += Math.sign(dz || side) * 3; }
    if (Math.abs(z) > 8.8) { z = Math.sign(z) * 8.2; x += (x > 0 ? -1 : 1) * 3; }
    return { ...this.walk(p, x, z, 0.1), b: r < 1.6 && c?.walk && this.rand() < 0.1 ? 1 : 0 };
  }
  static hint(s, p) { return s.holder === p.id ? 'Click to throw it' : s.loose?.[3] ? 'It is loose. Keep away' : ''; }
  state() { const c = this.loose; return { ...super.state(), holder: this.holder, loose: c && [r2(c.x), r2(c.y), r2(c.z), c.walk ? 1 : 0] }; }
}
