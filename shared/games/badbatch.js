// BAD BATCH: search the lockers for the injector. Whoever finds it must jab someone before the clock runs out.
import { BTN, STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2 } from './base.js';

export const PARTS_WALLS = [[-2.6, 0, 0.12, 3], [2.6, 0, 0.12, 3], [-5.4, -4.4, 0.9, 0.12], [5.4, 4.4, 0.9, 0.12], [0, 5.4, 1.5, 0.45], [0, -5.4, 1.5, 0.45]];
// x, z, and which way each locker's door faces
export const LOCKERS = [[-7.2, -7, 1], [-7.2, 0, 1], [-7.2, 7, 1], [7.2, -7, -1], [7.2, 0, -1], [7.2, 7, -1], [-2.35, 1.4, 1], [2.35, -1.4, -1], [-2.85, -1.4, -1], [2.85, 1.4, 1]];
export const doorOf = ([x, z, f]) => [x + f * 0.85, z];
const NEED = 0.85, REACH = 1.15;

export class BadBatch extends Game {
  static id = 'badbatch';
  static title = 'Bad batch';
  static brief = 'One locker hides an injector. Find it, then jab somebody before the clock runs out, or the dose is yours.';
  static keys = 'WASD to walk, hold click at a locker to search, click to jab or shove.';
  static fate = ['You got the bad batch', 'got the bad batch'];
  static death = 'poison';
  static world(get) { return { ...CHAMBER, boxes: [...PARTS_WALLS, ...LOCKERS.map(([x, z]) => [x, z, 0.3, 0.5])], floor: () => 0, pace: (p) => (p.id && get()?.holder === p.id ? 1.13 : 1) }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-1, 3.4], [1, 3.4], [-1, -3.4], [1, -3.4]]);
    this.holder = 0;
    this.dig = {};
    this.open = [];
    this.hide();
  }
  hide() { this.holder = 0; this.open = []; this.spot = Math.floor(this.rand() * LOCKERS.length); this.go('search', 26); }
  at(p) { return LOCKERS.findIndex((l, i) => { const [x, z] = doorOf(l); return !this.open.includes(i) && Math.hypot(p.x - x, p.z - z) < REACH; }); }

  input(p, i) {
    const l = this.stage === 'search' && i.b & BTN.hold ? this.at(p) : -1;
    if (l < 0) { delete this.dig[p.id]; return; }
    const d = this.dig[p.id]?.[0] === l ? this.dig[p.id] : (this.dig[p.id] = [l, 0]);
    if (!d[1]) this.events.push({ e: 'rummage', id: p.id });
    if ((d[1] += STEP) < NEED) return;
    delete this.dig[p.id];
    this.open.push(l);
    if (l === this.spot) { this.holder = p.id; p.shoveCool = 0.6; this.events.push({ e: 'found', id: p.id }); this.cycle++; this.go('hunt', 15 - this.cycle); } else this.events.push({ e: 'empty', id: p.id });
  }
  act(p) { return this.stage === 'search' && this.at(p) >= 0; }
  shoved(q, by) {
    delete this.dig[q.id];
    if (this.stage !== 'hunt' || by.id !== this.holder) return;
    this.events.push({ e: 'jab', id: q.id });
    this.out(q);
    this.hide();
  }

  play() {
    if (this.stage === 'hunt' && !this.alive.some((p) => p.id === this.holder)) { this.hide(); return; }
    if (this.t > 0) return;
    if (this.stage === 'hunt') { const p = this.alive.find((q) => q.id === this.holder); this.events.push({ e: 'jab', id: p.id }); this.out(p); }
    this.hide();
  }

  think(p) {
    const ai = p.ai, [q, d] = this.near(p, this.alive);
    if (this.stage === 'search') {
      if (ai.go === undefined || this.open.includes(ai.go)) ai.go = LOCKERS.map((l, i) => ({ i, d: Math.hypot(l[0] - p.x, l[1] - p.z) + this.rand() * 7 })).filter((l) => !this.open.includes(l.i)).sort((a, b) => a.d - b.d)[0]?.i;
      if (ai.go === undefined) return this.walk(p, p.x, p.z);
      const [x, z] = doorOf(LOCKERS[ai.go]);
      if (Math.hypot(p.x - x, p.z - z) < 0.9) return { ...this.face(p, LOCKERS[ai.go][0], 1.4, LOCKERS[ai.go][1]), b: 4 };
      return this.route(p, x, z);
    }
    ai.go = undefined;
    if (!q) return this.walk(p, p.x, p.z);
    if (this.holder === p.id) return d < 1.6 ? { ...this.face(p, q.x, 1.2, q.z, 0.25), f: 1, b: this.rand() < 0.12 ? 2 : 0 } : this.route(p, q.x, q.z);
    const h = this.alive.find((a) => a.id === this.holder);
    if (!(ai.flee > 0) || Math.hypot(ai.x - p.x, ai.z - p.z) < 1) { // run to the corner farthest from the injector
      ai.flee = 70;
      [ai.x, ai.z] = [[-5.2, -7.6], [5.2, -7.6], [-5.2, 7.6], [5.2, 7.6], [0, 8], [0, -8], [-5, 0.2], [5, -0.2]].map((c) => [Math.hypot(c[0] - h.x, c[1] - h.z) - Math.hypot(c[0] - p.x, c[1] - p.z) * 0.6 + this.rand() * 3, c]).sort((a, b) => b[0] - a[0])[0][1];
    }
    ai.flee--;
    return this.route(p, ai.x, ai.z);
  }
  route(p, x, z) { // round the ends of the partitions
    for (const w of [-2.6, 2.6]) if ((p.x - w) * (x - w) < 0 && Math.abs(p.z) < 3.4) { const end = Math.abs(p.z + z) > 0.2 ? Math.sign(p.z + z) : 1; return this.walk(p, p.x + (w - p.x) * (Math.abs(p.z) > 3.2 ? 1 : 0), end * 3.9, 0.1); }
    return this.walk(p, x, z, 0.2);
  }
  static hint(s, p) {
    if (s.stage === 'hunt') return s.holder === p.id ? 'Jab someone: get close and click' : 'Run';
    return LOCKERS.some((l, i) => { const [x, z] = doorOf(l); return !s.open.includes(i) && Math.hypot(p.x - x, p.z - z) < REACH; }) ? 'Hold click to search' : 'Find the injector';
  }
  state() { return { ...super.state(), holder: this.holder, open: this.open, dig: Object.fromEntries(Object.entries(this.dig).map(([k, v]) => [k, [v[0], r2(v[1] / NEED)]])) }; }
}
