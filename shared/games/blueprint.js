// BLUEPRINT: memorise a shape, then knock the same pieces out of your own block.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, rayBox, sight } from './base.js';

export const TABLES = [[-4.6, 4.8], [4.6, 4.8], [-4.6, -4.8], [4.6, -4.8]], CUBE = 0.36, BASE = 0.95;
export const cellPos = (i) => [((i % 3) - 1) * CUBE, BASE + (Math.floor(i / 9) + 0.5) * CUBE, (Math.floor(i / 3) % 3 - 1) * CUBE];
const HIDDEN = new Set([4, 13]); // the middle, and the one under it, can't be reached

export class Blueprint extends Game {
  static id = 'blueprint';
  static title = 'Blueprint';
  static brief = 'Memorise which pieces are missing, then knock the same ones out of your own block. Most mistakes goes. All correct? The slowest goes.';
  static keys = 'WASD to walk round your block, aim and click to knock a piece out. There is no putting it back.';
  static fate = ['Your work did not pass inspection', 'did not pass inspection'];
  static world() { return { ...CHAMBER, boxes: TABLES.map(([x, z]) => [x, z, 0.62, 0.62]), floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => [TABLES[p.slot][0], TABLES[p.slot][1] + 1.7]));
    for (const p of players) p.yaw = 0;
    this.cut = {}; this.when = {}; this.wrong = {};
    this.draw();
  }
  draw() {
    const n = 2 + this.cycle * 2;
    this.cycle++;
    this.plan = [...Array(27).keys()].filter((i) => !HIDDEN.has(i)).map((i) => [this.rand(), i]).sort((a, b) => a[0] - b[0]).slice(0, n).map((a) => a[1]);
    for (const p of this.players) { this.cut[p.id] = []; this.when[p.id] = 0; p.ai = {}; }
    this.wrong = {};
    this.go('study', 4 + this.cycle * 0.7);
  }
  chip(p, i) { this.cut[p.id].push(i); this.when[p.id] = this.steps; this.events.push({ e: 'chip', id: p.id, i }); }
  static target(p, cut) { // which piece p is looking at
    const [tx, tz] = TABLES[p.slot], r = sight(p);
    let best = -1, d = 3.4;
    for (let i = 0; i < 27; i++) { if (cut.includes(i)) continue; const [x, y, z] = cellPos(i), e = rayBox(r, tx + x, y, tz + z, CUBE / 2, CUBE / 2, CUBE / 2); if (e < d) { d = e; best = i; } }
    return best;
  }
  act(p) {
    if (this.stage !== 'carve') return this.stage === 'study';
    const i = Blueprint.target(p, this.cut[p.id]);
    if (i < 0) return false;
    this.chip(p, i);
    return true;
  }
  errors(p) { const c = this.cut[p.id]; return this.plan.filter((i) => !c.includes(i)).length + c.filter((i) => !this.plan.includes(i)).length; }

  play() {
    if (this.stage === 'carve' && this.t > 1.2 && this.alive.every((p) => this.cut[p.id].length >= this.plan.length)) this.t = 1.2; // everyone is finished
    if (this.t > 0) return;
    if (this.stage === 'study') this.go('carve', 9 + this.cycle * 3);
    else if (this.stage === 'carve') {
      for (const p of this.alive) this.wrong[p.id] = this.errors(p);
      this.go('judge', 2.6);
    } else if (this.stage === 'judge') {
      const most = Math.max(...this.alive.map((p) => this.wrong[p.id])), bad = this.alive.filter((p) => this.wrong[p.id] === most);
      this.out(bad.sort((a, b) => this.when[b.id] - this.when[a.id])[0]);
      if (this.alive.length > 1) this.draw();
    }
  }

  think(p) {
    const ai = p.ai, [x, z] = TABLES[p.slot], i = this.face(p, x, 1.4, z, 0.08);
    if (this.stage !== 'carve') return i;
    if (!ai.list) { ai.list = this.plan.map((c) => (this.rand() < 0.03 + this.cycle * 0.025 ? this.pickOne([0, 2, 6, 8, 18, 20, 24, 26, 22]) : c)); ai.t = 1 + this.rand(); }
    if ((ai.t -= STEP) <= 0 && ai.list.length) { const c = ai.list.shift(); ai.t = 0.6 + this.rand() * 0.8; if (!this.cut[p.id].includes(c)) this.chip(p, c); }
    return { ...i, s: Math.sin(this.steps * 0.02 + p.slot) > 0 ? 0.35 : -0.35, f: Math.hypot(p.x - x, p.z - z) > 1.9 ? 0.5 : 0 };
  }
  static hint(s) { return s.stage === 'study' ? 'Memorise it' : s.stage === 'carve' ? `${s.need} pieces to knock out` : ''; }
  state() { return { ...super.state(), plan: this.stage === 'carve' ? null : this.plan, need: this.plan.length, cut: this.cut, wrong: this.stage === 'judge' ? this.wrong : null }; }
}
