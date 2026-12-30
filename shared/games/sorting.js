// SORTING LINE: burn what the card says, pack the rest. The card keeps changing and the belt keeps speeding up.
import { STEP } from '../move.js';
import { CHAMBER } from '../worlds.js';
import { Game, r2 } from './base.js';

export const POSTS = [[-5.4, 3], [-1.8, 3], [1.8, 3], [5.4, 3]];
export const SHAPES = ['BOXES', 'BALLS', 'CANS'], DYES = [['RED', '#ff4a36'], ['BLUE', '#4a8dff'], ['YELLOW', '#ffc926']];
const LIVES = 3;
export const burns = (item, rule) => (rule[0] === 's' ? item[0] === +rule[1] : item[1] === +rule[1]) !== (rule[2] === '!');
export const ruleText = (r) => `${r[2] === '!' ? 'NOT ' : ''}${r[0] === 's' ? SHAPES[+r[1]] : DYES[+r[1]][0]}`;

export class Sorting extends Game {
  static id = 'sorting';
  static face = 0;
  static title = 'Sorting line';
  static brief = 'The board says what to burn. Everything else is packed. The rule keeps changing, and three mistakes put you in the furnace.';
  static keys = 'A or left to burn, D or right to pack.';
  static fate = ['You were sorted into the furnace', 'was sorted into the furnace'];
  static death = 'burn';
  static world() { return { ...CHAMBER, boxes: [], floor: () => 0, fixed: () => true }; }

  constructor(players, rand = Math.random) {
    super(players, rand, players.map((p) => POSTS[p.slot]));
    this.lives = {}; this.belt = {}; this.right = {};
    for (const p of players) { this.lives[p.id] = LIVES; this.right[p.id] = 0; this.belt[p.id] = null; p.yaw = 0; p.pitch = -0.35; }
    this.newRule();
    this.go('sort', 75);
  }
  newRule() { const was = this.rule; do this.rule = this.pickOne(['s', 'c']) + Math.floor(this.rand() * 3) + (this.cycle > 1 && this.rand() < 0.35 ? '!' : ''); while (this.rule === was); this.cycle++; this.left = 9; this.events.push({ e: 'rule' }); }
  get score() { return this.lives; }
  ranking() { const by = (p) => this.lives[p.id] * 1000 + this.right[p.id], left = this.alive; return [...[...new Set(left.map(by))].sort((a, b) => b - a).map((v) => left.filter((p) => by(p) === v)), ...this.outs.map((o) => o.list).reverse()].filter((g) => g.length); }
  act() { return true; }

  miss(p) { this.events.push({ e: 'wrong', id: p.id }); this.belt[p.id] = null; p.gap = 0.5; if (!--this.lives[p.id]) this.out(p); }
  input(p, i) {
    const now = Math.abs(i.s) < 0.5 ? 0 : Math.sign(i.s), was = p.dir, b = this.belt[p.id];
    p.dir = now;
    if (!now || now === was || !b) return;
    if (burns(b.item, this.rule) === (now < 0)) { this.right[p.id]++; this.belt[p.id] = null; p.gap = 0.16; this.events.push({ e: now < 0 ? 'burn' : 'pack', id: p.id }); } else this.miss(p);
  }
  play() {
    const pace = Math.max(0.62, 2.3 - (75 - this.t) * 0.032);
    if ((this.left -= STEP) <= 0) { this.newRule(); for (const p of this.alive) { this.belt[p.id] = null; p.gap = 0.9; } } // a moment to read it
    for (const p of this.alive) {
      const b = this.belt[p.id];
      if (!b) { if ((p.gap = (p.gap ?? 0.8) - STEP) <= 0) { const hot = this.rand() < 0.5; let item; do item = [Math.floor(this.rand() * 3), Math.floor(this.rand() * 3)]; while (burns(item, this.rule) !== hot); this.belt[p.id] = { item, t: pace, len: pace }; } } else if ((b.t -= STEP) <= 0) this.miss(p);
    }
    if (this.t <= 0) this.over = true;
  }

  think(p) {
    const b = this.belt[p.id], ai = p.ai, i = { f: 0, s: 0, yaw: 0, pitch: -0.35, b: 0 };
    if (!b) return i;
    if (ai.b !== b) { ai.b = b; ai.t = 0.38 + this.rand() * 0.34; ai.bad = this.rand() < 0.022 + this.cycle * 0.004; }
    if ((ai.t -= STEP) > 0) return i;
    i.s = burns(b.item, this.rule) !== ai.bad ? -1 : 1;
    return i;
  }
  state() { return { ...super.state(), score: this.lives, rule: this.rule, left: r2(this.left), right: this.right, belt: Object.fromEntries(Object.entries(this.belt).map(([k, b]) => [k, b && [...b.item, r2(1 - b.t / b.len)]])) }; }
}
