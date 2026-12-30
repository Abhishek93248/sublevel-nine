// RICOCHET: saw blades burst out of the walls and never stop bouncing. Jump them, or shove someone into one.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2 } from './base.js';

export const POSTS = [[-3.2, -3.6, 0.55, 0.55], [3.2, 3.6, 0.55, 0.55], [3.2, -3.6, 0.55, 0.55], [-3.2, 3.6, 0.55, 0.55]];
export const HATCHES = [[-1, -6], [1, 0], [-1, 6]]; // side wall, position along it
const R = 0.6, MOST = 9;

export class Ricochet extends Game {
  static id = 'ricochet';
  static title = 'Ricochet';
  static brief = 'Blades burst out of the wall hatches and never stop bouncing. Jump over them, or shove someone into one.';
  static fate = ['A blade found you', 'was found by a blade'];
  static death = 'slash';
  static world() { return { ...CHAMBER, boxes: POSTS, floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-1.8, 2], [1.8, 2], [-1.8, -2], [1.8, -2]]);
    this.saws = [];
    this.hatch = -1;
    this.speed = 5.4;
  }

  play() {
    const late = this.steps * STEP > 55; // nobody dodges for ever
    this.speed = Math.min(late ? 19 : 13.5, this.speed + STEP * (late ? 0.4 : 0.1));
    if (this.t <= 0) {
      if (this.stage === 'open') {
        const [s, z] = HATCHES[this.hatch], a = (this.rand() - 0.5) * 1.9;
        this.saws.push({ x: s * (CHAMBER.x - R - 0.05), z, vx: -s * Math.cos(a), vz: Math.sin(a) });
        this.events.push({ e: 'saw' });
        this.hatch = -1;
        this.go('rest', this.saws.length < 3 ? 2 : 4.6);
      } else if (this.saws.length < MOST) { this.cycle++; this.hatch = Math.floor(this.rand() * 3); this.go('open', 1.3); } else this.go('rest', 5);
    }
    for (const b of this.saws) {
      b.x += b.vx * this.speed * STEP; b.z += b.vz * this.speed * STEP;
      let hit = false;
      if (Math.abs(b.x) > CHAMBER.x - R) { b.x = Math.sign(b.x) * (CHAMBER.x - R); b.vx *= -1; hit = true; }
      if (Math.abs(b.z) > CHAMBER.z - R) { b.z = Math.sign(b.z) * (CHAMBER.z - R); b.vz *= -1; hit = true; }
      for (const [x, z, hx, hz] of POSTS) { const ox = hx + R - Math.abs(b.x - x), oz = hz + R - Math.abs(b.z - z); if (ox > 0 && oz > 0) { hit = true; if (ox < oz) { b.x += Math.sign(b.x - x) * ox; b.vx = Math.abs(b.vx) * Math.sign(b.x - x); } else { b.z += Math.sign(b.z - z) * oz; b.vz = Math.abs(b.vz) * Math.sign(b.z - z); } } }
      if (hit) { // a little wobble, so a blade never settles into one line
        const a = Math.atan2(b.vz, b.vx) + (this.rand() - 0.5) * 0.35;
        b.vx = Math.cos(a); b.vz = Math.sin(a);
        this.events.push({ e: 'clang', x: r2(b.x), z: r2(b.z) });
      }
      for (const p of this.alive) if (p.y < 0.5 && Math.hypot(p.x - b.x, p.z - b.z) < R + 0.2) { p.kx = b.vx * 7; p.kz = b.vz * 7; p.vy = 4; this.out(p); }
    }
  }

  think(p) {
    let x = p.x * 0.75, z = p.z * 0.75, jump = 0;
    const ai = p.ai;
    ai.nerve ??= 0.72 + this.rand() * 0.2;
    for (const b of this.saws) {
      const dx = p.x - b.x, dz = p.z - b.z, ahead = dx * b.vx + dz * b.vz, side = dx * -b.vz + dz * b.vx, when = ahead / this.speed;
      if (ahead < 0 || when > 1.1 || Math.abs(side) > 1.5) continue;
      const w = (1.2 - when) * 3, way = side >= 0 ? 1 : -1;
      x += -b.vz * way * w; z += b.vx * way * w;
      if (when < 0.24 && Math.abs(side) < 0.9) { if (ai.saw !== b) { ai.saw = b; ai.leap = this.rand() < ai.nerve; } if (ai.leap) jump = 1; }
    }
    const [q, d] = this.near(p, this.alive);
    if (q && d < 1.5 && this.rand() < 0.02) return { ...this.face(p, q.x, 1.2, q.z, 0.5), b: 2 };
    return { ...this.walk(p, x, z, 0.4), b: jump };
  }
  state() { return { ...super.state(), hatch: this.hatch, saws: this.saws.map((b) => [r2(b.x), r2(b.z), r2(b.vx * this.speed), r2(b.vz * this.speed)]) }; }
}
