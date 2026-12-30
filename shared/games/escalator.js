// DOWN ESCALATOR: you are climbing a staircase that runs the wrong way. Every step is a direction to press.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2 } from './base.js';

export const LANES = [-5.4, -1.8, 1.8, 5.4], FOOT = 6.4, TOP = -6.6, RISE = 3.6;
export const placeOf = (h) => [RISE * h, FOOT + (TOP - FOOT) * h]; // height climbed 0..1 -> y, z
const DIRS = { U: [1, 0], D: [-1, 0], L: [0, -1], R: [0, 1] }, BACK = { U: 'D', D: 'U', L: 'R', R: 'L' }, STREAK = 9;

export class Escalator extends Game {
  static id = 'escalator';
  static face = 0;
  static title = 'Down escalator';
  static brief = 'Press the arrows as they come up to climb. A red arrow means press the opposite. Nine right in a row turns the leader\'s arrows red.';
  static keys = 'W, A, S, D or the arrow keys. Press what the arrow shows.';
  static fate = ['You went into the teeth', 'went into the teeth'];
  static death = 'grind';
  static world() { return { ...CHAMBER, boxes: [], floor: () => 0, fixed: () => true }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => [LANES[p.slot], 0]));
    this.climb = {}; this.next = {}; this.streak = {}; this.stun = {};
    for (const p of players) { this.climb[p.id] = 0.5; this.streak[p.id] = 0; this.next[p.id] = Array.from({ length: 4 }, () => this.draw()); p.yaw = 0; }
    this.go('climb', 70);
    this.set();
  }
  draw(red = this.rand() < Math.min(0.3, this.steps / 9000)) { return (red ? '-' : '') + this.pickOne(['U', 'D', 'L', 'R']); }
  set() { for (const p of this.alive) { const [y, z] = placeOf(this.climb[p.id]); Object.assign(p, { x: LANES[p.slot], y, z }); } }
  static topple = [1, 0]; // across the step, not down the stairs
  act() { return true; }

  input(p, i) {
    const now = Math.abs(i.f) < 0.5 && Math.abs(i.s) < 0.5 ? '' : Math.abs(i.f) >= Math.abs(i.s) ? (i.f > 0 ? 'U' : 'D') : i.s > 0 ? 'R' : 'L', was = p.dir;
    p.dir = now;
    if (!now || now === was || this.stun[p.id] > 0) return;
    const list = this.next[p.id], want = list[0].length > 1 ? BACK[list[0][1]] : list[0];
    if (now === want) {
      this.climb[p.id] = Math.min(1, this.climb[p.id] + 0.034);
      list.shift();
      list.push(this.draw());
      this.events.push({ e: 'stepup', id: p.id });
      if (++this.streak[p.id] % STREAK === 0) {
        const q = this.alive.filter((a) => a !== p).sort((a, b) => this.climb[b.id] - this.climb[a.id])[0];
        if (q) { this.next[q.id] = this.next[q.id].map((k, n) => (n ? `-${k.at(-1)}` : k)); this.events.push({ e: 'jam', id: q.id, by: p.id }); }
      }
    } else { this.climb[p.id] -= 0.045; this.streak[p.id] = 0; this.stun[p.id] = 0.4; this.events.push({ e: 'slip', id: p.id }); }
  }
  play() {
    this.speed = 0.055 + (70 - this.t) * 0.0022;
    for (const p of this.alive) {
      this.stun[p.id] = Math.max(0, (this.stun[p.id] || 0) - STEP);
      this.climb[p.id] -= this.speed * STEP;
      if (this.climb[p.id] <= 0) { this.climb[p.id] = 0; this.out(p); }
    }
    this.set();
    if (this.t <= 0) this.over = true;
  }
  get score() { return Object.fromEntries(this.players.map((p) => [p.id, Math.round(this.climb[p.id] * 100)])); }

  think(p) {
    const ai = p.ai, i = { f: 0, s: 0, yaw: 0, pitch: 0, b: 0 };
    ai.pace ??= 0.27 + this.rand() * 0.09;
    ai.t = (ai.t ?? 0.8) - STEP;
    if (ai.t > 0) { if (ai.down-- > 0) [i.f, i.s] = ai.key; return i; }
    const k = this.next[p.id][0], want = k.length > 1 ? BACK[k[1]] : k, bad = this.rand() < (k.length > 1 ? 0.14 : 0.035);
    ai.t = ai.pace * (0.8 + this.rand() * 0.5) + (k.length > 1 ? 0.12 : 0);
    ai.down = 4;
    ai.key = DIRS[bad ? this.pickOne(['U', 'D', 'L', 'R']) : want];
    return i;
  }
  state() { return { ...super.state(), climb: Object.fromEntries(Object.entries(this.climb).map(([k, v]) => [k, r2(v)])), next: this.next, streak: this.streak, stun: Object.fromEntries(Object.entries(this.stun).map(([k, v]) => [k, v > 0 ? 1 : 0])), speed: r2(this.speed || 0) }; }
}
