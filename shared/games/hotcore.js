// HOT CORE: one worker is stuck with an overheating core. Shove someone to hand it over before it blows.
import { CHAMBER } from '../worlds.js';
import { Game } from './base.js';

export const PILLARS = [[-3.4, -4, 0.5, 0.5], [3.4, -4, 0.5, 0.5], [-3.4, 4, 0.5, 0.5], [3.4, 4, 0.5, 0.5], [0, 0, 0.9, 0.9]];

export class HotCore extends Game {
  static id = 'hotcore';
  static title = 'Hot core';
  static brief = 'Whoever holds the core when it blows is out. Shove another worker to hand it over. The holder runs faster.';
  static fate = ['The core blew up in your hands', 'was holding the core'];
  static world(get) { return { ...CHAMBER, boxes: PILLARS, floor: () => 0, pace: (p) => (p.id && get()?.holder === p.id ? 1.22 : 1) }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-3, 7], [3, 7], [-3, -7], [3, -7]]);
    this.holder = 0;
  }

  shoved(q, by) {
    if (this.stage !== 'hot' || by.id !== this.holder) return;
    this.holder = q.id;
    q.shoveCool = Math.max(q.shoveCool, 0.8); // no instant return
    this.events.push({ e: 'pass', id: q.id });
  }

  play() {
    const who = this.alive.find((p) => p.id === this.holder);
    if (this.stage === 'hot' && !who) { this.holder = 0; this.go('rest', 1.2); return; } // the holder left the game
    if (this.t > 0) return;
    if (this.stage === 'rest') {
      this.cycle++;
      const list = this.alive;
      this.holder = list[Math.floor(this.rand() * list.length)].id;
      this.go('hot', 13 - this.cycle * 1.5 + this.rand() * 3);
      this.events.push({ e: 'pass', id: this.holder });
    } else {
      this.events.push({ e: 'boom', id: who.id });
      this.holder = 0;
      this.out(who);
      this.go('rest', 2);
    }
  }

  think(p) {
    const ai = p.ai, others = this.alive.filter((q) => q !== p), far = (q) => Math.hypot(q.x - p.x, q.z - p.z);
    if (!others.length) return this.walk(p, p.x, p.z);
    if (this.holder === p.id) {
      const mark = others.sort((a, b) => far(a) - far(b))[0], i = this.walk(p, mark.x, mark.z, 0.1);
      if (far(mark) < 1.45 && p.shoveCool <= 0 && this.rand() < 0.12) { i.yaw = Math.atan2(p.x - mark.x, p.z - mark.z); i.b = 2; }
      return i;
    }
    const threat = others.find((q) => q.id === this.holder);
    if (this.steps % 24 === p.slot || !ai.goal) { // the safest of a few places to run to
      let best = -Infinity;
      for (let n = 0; n < 7; n++) {
        const x = (this.rand() - 0.5) * 13, z = (this.rand() - 0.5) * 17, d = Math.hypot(x - p.x, z - p.z);
        const v = threat ? Math.hypot(x - threat.x, z - threat.z) - d * 0.35 - (((x - p.x) * (threat.x - p.x) + (z - p.z) * (threat.z - p.z)) / (d * far(threat) + 0.1)) * 4 : -d;
        if (v > best) { best = v; ai.goal = [x, z]; }
      }
    }
    return threat && far(threat) < 7 ? this.walk(p, ...ai.goal) : this.walk(p, p.x, p.z);
  }

  state() { return { ...super.state(), holder: this.holder }; }
}
