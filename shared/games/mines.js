// LIVE GROUND: a folded corridor full of buried mines, with a grinder coming up behind.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game } from './base.js';

export const LANE = 5.1, DIVIDE = [[-2.55, -1.5, 0.12, 8.1], [2.55, 1.5, 0.12, 8.1]];
const RUN = 15.6, TURN = LANE; // length of a lane, and of the step across to the next one
export const LENGTH = RUN * 3 + TURN * 2;
// Distance along the corridor and offset from its middle, to a place in the hall, and back.
export function spot(s, off) {
  if (s <= RUN) return [-LANE + off, -7.8 + s];
  if (s <= RUN + TURN) return [-LANE + s - RUN, 7.8 - off];
  if (s <= RUN * 2 + TURN) return [-off, 7.8 - (s - RUN - TURN)];
  if (s <= RUN * 2 + TURN * 2) return [s - RUN * 2 - TURN, -7.8 + off];
  return [LANE + off, -7.8 + s - RUN * 2 - TURN * 2];
}
export function along(x, z) {
  const top = z > 6.7, low = z < -6.7, one = RUN + x + LANE, two = RUN * 2 + TURN + x; // in a corner, sideways counts too
  if (x < -2.55) return top ? Math.max(z + 7.8, one) : z + 7.8;
  if (x < 2.55) { const s = RUN + TURN + 7.8 - z; return top ? Math.min(s, one) : low ? Math.max(s, two) : s; }
  const s = RUN * 2 + TURN * 2 + z + 7.8;
  return low ? Math.min(s, two) : s;
}
const ROWS = 1.3, OFFS = [-1.75, -0.58, 0.58, 1.75];

export class Mines extends Game {
  static id = 'mines';
  static title = 'Live ground';
  static brief = 'Reach the far end first. Stand still to ping the mines around you, but everyone sees your ping, and the grinder never stops.';
  static keys = 'WASD to walk, stand still to ping, Space to jump, click to shove.';
  static fate = ['You did not make it across', 'did not make it across'];
  static death = 'blast';
  static world() { return { ...CHAMBER, boxes: DIVIDE, floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-6.4, -7.4], [-5.5, -7.4], [-4.6, -7.4], [-3.7, -7.4]]);
    for (const p of players) p.yaw = Math.PI;
    this.mines = [];
    this.rows = []; // one clear square in each row, for the bots
    this.lit = {};
    this.grinder = -6;
    let way = 1;
    for (let s = 3.4; s < LENGTH - 1.5; s += ROWS) { // a random walk of clear squares always leads through
      if ([RUN, RUN + TURN, RUN * 2 + TURN, RUN * 2 + TURN * 2].some((k) => Math.abs(s - k) < 1.7) || (s > RUN && s < RUN + TURN) || (s > RUN * 2 + TURN && s < RUN * 2 + TURN * 2)) continue;
      const was = way;
      way = Math.max(0, Math.min(3, way + Math.floor(rand() * 3) - 1));
      this.rows.push({ s, off: OFFS[way] });
      const spare = [0, 1, 2, 3].filter((k) => k !== way && k !== was);
      for (let n = 0; n < (rand() < 0.6 ? 2 : 1) && spare.length; n++) { const [x, z] = spot(s, OFFS[spare.splice(Math.floor(rand() * spare.length), 1)[0]] + (rand() - 0.5) * 0.3); this.mines.push({ x, z, s }); }
    }
    this.go('run', 60);
  }

  play() {
    this.grinder += STEP * (0.75 + (60 - this.t) * 0.021);
    for (const k of Object.keys(this.lit)) if ((this.lit[k] -= STEP) <= 0) delete this.lit[k];
    for (const p of this.racing) {
      const s = along(p.x, p.z);
      p.rest = Math.hypot(p.vx, p.vz) < 0.4 && p.ground ? (p.rest || 0) + STEP : 0;
      if (p.rest > 0.45) {
        p.rest = -0.9;
        this.events.push({ e: 'ping', id: p.id, x: p.x, z: p.z });
        this.mines.forEach((m, i) => { if (!m.gone && Math.hypot(m.x - p.x, m.z - p.z) < 3.6) this.lit[i] = 2.6; });
      }
      const hit = p.y < 0.25 && this.mines.find((m) => !m.gone && Math.hypot(m.x - p.x, m.z - p.z) < 0.52);
      if (hit) {
        hit.gone = true;
        this.events.push({ e: 'boom', id: p.id, x: hit.x, z: hit.z });
        for (const q of this.racing) { const dx = q.x - hit.x, dz = q.z - hit.z, d = Math.hypot(dx, dz) || 1; if (q !== p && d < 2.4) { q.kx = (dx / d) * 8; q.kz = (dz / d) * 8; q.vy = 3; } }
        this.out(p);
      } else if (s < this.grinder) this.out(p, 'grind');
      else if (s > LENGTH - 0.9) this.finish(p);
    }
  }

  think(p) {
    if (this.done.includes(p)) return this.walk(p, p.x, p.z);
    const ai = p.ai, s = along(p.x, p.z);
    ai.known ??= {};
    if (ai.still > 0) { ai.still -= STEP; return this.walk(p, p.x, p.z); }
    if (s > (ai.next ?? 2) && s - this.grinder > 3) { ai.next = s + 3.4 + this.rand() * 1.8; ai.still = 0.75 + this.rand() * 0.3; }
    const row = this.rows.findIndex((r) => r.s > s - 0.1), r = this.rows[row];
    if (!r || r.s > s + 2.6) { const [x, z] = spot(Math.min(LENGTH, s + 1.3), 0); return this.walk(p, x, z, 0.05); }
    const guess = (ai.known[row] ??= this.rand() < 0.045 ? this.pickOne(OFFS) : r.off), [x, z] = spot(r.s + 0.35, guess); // now and then they guess
    return this.walk(p, x, z, 0.02);
  }
  static hint(s, p) { const gap = along(p.x, p.z) - s.grinder; return gap < 4 ? 'The grinder is right behind you' : `${Math.max(0, Math.round(LENGTH - along(p.x, p.z)))} m to go. Stand still to ping`; }
  state() { return { ...super.state(), grinder: Math.round(this.grinder * 100) / 100, lit: Object.keys(this.lit).map((i) => [+i, Math.round(this.mines[i].x * 100) / 100, Math.round(this.mines[i].z * 100) / 100]) }; }
}
