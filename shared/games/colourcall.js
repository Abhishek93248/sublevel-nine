// COLOUR CALL: the board names a colour in lettering of another colour, and says which of the two counts.
// The last worker to reach that pad loses a life.
import { CHAMBER } from '../worlds.js';
import { STEP } from '../move.js';
import { Game } from './base.js';

export const COLOURS = [['RED', '#ff3b26'], ['GREEN', '#2fe05a'], ['BLUE', '#3f8cff'], ['YELLOW', '#ffd02e']];
export const PADS = [[-4.7, -6.2], [4.7, -6.2], [-4.7, 6.2], [4.7, 6.2]];
export const PAD_R = 1.8;
const LIVES = 2;

export class ColourCall extends Game {
  static id = 'colourcall';
  static title = 'Colour call';
  static brief = 'The board shows a word in coloured lettering and says which to follow: the word or the lettering. Last to reach that pad loses a life. You have two.';
  static fate = ['Too slow. You are out of lives', 'is out of lives'];
  static world() { return { ...CHAMBER, boxes: [], floor: () => 0 }; }

  constructor(players, rand = Math.random) {
    super(players, rand, [[-1.2, 1.2], [1.2, 1.2], [-1.2, -1.2], [1.2, -1.2]]);
    Object.assign(this, { lives: new Map(players.map((p) => [p.id, LIVES])), pads: [0, 1, 2, 3], word: 0, ink: 0, rule: 'word', goal: -1, safe: [] });
  }

  mix() { for (let i = 3; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [this.pads[i], this.pads[j]] = [this.pads[j], this.pads[i]]; } }

  call() {
    this.cycle++;
    const old = this.goal;
    do this.goal = Math.floor(this.rand() * 4); while (this.goal === old); // never the pad everyone is already on
    const right = this.pads[this.goal], wrong = (right + 1 + Math.floor(this.rand() * 3)) % 4;
    this.rule = this.rand() < 0.5 ? 'word' : 'lettering';
    [this.word, this.ink] = this.rule === 'word' ? [right, wrong] : [wrong, right];
    this.safe = [];
    this.go('call', 6);
    for (const p of this.players) p.ai = { wait: 0.35 + this.rand() * 0.8, pad: this.rand() < 0.16 ? this.pads.indexOf(wrong) : this.goal, fix: 1.3 + this.rand() };
  }

  play() {
    if (this.stage === 'rest') { if (this.t <= 0) this.call(); return; }
    if (this.stage === 'score') { if (this.t <= 0) { this.mix(); this.go('rest', 1.3); } return; }
    const [x, z] = PADS[this.goal], alive = this.alive;
    for (const p of alive) if (!this.safe.includes(p.id) && Math.hypot(p.x - x, p.z - z) < PAD_R) { this.safe.push(p.id); this.events.push({ e: 'home', id: p.id }); }
    const late = alive.filter((p) => !this.safe.includes(p.id));
    if (late.length > 1 && this.t > 0) return;
    for (const p of late) {
      this.lives.set(p.id, this.lives.get(p.id) - 1);
      if (this.lives.get(p.id) <= 0) this.out(p); else this.events.push({ e: 'strike', id: p.id });
    }
    this.go('score', 1.2);
  }

  think(p) {
    const ai = p.ai;
    if (this.stage !== 'call' || (ai.wait -= STEP) > 0) return this.walk(p, p.x, p.z);
    if ((ai.fix -= STEP) < 0) ai.pad = this.goal; // it notices its mistake
    const [x, z] = PADS[ai.pad];
    return this.walk(p, x + (p.slot % 2 - 0.5), z + (p.slot > 1 ? 0.5 : -0.5), 0.4);
  }

  state() { return { ...super.state(), pads: this.pads, word: this.word, ink: this.ink, rule: this.rule, goal: this.stage === 'score' ? this.goal : -1, safe: this.safe, score: Object.fromEntries(this.lives) }; }
}
