// FUSE RUN: grab a fuse, carry it to your own socket. A shove makes someone drop theirs.
import { CHAMBER } from '../worlds.js';
import { Game } from './base.js';

export const SOCKETS = [[-6.1, 7.9], [6.1, 7.9], [-6.1, -7.9], [6.1, -7.9]]; // by worker slot
export const CRATES = [[0, 0, 1.5, 0.7], [-3.6, -3.4, 0.6, 0.6], [3.6, 3.4, 0.6, 0.6], [3.4, -4, 0.6, 0.6], [-3.4, 4, 0.6, 0.6]];
export const GOAL = 5;
const LIMIT = 60, ON_FLOOR = 4;
const r2 = (v) => Math.round(v * 100) / 100;

export class FuseRun extends Game {
  static id = 'fuserun';
  static title = 'Fuse run';
  static brief = `Walk over a fuse to pick it up and carry it to the socket in your colour. First to ${GOAL}. Shove a worker to make them drop theirs.`;
  static world() { return { ...CHAMBER, boxes: CRATES, floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => [SOCKETS[p.slot][0] * 0.8, SOCKETS[p.slot][1] * 0.85]));
    Object.assign(this, { stage: 'run', t: LIMIT, length: LIMIT, items: [], nextId: 1, carry: new Map(), score: new Map(players.map((p) => [p.id, 0])) });
    while (this.items.length < ON_FLOOR) this.spawn();
  }

  spawn() {
    for (let n = 0; n < 40; n++) {
      const x = (this.rand() - 0.5) * 9.5, z = (this.rand() - 0.5) * 11;
      if (CRATES.some(([bx, bz, hx, hz]) => Math.abs(x - bx) < hx + 0.6 && Math.abs(z - bz) < hz + 0.6)) continue;
      if (this.items.some((i) => Math.hypot(i.x - x, i.z - z) < 2) || this.players.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6)) continue;
      this.items.push({ id: this.nextId++, x, z, wait: 0 });
      return;
    }
  }

  shoved(q) {
    if (!this.carry.delete(q.id)) return;
    this.items.push({ id: this.nextId++, x: q.x, z: q.z, wait: 30 }); // a moment before anyone can take it
    this.events.push({ e: 'spill', id: q.id });
  }

  play() {
    if (this.t <= 0) { this.over = true; return; }
    for (const id of this.carry.keys()) if (!this.players.some((p) => p.id === id)) this.carry.delete(id);
    for (const i of this.items) i.wait--;
    for (const p of this.players) {
      if (this.carry.has(p.id)) {
        const [x, z] = SOCKETS[p.slot];
        if (Math.hypot(p.x - x, p.z - z) > 1.5) continue;
        this.carry.delete(p.id);
        this.score.set(p.id, this.score.get(p.id) + 1);
        this.events.push({ e: 'plug', id: p.id });
        if (this.score.get(p.id) >= GOAL) this.over = true;
      } else {
        const i = this.items.findIndex((it) => it.wait <= 0 && Math.hypot(it.x - p.x, it.z - p.z) < 0.75);
        if (i < 0) continue;
        this.items.splice(i, 1);
        this.carry.set(p.id, 1);
        this.events.push({ e: 'pick', id: p.id });
      }
    }
    if (this.items.length + this.carry.size < ON_FLOOR + 1 && this.steps % 45 === 0) this.spawn();
  }

  ranking() {
    const by = new Map();
    for (const p of this.players) { const s = this.score.get(p.id); by.set(s, [...(by.get(s) || []), p]); }
    return [...by].sort((a, b) => b[0] - a[0]).map((g) => g[1]);
  }

  think(p) {
    const ai = p.ai;
    if (this.steps % 20 === p.slot || !ai.goal) {
      if (this.carry.has(p.id)) ai.goal = SOCKETS[p.slot];
      else {
        const near = this.items.map((i) => [Math.hypot(i.x - p.x, i.z - p.z) + this.rand() * 1.5, i]).sort((a, b) => a[0] - b[0])[0];
        ai.goal = near ? [near[1].x, near[1].z] : [0, 2];
      }
    }
    const i = this.walk(p, ...ai.goal, 0.1);
    i.f *= 0.88; // workers on autopilot are in less of a hurry
    const mark = this.players.find((q) => q !== p && this.carry.has(q.id) && Math.hypot(q.x - p.x, q.z - p.z) < 1.4);
    if (mark && !this.carry.has(p.id) && p.shoveCool <= 0 && this.rand() < 0.04) { i.yaw = Math.atan2(p.x - mark.x, p.z - mark.z); i.b = 2; }
    return i;
  }

  state() { return { ...super.state(), items: this.items.map((i) => [i.id, r2(i.x), r2(i.z)]), carry: [...this.carry.keys()], score: Object.fromEntries(this.score) }; }
}
