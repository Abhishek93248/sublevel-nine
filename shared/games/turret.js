// TURRET DUTY: everyone takes a turn on the gun while the others run the yard for points.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2, shoot, sight } from './base.js';

// x, z, half sizes, height
export const COVER = [[-5, 4.6, 1.1, 0.25, 2.2], [0.4, 5, 1.2, 0.25, 1.3], [5.4, 4, 1, 0.25, 2.2], [-2.4, 1.6, 1.1, 0.25, 2.2], [3, 0.8, 1.3, 0.25, 1.3], [-6, -0.8, 0.9, 0.25, 1.3], [0.4, -2.4, 0.9, 0.25, 2.2], [5.6, -2.6, 1, 0.25, 2.2], [-3.4, -4, 1, 0.25, 1.3]];
export const NEAR = -5.4, FAR = 7.4, NEST = [0, -8.7], DECK = 1.5;
const TURN = 17, COOL = 0.85;

export class Turret extends Game {
  static id = 'turret';
  static title = 'Turret duty';
  static brief = 'Everyone takes a turn on the gun. Runners score 2 for every line they cross. The gunner scores 2 for every hit.';
  static keys = 'WASD to run, Space to jump. On the gun: aim with the mouse, click to fire.';
  static fate = ['You left the yard', 'left the yard'];
  static world(get) { return { ...CHAMBER, boxes: [...COVER, [0, -8.75, 7.6, 1.3]], floor: () => 0, fixed: (p) => !!p.id && get()?.gunner === p.id }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-4, 8.4], [-1.4, 8.4], [1.4, 8.4], [4, 8.4]]);
    this.score = Object.fromEntries(players.map((p) => [p.id, 0]));
    this.queue = [...players].sort(() => rand() - 0.5);
    this.gunner = 0;
    this.shot = null;
    this.change();
  }
  change() {
    const old = this.players.find((p) => p.id === this.gunner);
    let g;
    do g = this.queue.shift(); while (g && !this.players.includes(g));
    if (old) this.home(old);
    if (!g) { this.over = true; return; }
    this.gunner = g.id;
    this.cycle++;
    this.cool = 1;
    for (const p of this.players) if (p !== g) this.home(p);
    Object.assign(g, { x: NEST[0], y: DECK, z: NEST[1], yaw: Math.PI, pitch: -0.1, vx: 0, vy: 0, vz: 0 });
    this.go('turn', TURN);
    this.events.push({ e: 'gunner', id: g.id });
  }
  home(p) { Object.assign(p, { x: -4.5 + p.slot * 3, y: 0, z: 8.5, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, to: -1 }); }

  act(p) {
    if (p.id !== this.gunner) return false;
    if (this.cool > 0) return true;
    this.cool = COOL;
    const hit = shoot(p, this.alive, COVER);
    this.events.push({ e: 'fire', id: p.id, line: hit.line });
    if (hit.q) { this.score[p.id] += 2; this.events.push({ e: 'hit', id: hit.q.id }); this.home(hit.q); hit.q.stun = 1; }
    return true;
  }
  play() {
    this.cool = Math.max(0, this.cool - STEP);
    if (!this.players.some((p) => p.id === this.gunner)) { this.change(); return; }
    for (const p of this.alive) if (p.id !== this.gunner && (p.to < 0 ? p.z < NEAR : p.z > FAR)) { p.to = -p.to; this.score[p.id] += 2; this.events.push({ e: 'home', id: p.id }); }
    if (this.t <= 0) this.change();
  }

  think(p) {
    const ai = p.ai;
    if (p.id === this.gunner) {
      const list = this.alive.filter((q) => q !== p);
      if (!(ai.n-- > 0) || !list.includes(ai.q)) { ai.n = 90; ai.q = this.pickOne(list); ai.ex = (this.rand() - 0.5) * 1.3; }
      if (!ai.q) return this.face(p, 0, 1, 5);
      const q = ai.q, i = this.face(p, q.x + q.vx * 0.12 + ai.ex, 1, q.z, 0.035);
      if (i.off < 0.05 && this.cool <= 0 && this.rand() < 0.08) { ai.ex = (this.rand() - 0.5) * 1.1; return { ...i, b: 2 }; }
      return i;
    }
    // run from one cover to the next, waiting behind it now and then
    const goal = p.to < 0 ? NEAR - 0.6 : FAR + 0.7;
    if (!ai.w || (ai.w[1] - p.z) * p.to <= 0.2 || ai.to !== p.to) {
      ai.to = p.to;
      const next = COVER.filter(([, z]) => (z - p.z) * p.to > 1.2).map(([x, z, hx]) => ({ z: z + 0.8, x, hx, d: Math.abs(z - p.z) + Math.abs(x - p.x) * 0.8 + this.rand() * 2 })).sort((a, b) => a.d - b.d)[0];
      ai.w = next && Math.abs(next.z - p.z) < Math.abs(goal - p.z) ? [next.x + (this.rand() < 0.5 ? -1 : 1) * (next.hx + 0.55), next.z] : [p.x, goal];
      ai.rest = this.rand() < 0.35 ? 25 : 0;
    }
    if (ai.rest-- > 0) return this.walk(p, p.x, p.z);
    return { ...this.walk(p, Math.max(-7, Math.min(7, ai.w[0])), ai.w[1] + p.to * 0.4, 0.1), b: this.rand() < 0.006 ? 1 : 0 };
  }
  static hint(s, p) { return s.gunner === p.id ? 'Click to fire' : p.z < 1 ? 'Cross, then run back' : 'Get to the far line'; }
  state() { const g = this.players.find((p) => p.id === this.gunner), r = g && sight(g); return { ...super.state(), score: this.score, gunner: this.gunner, cool: r2(this.cool / COOL), aim: r && [r2(r.dx), r2(r.dy), r2(r.dz)] }; }
}
