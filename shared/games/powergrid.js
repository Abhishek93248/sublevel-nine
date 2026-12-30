// POWER GRID: panels light up in the colour of whoever walked on them last. Most panels at the end wins.
import { CHAMBER } from '../worlds.js';
import { Game } from './base.js';

export const GRID = { cols: 8, rows: 10, w: (CHAMBER.x * 2) / 8, d: (CHAMBER.z * 2) / 10, count: 80 };
export const panelAt = (x, z) => [Math.max(0, Math.min(7, Math.floor((x + CHAMBER.x) / GRID.w))), Math.max(0, Math.min(9, Math.floor((z + CHAMBER.z) / GRID.d)))];
export const panelPos = (i) => [((i % 8) + 0.5) * GRID.w - CHAMBER.x, (Math.floor(i / 8) + 0.5) * GRID.d - CHAMBER.z];
const LIMIT = 40;

export class PowerGrid extends Game {
  static id = 'powergrid';
  static title = 'Power grid';
  static brief = 'Every panel you walk on lights in your colour. Hold the most when time runs out. Shove a worker to take the panels around them.';
  static world() { return { ...CHAMBER, boxes: [], floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-6, 8], [6, 8], [-6, -8], [6, -8]]);
    Object.assign(this, { stage: 'run', t: LIMIT, length: LIMIT, owner: new Array(GRID.count).fill(-1) });
  }

  count(p) { return this.owner.reduce((n, o) => n + (o === p.slot ? 1 : 0), 0); }

  shoved(q, by) {
    const [c, r] = panelAt(q.x, q.z);
    for (let y = Math.max(0, r - 1); y <= Math.min(9, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(7, c + 1); x++) this.owner[y * 8 + x] = by.slot;
    this.events.push({ e: 'grab', id: by.id });
  }

  play() {
    if (this.t <= 0) { this.over = true; return; }
    for (const p of this.players) { if (!p.ground) continue; const [c, r] = panelAt(p.x, p.z); this.owner[r * 8 + c] = p.slot; }
  }

  ranking() {
    const by = new Map();
    for (const p of this.players) { const n = this.count(p); by.set(n, [...(by.get(n) || []), p]); }
    return [...by].sort((a, b) => b[0] - a[0]).map((g) => g[1]);
  }

  think(p) {
    const ai = p.ai;
    if (!ai.goal || Math.hypot(ai.goal[0] - p.x, ai.goal[1] - p.z) < 0.5 || this.steps % 90 === p.slot) {
      let best = Infinity;
      for (let i = 0; i < GRID.count; i++) {
        if (this.owner[i] === p.slot) continue;
        const [x, z] = panelPos(i), score = Math.hypot(x - p.x, z - p.z) + this.rand() * 2.5;
        if (score < best) { best = score; ai.goal = [x, z]; }
      }
    }
    const i = this.walk(p, ...(ai.goal || [0, 0]), 0.2), q = this.players.find((o) => o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 1.4);
    i.f *= 0.85;
    if (q && p.shoveCool <= 0 && this.rand() < 0.03) { i.yaw = Math.atan2(p.x - q.x, p.z - q.z); i.b = 2; }
    return i;
  }

  state() { return { ...super.state(), owner: this.owner.map((o) => (o < 0 ? '.' : o)).join(''), score: Object.fromEntries(this.players.map((p) => [p.id, this.count(p)])) }; }
}
