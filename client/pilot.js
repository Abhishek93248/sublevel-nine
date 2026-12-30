// Your own body. It moves at once from your controls; when the server's answer arrives, any
// controls it hasn't seen yet are replayed on top, and a small difference is blended away.
import { STEP, movePlayer } from '/shared/move.js';

const KEYS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'kx', 'kz'];

export class Pilot {
  constructor(send) {
    this.send = send;
    this.seq = 1;
    this.pending = [];
    this.batch = [];
    this.body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, ground: true };
    this.before = { x: 0, y: 0, z: 0 };
    this.error = { x: 0, y: 0, z: 0 };
    this.clock = 0;
    this.ready = false;
  }

  snap() { this.ready = false; this.pending = []; this.batch = []; }

  // Runs whole steps for the time that has passed. `read` returns the controls.
  advance(dt, read, world, free) {
    this.clock = Math.min(this.clock + dt, 0.25);
    while (this.clock >= STEP) {
      this.clock -= STEP;
      const i = { seq: this.seq++, ...read() };
      const { x, y, z } = this.body;
      this.before = { x, y, z };
      if (free && this.ready) movePlayer(this.body, i, world);
      this.pending.push({ ...i, free });
      if (this.pending.length > 90) this.pending.shift();
      this.batch.push([i.seq, i.f, i.s, Math.round(i.yaw * 1000) / 1000, Math.round(i.pitch * 1000) / 1000, i.b]);
      if (this.batch.length >= 2) this.send({ t: 'i', a: this.batch.splice(0) });
    }
    const k = Math.exp(-12 * dt);
    for (const a of ['x', 'y', 'z']) this.error[a] *= k;
  }

  // row: this player's entry in a server update
  correct(row, world) {
    const b = this.body, old = { x: b.x, y: b.y, z: b.z };
    KEYS.forEach((k, i) => { b[k] = row[i + 1]; });
    b.ground = !!(row[11] & 2);
    this.pending = this.pending.filter((i) => i.seq > row[12]);
    for (const i of this.pending) if (i.free) movePlayer(b, i, world);
    const far = Math.hypot(old.x - b.x, old.y - b.y, old.z - b.z);
    if (!this.ready || far > 2.5) { this.error = { x: 0, y: 0, z: 0 }; this.before = { x: b.x, y: b.y, z: b.z }; this.ready = true; return; }
    for (const a of ['x', 'y', 'z']) { this.error[a] += old[a] - b[a]; this.before[a] += b[a] - old[a]; }
  }

  // Smooth position between steps, for the camera.
  get eye() {
    const k = this.clock / STEP, o = {};
    for (const a of ['x', 'y', 'z']) o[a] = this.before[a] + (this.body[a] - this.before[a]) * k + this.error[a];
    return o;
  }
}
