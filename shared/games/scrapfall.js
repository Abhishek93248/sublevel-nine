// SCRAPFALL: everyone has a platform and junk keeps landing on it. When the press comes down, the fullest platform goes.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2, sight } from './base.js';

export const DISCS = [[-3.9, 4.6], [3.9, 4.6], [-3.9, -4.6], [3.9, -4.6]], DISC_R = 2.5;
const on = (x, z) => DISCS.findIndex(([a, b]) => Math.hypot(x - a, z - b) < DISC_R);

export class Scrapfall extends Game {
  static id = 'scrapfall';
  static title = 'Scrapfall';
  static brief = 'Junk keeps landing on your platform. Pick it up and throw it at someone else. The fullest platform is crushed when the press drops.';
  static keys = 'WASD to walk, click to pick up junk, click again to throw it.';
  static fate = ['Your platform went down', 'went down with their platform'];
  static world(get) { return { ...CHAMBER, boxes: [], floor: (x, z) => { const i = on(x, z); return i >= 0 && !(get()?.down || []).includes(i) ? 0 : null; } }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => DISCS[p.slot]));
    this.down = DISCS.map((_, i) => i).filter((i) => !players.some((p) => p.slot === i));
    this.junk = [];
    this.next = 1;
    this.wait = 0.5;
    this.go('load', 13);
  }

  count(i) { return this.junk.filter((j) => j.rest && on(j.x, j.z) === i).length; }
  get score() { return Object.fromEntries(this.players.map((p) => [p.id, this.count(p.slot)])); }
  ranking() { const mine = this.alive; return [mine, ...this.outs.map((o) => o.list).reverse()].filter((g) => g.length); }

  act(p) {
    const held = this.junk.find((j) => j.by === p.id && j.held);
    if (held) {
      const r = sight(p);
      Object.assign(held, { held: false, rest: false, x: p.x + r.dx * 0.6, y: p.y + 1.5, z: p.z + r.dz * 0.6, vx: r.dx * 11, vy: r.dy * 11 + 3.2, vz: r.dz * 11, age: 0 });
      this.events.push({ e: 'throw', id: p.id });
      return true;
    }
    const [j, d] = this.near(p, this.junk.filter((q) => q.rest));
    if (!j || d > 1.5) return false;
    Object.assign(j, { rest: false, held: true, by: p.id });
    this.events.push({ e: 'pick', id: p.id });
    return true;
  }
  shoved(q) { const j = this.junk.find((k) => k.held && k.by === q.id); if (j) Object.assign(j, { held: false, x: q.x, y: q.y + 1.2, z: q.z, vx: 0, vy: 2, vz: 0, age: 0 }); }

  play() {
    const live = DISCS.map((_, i) => i).filter((i) => !this.down.includes(i));
    this.wait -= STEP;
    if (this.stage === 'load' && this.wait <= 0 && this.junk.length < 26) {
      this.wait = Math.max(0.45, 1.25 - this.cycle * 0.2);
      const [x, z] = DISCS[this.pickOne(live)], a = this.rand() * 6.28, r = this.rand() * 1.7;
      this.junk.push({ id: this.next++, k: Math.floor(this.rand() * 3), x: x + Math.cos(a) * r, y: 6.3, z: z + Math.sin(a) * r, vx: 0, vy: 0, vz: 0, age: 0, by: 0 });
    }
    for (const j of this.junk) {
      if (j.held) { const p = this.alive.find((q) => q.id === j.by); if (p) { j.x = p.x; j.y = p.y + 1.1; j.z = p.z; } else Object.assign(j, { held: false, vx: 0, vy: 0, vz: 0 }); continue; }
      const i = on(j.x, j.z);
      if (j.rest) { if (this.down.includes(i)) { j.rest = false; j.vy = 0; } continue; }
      j.age += STEP;
      j.vy -= 15 * STEP;
      j.x += j.vx * STEP; j.y += j.vy * STEP; j.z += j.vz * STEP;
      if (Math.abs(j.x) > CHAMBER.x - 0.3) { j.x = Math.sign(j.x) * (CHAMBER.x - 0.3); j.vx *= -0.4; }
      if (Math.abs(j.z) > CHAMBER.z - 0.3) { j.z = Math.sign(j.z) * (CHAMBER.z - 0.3); j.vz *= -0.4; }
      for (const q of this.alive) if (q.id !== j.by && Math.hypot(q.x - j.x, q.z - j.z) < 0.6 && Math.abs(j.y - q.y - 1) < 1 && Math.hypot(j.vx, j.vz) > 4) { q.kx = j.vx * 0.55; q.kz = j.vz * 0.55; q.vy = 2; j.vx *= -0.2; j.vz *= -0.2; this.events.push({ e: 'shoved', id: q.id, by: j.by }); }
      if (j.y < 0.25 && j.y > -0.4 && i >= 0 && !this.down.includes(i) && j.vy < 0) { j.y = 0.25; j.rest = true; j.vx = j.vy = j.vz = 0; j.by = 0; this.events.push({ e: 'thud', x: r2(j.x), z: r2(j.z) }); }
    }
    this.junk = this.junk.filter((j) => j.y > -12);
    if (this.t > 0) return;
    if (this.stage === 'load') {
      const top = Math.max(...live.map((i) => this.count(i)));
      let worst = live.filter((i) => this.count(i) === top);
      if (worst.length === live.length || worst.length > 1) worst = this.cycle > 4 || worst.length < live.length ? [this.pickOne(worst)] : []; // level all round: nobody goes this time
      this.doomed = worst;
      this.go('press', 1.1);
    } else if (this.stage === 'press') {
      this.down.push(...this.doomed);
      this.doomed = [];
      this.events.push({ e: 'boom' });
      this.cycle++;
      this.go('load', Math.max(8, 13 - this.cycle));
    }
  }

  think(p) {
    const held = this.junk.find((j) => j.held && j.by === p.id), ai = p.ai, [hx, hz] = DISCS[p.slot];
    if (held) {
      const q = this.alive.filter((a) => a !== p).sort((a, b) => a.slot - b.slot)[(ai.n ?? p.slot) % Math.max(1, this.alive.length - 1)];
      if (!q) return this.walk(p, hx, hz);
      const [tx, tz] = DISCS[q.slot], d = Math.hypot(tx - p.x, tz - p.z), i = this.face(p, tx, p.y + 1.62 + (d * d * 15) / 242 - d * 0.29 - 1.3, tz, 0.1);
      if (i.off < 0.08 && this.rand() < 0.12) { ai.n = Math.floor(this.rand() * 3); return { ...i, b: 2 }; }
      return i;
    }
    const mine = this.junk.filter((j) => j.rest && on(j.x, j.z) === p.slot), [j, d] = this.near(p, mine);
    if (!j) return this.walk(p, hx, hz, 0.6);
    return d < 1.4 ? { ...this.walk(p, p.x, p.z), b: this.rand() < 0.07 ? 2 : 0 } : this.walk(p, j.x, j.z, 1);
  }
  static hint(s, p) { return s.junk.some((j) => j[5] === p.id) ? 'Click to throw' : s.junk.some((j) => !j[5] && Math.hypot(j[2] - p.x, j[4] - p.z) < 1.5 && j[3] < 0.5) ? 'Click to pick up' : ''; }
  state() { return { ...super.state(), score: this.score, down: this.down, doomed: this.doomed || [], junk: this.junk.map((j) => [j.id, j.k, r2(j.x), r2(j.y), r2(j.z), j.held ? j.by : 0]) }; }
}
