// Machinery, alarms and footsteps, synthesised from filtered noise and struck-metal tones.
let ctx = null, master = null, room = null, noise = null, level = 0.7, hum = null;

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ctx = new C();
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const out = ctx.createDynamicsCompressor();
  out.connect(ctx.destination);
  master = ctx.createGain();
  master.gain.value = level;
  master.connect(out);
  // concrete-room echo
  room = ctx.createConvolver();
  const len = ctx.sampleRate * 1.9, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const b = ir.getChannelData(ch); let low = 0; for (let i = 0; i < len; i++) { low += ((Math.random() * 2 - 1) - low) * 0.32; b[i] = low * (1 - i / len) ** 3.2; } }
  room.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.5;
  room.connect(wet).connect(master);
  ambience();
}
export function setLevel(v) { level = v; if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }

function ambience() {
  const fanNoise = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  fanNoise.buffer = noise; fanNoise.loop = true;
  f.type = 'lowpass'; f.frequency.value = 260;
  g.gain.value = 0.2; lfo.frequency.value = 5.2; lg.gain.value = 0.05;
  lfo.connect(lg).connect(g.gain);
  fanNoise.connect(f).connect(g).connect(master);
  fanNoise.start(); lfo.start();
  hum = ctx.createGain();
  hum.gain.value = 0.055;
  hum.connect(master);
  for (const [hz, v] of [[50, 1], [100, 0.5], [150.5, 0.16], [36.7, 0.9]]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = hz === 100 ? 'triangle' : 'sine'; o.frequency.value = hz; og.gain.value = v; o.connect(og).connect(hum); o.start(); }
  const groan = () => { if (ctx.state === 'running') { const v = 0.05 + Math.random() * 0.05; metal(62 + Math.random() * 50, 2.6, v, 1); } setTimeout(groan, 7000 + Math.random() * 13000); };
  setTimeout(groan, 5000);
}

function chain(vol, pan) {
  const g = ctx.createGain(), p = ctx.createStereoPanner?.();
  g.gain.value = vol;
  if (p) { p.pan.value = pan; g.connect(p); p.connect(master); p.connect(room); } else { g.connect(master); g.connect(room); }
  return g;
}
let bus = null;
function burst(freq, len, vol, type = 'lowpass', q = 0.7, at = 0, to = freq) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
  s.connect(f).connect(g).connect(bus || master);
  s.start(t, Math.random() * 2, len + 0.05);
}
function tone(hz, len, vol, type = 'sine', at = 0, to = hz) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0005, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
  o.connect(g).connect(bus || master);
  o.start(t); o.stop(t + len + 0.05);
}
function metal(hz, len, vol, at = 0) { for (const [r, v] of [[1, 1], [2.76, 0.55], [5.4, 0.3], [8.93, 0.16], [1.48, 0.4]]) tone(hz * r * (0.99 + Math.random() * 0.02), len / Math.sqrt(r), vol * v, 'sine', at); }

// ---- guns: built one sample at a time, because layered tones never sound like a gun ----
const made = {};
function sample(name, vol = 1, rate = 1, at = 0) {
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = made[name] ??= buffer(name);
  s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
  g.gain.value = vol;
  s.connect(g).connect(bus || master);
  s.start(ctx.currentTime + at);
}
// paint(t, noise, low) -> one sample. low(cutoff, name) is noise with the highs taken off, twice over.
export function render(rate, seconds, paint, drive) {
  const n = Math.floor(rate * seconds), out = new Float32Array(n), one = {}, two = {};
  let white = 0, top = 0;
  const low = (hz, key) => { const k = Math.min(0.9, (6.2832 * hz) / rate); one[key] = (one[key] || 0) + (white - (one[key] || 0)) * k; two[key] = (two[key] || 0) + (one[key] - (two[key] || 0)) * k; return (two[key] * 1.6) / Math.sqrt(k); };
  for (let i = 0; i < n; i++) { white = Math.random() * 2 - 1; out[i] = Math.tanh(paint(i / rate, white, low) * drive); top = Math.max(top, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] *= (0.95 / top) * Math.min(1, (n - i) / (rate * 0.05));
  return out;
}
const E = (t, span) => (t < 0 ? 0 : Math.exp(-t / span)), knock = (t, list) => (t < 0 ? 0 : list.reduce((v, [hz, span, k]) => v + Math.sin(6.2832 * hz * t) * Math.exp(-t / span) * k, 0));
const PARTS = [[640, 0.02, 0.8], [1130, 0.016, 0.7], [1870, 0.012, 0.6], [2740, 0.01, 0.5], [4150, 0.007, 0.4]];
const ROOM = [[0.031, 0.3], [0.052, 0.24], [0.088, 0.22], [0.139, 0.17], [0.215, 0.12]]; // echoes off the walls: when, and how loud
export const RECIPES = {
  // the crack, the burning powder, the thump in your chest, then the room answering
  shotgun: [2, (t, white, low) => { let v = low(620 * E(t, 0.5) + 120, 'z') * E(t, 0.42) * (1 - E(t, 0.015)) * 0.2 + Math.sin(6.2832 * (46 * t + 5 * (1 - E(t, 0.04)))) * E(t, 0.13) * 0.62; if (t < 0.4) v += white * E(t, 0.005) * 2.2 + low(4200 * E(t, 0.04) + 300, 'a') * E(t, 0.034) * 1.1; for (const [d, k] of ROOM) if (t > d && t < d + 0.14) v += low(1500, d) * E(t - d, 0.024) * k; return v; }, 1.5],
  // back, and home: two heavy steel clacks with the slide running between them
  rack: [0.62, (t, white, low) => { const b = t - 0.03, f = t - 0.235; return knock(b, PARTS) * 0.8 + white * E(b, 0.004) * 0.7 + knock(b, [[210, 0.03, 0.7]]) + knock(f, PARTS.map(([h, s, k]) => [h * 0.86, s * 1.5, k])) * 1.1 + white * E(f, 0.005) * 0.9 + knock(f, [[150, 0.045, 1]]) + low(3200, 's') * (t > 0.04 && t < 0.23 ? 0.13 * Math.sin(((t - 0.04) / 0.19) * Math.PI) : 0); }, 1.3],
  // air let out of a ram, then steel stopping dead
  drop: [1, (t, white, low) => { const h = t - 0.37; return (white - low(1500, 'h') * 0.4) * 0.16 * E(t, 0.2) * Math.min(1, t * 40) + low(420, 'r') * 0.4 * Math.min(1, t * 6) * (t < 0.37 ? 1 : 0) + knock(h, [[58, 0.12, 1.4], [131, 0.09, 0.8], [317, 0.11, 0.4], [743, 0.07, 0.25], [1310, 0.05, 0.15]]) + white * E(h, 0.008) * 0.6; }, 1.3],
};
// Worked out while the game loads, before there is any sound to play them with.
const RATE = 44100, painted = {};
export function prepare() { for (const [name, [seconds, paint, drive]] of Object.entries(RECIPES)) painted[name] ??= render(RATE, seconds, paint, drive); }
function buffer(name) { prepare(); const b = ctx.createBuffer(1, painted[name].length, RATE); b.copyToChannel(painted[name], 0); return b; }

const SOUNDS = {
  sentry: () => sample('drop', 0.9),
  rack: () => sample('rack', 1.1),
  execute: () => { sample('shotgun', 1.9); burst(420, 0.2, 0.7, 'lowpass', 1.2, 0.03, 110); },
  fire: () => sample('shotgun', 0.85, 1.35),
  step: () => { burst(170 + Math.random() * 90, 0.09, 0.4); metal(210 + Math.random() * 60, 0.13, 0.035); burst(2600, 0.035, 0.07, 'bandpass'); },
  jump: () => burst(420, 0.1, 0.2, 'bandpass'),
  land: () => { burst(130, 0.17, 0.85); metal(150, 0.3, 0.1); },
  show: () => { for (let i = 0; i < 7; i++) burst(3800 + Math.random() * 2500, 0.03, 0.14, 'highpass', 1, i * 0.028); tone(120, 0.9, 0.09, 'sawtooth'); tone(99.4, 1.2, 0.07, 'square'); },
  dark: () => { burst(210, 0.22, 0.9); metal(120, 0.45, 0.2); tone(300, 0.7, 0.09, 'sawtooth', 0.02, 42); },
  tick: () => { burst(2400, 0.025, 0.35, 'bandpass', 3); tone(760, 0.05, 0.1, 'square'); },
  drop: () => { burst(95, 0.9, 1.3); for (let i = 0; i < 6; i++) metal(75 + Math.random() * 90, 0.9 + Math.random(), 0.11, Math.random() * 0.14); burst(3000, 1.3, 0.3, 'highpass', 0.7, 0.03, 700); for (let i = 0; i < 3; i++) { tone(415, 0.3, 0.13, 'sawtooth', 0.05 + i * 0.58); tone(311, 0.28, 0.13, 'sawtooth', 0.34 + i * 0.58); } },
  reset: () => { burst(240, 0.95, 0.32, 'bandpass', 2, 0, 620); tone(64, 0.95, 0.24, 'sawtooth', 0, 118); burst(110, 0.2, 0.95, 'lowpass', 0.7, 0.8); metal(98, 0.55, 0.16, 0.8); },
  warn: () => { tone(233, 0.5, 0.1, 'square'); burst(4200, 0.9, 0.16, 'highpass', 0.8, 0, 6500); },
  blast: () => { burst(5200, 0.75, 0.75, 'highpass', 0.6, 0, 1800); burst(140, 0.4, 1.1); metal(88, 0.8, 0.14); },
  turn: () => { for (let i = 0; i < 3; i++) tone(520, 0.13, 0.12, 'square', i * 0.28); burst(300, 0.8, 0.3, 'bandpass', 2, 0.1, 110); },
  arm: () => { burst(120, 0.5, 1); metal(74, 1.4, 0.26); tone(70, 0.9, 0.2, 'sawtooth', 0, 130); },
  pick: () => { metal(880, 0.22, 0.12); tone(660, 0.12, 0.07, 'triangle', 0.05); },
  plug: () => { burst(1500, 0.05, 0.5, 'bandpass', 2); metal(330, 0.4, 0.16, 0.03); tone(392, 0.16, 0.1, 'sawtooth', 0.06); tone(587, 0.3, 0.1, 'sawtooth', 0.18); },
  spill: () => { metal(1240, 0.3, 0.13); metal(990, 0.25, 0.1, 0.12); },
  pass: () => { burst(900, 0.2, 0.4, 'bandpass', 1.5, 0, 2400); tone(330, 0.35, 0.12, 'sawtooth', 0, 660); },
  call: () => { tone(392, 0.16, 0.12, 'square'); tone(523, 0.3, 0.12, 'square', 0.14); burst(1800, 0.05, 0.3, 'bandpass', 2); },
  beam: () => { burst(900, 0.08, 0.8, 'bandpass', 2); tone(110, 1.1, 0.13, 'sawtooth', 0.05, 165); },
  spot: () => { tone(1180, 0.09, 0.1, 'square'); tone(1180, 0.09, 0.1, 'square', 0.13); },
  grab: () => { tone(262, 0.3, 0.12, 'sawtooth', 0, 784); burst(3000, 0.2, 0.25, 'highpass'); },
  home: () => { tone(523, 0.1, 0.1, 'triangle'); tone(784, 0.2, 0.1, 'triangle', 0.08); },
  strike: () => { tone(196, 0.4, 0.15, 'sawtooth', 0, 98); burst(200, 0.2, 0.6); },
  signal: () => { for (let i = 0; i < 3; i++) { tone(311, 0.3, 0.13, 'square', i * 0.5); tone(233, 0.2, 0.13, 'square', 0.25 + i * 0.5); } burst(60, 2.4, 0.5, 'lowpass', 0.7, 0, 130); },
  swap: () => { tone(740, 0.08, 0.13, 'square'); tone(494, 0.16, 0.13, 'square', 0.09); },
  train: () => { for (const h of [311, 370, 466]) tone(h, 1, 0.13, 'sawtooth', 0, h * 0.92); burst(75, 1.7, 1.7); burst(1400, 1.5, 0.7, 'bandpass', 0.6, 0, 500); for (let i = 0; i < 12; i++) metal(110 + (i % 2) * 40, 0.25, 0.14, 0.1 + i * 0.11); },
  ping: () => { tone(1320, 0.6, 0.13); tone(1320, 0.5, 0.05, 'sine', 0.22); },
  open: () => { burst(260, 0.7, 0.5, 'bandpass', 2); for (let i = 0; i < 3; i++) tone(660, 0.1, 0.1, 'square', i * 0.3); },
  saw: () => { metal(620, 1.1, 0.16); burst(3400, 0.9, 0.45, 'bandpass', 3, 0, 5200); },
  clang: () => { metal(700 + Math.random() * 300, 0.35, 0.09); burst(4200, 0.08, 0.25, 'highpass'); },
  throw: () => burst(500, 0.25, 0.45, 'bandpass', 1.2, 0, 1500),
  thud: () => { burst(150, 0.16, 0.7); metal(190 + Math.random() * 120, 0.3, 0.09); },
  press: () => { tone(180, 1, 0.15, 'square'); burst(300, 1, 0.5, 'bandpass', 2, 0, 90); },
  rummage: () => { for (let i = 0; i < 5; i++) { burst(1500 + Math.random() * 1500, 0.06, 0.25, 'bandpass', 2, i * 0.15); metal(500 + Math.random() * 500, 0.1, 0.03, i * 0.15); } },
  empty: () => { metal(150, 0.35, 0.13); burst(260, 0.1, 0.5); },
  found: () => { for (const [h, t] of [[330, 0], [349, 0.12], [370, 0.24], [392, 0.36]]) tone(h, 0.5, 0.12, 'sawtooth', t); },
  hunt: () => { for (let i = 0; i < 4; i++) burst(70, 0.16, 1.1, 'lowpass', 0.7, i * 0.42); },
  jab: () => { burst(5200, 0.18, 0.6, 'highpass'); tone(900, 0.5, 0.13, 'sawtooth', 0.04, 140); },
  hit: () => { burst(190, 0.25, 1.1); tone(320, 0.35, 0.12, 'sawtooth', 0, 110); },
  gunner: () => { metal(130, 0.6, 0.2); burst(1200, 0.06, 0.6, 'bandpass', 2, 0.2); burst(1200, 0.06, 0.6, 'bandpass', 2, 0.32); },
  armed: () => { burst(1700, 0.05, 0.8, 'bandpass', 2); burst(900, 0.06, 0.8, 'bandpass', 2, 0.13); tone(220, 0.9, 0.16, 'sawtooth', 0.2, 233); },
  stepup: () => { burst(900, 0.04, 0.4, 'bandpass', 2); metal(330, 0.12, 0.05); },
  slip: () => { burst(500, 0.3, 0.6, 'bandpass', 1.4, 0, 150); tone(150, 0.25, 0.14, 'square'); },
  jam: () => { tone(155, 0.5, 0.16, 'square'); tone(165, 0.5, 0.16, 'square'); },
  rule: () => { tone(523, 0.12, 0.12, 'square'); tone(659, 0.12, 0.12, 'square', 0.12); tone(784, 0.2, 0.12, 'square', 0.24); },
  burn: () => burst(320, 0.45, 0.8, 'lowpass', 0.8, 0, 1400),
  pack: () => { burst(240, 0.09, 0.8); burst(1400, 0.04, 0.35, 'bandpass', 2, 0.05); },
  wrong: () => { tone(131, 0.45, 0.2, 'square'); tone(139, 0.45, 0.2, 'square'); },
  rustle: () => { for (let i = 0; i < 9; i++) burst(3500 + Math.random() * 3500, 0.05, 0.4, 'highpass', 0.7, i * 0.06 + Math.random() * 0.03); },
  watch: () => { burst(5000, 0.15, 0.5, 'highpass'); for (const h of [185, 196, 277]) tone(h, 0.9, 0.12, 'sawtooth'); },
  fork: () => { metal(1700 + Math.random() * 300, 0.16, 0.08); burst(3000, 0.03, 0.25, 'bandpass', 2); },
  eat: () => { for (let i = 0; i < 2; i++) burst(700 + Math.random() * 300, 0.06, 0.45, 'bandpass', 1.5, i * 0.09); },
  inhale: () => burst(700, 0.8, 0.35, 'bandpass', 1.5, 0, 2200),
  exhale: () => burst(1700, 0.6, 0.45, 'bandpass', 1.2, 0, 500),
  perfect: () => { burst(2200, 0.7, 0.5, 'bandpass', 1.2, 0, 500); tone(659, 0.12, 0.12, 'triangle'); tone(988, 0.3, 0.12, 'triangle', 0.09); },
  puffed: () => burst(400, 0.25, 0.5, 'bandpass', 1.2, 0, 180),
  cough: () => { for (let i = 0; i < 3; i++) burst(420 - i * 60, 0.13, 1, 'bandpass', 1.4, i * 0.24, 180); },
  study: () => { tone(440, 0.5, 0.1, 'triangle'); tone(660, 0.6, 0.1, 'triangle', 0.1); },
  carve: () => { tone(466, 0.15, 0.14, 'square'); tone(699, 0.25, 0.14, 'square', 0.15); },
  judge: () => { for (let i = 0; i < 5; i++) burst(1900, 0.03, 0.5, 'bandpass', 3, i * 0.16); tone(110, 1.2, 0.18, 'sawtooth'); },
  count: () => { tone(233, 0.7, 0.16, 'square'); burst(120, 0.3, 0.9); },
  chip: () => { burst(1900, 0.05, 0.9, 'bandpass', 1.5); burst(240, 0.13, 0.9); metal(900, 0.1, 0.05); },
  finish: () => { for (const [h, t] of [[392, 0], [523, 0.1], [784, 0.2]]) tone(h, 0.35, 0.12, 'triangle', t); },
  boom: () => { burst(70, 1.1, 1.6); burst(900, 0.6, 0.7, 'lowpass', 0.7, 0, 120); metal(52, 1.8, 0.28); },
  shove: () => burst(700, 0.13, 0.3, 'bandpass', 0.8, 0, 260),
  shoved: () => { burst(150, 0.14, 0.95); metal(330, 0.2, 0.08); },
  out: () => { tone(620, 1.1, 0.13, 'sawtooth', 0, 70); burst(1500, 1.1, 0.24, 'bandpass', 1.5, 0, 180); burst(80, 0.6, 0.85, 'lowpass', 0.7, 0.95); metal(66, 1.3, 0.2, 0.95); },
  splat: () => { burst(420, 0.2, 1.3, 'lowpass', 1.2, 0, 110); burst(1300, 0.12, 0.6, 'bandpass', 1.5, 0.02, 400); },
  slice: () => { burst(6500, 0.16, 0.7, 'highpass', 1, 0, 3000); metal(1500, 0.5, 0.1); burst(420, 0.25, 1.2, 'lowpass', 1.2, 0.05, 110); },
  collapse: () => { burst(110, 0.24, 1.3); burst(300, 0.12, 0.6, 'lowpass', 0.7, 0.13); metal(240, 0.25, 0.07, 0.05); },
  crush: () => { burst(90, 0.4, 1.9); metal(64, 1.2, 0.3); for (let i = 0; i < 6; i++) burst(900 + Math.random() * 900, 0.04, 0.8, 'bandpass', 2, i * 0.03); },
  grind: () => { for (let i = 0; i < 16; i++) { burst(500 + Math.random() * 1100, 0.07, 0.8, 'bandpass', 2, i * 0.06); burst(130, 0.07, 0.8, 'lowpass', 0.7, i * 0.06); } tone(74, 1.1, 0.22, 'sawtooth', 0, 48); },
  gag: () => { for (let i = 0; i < 5; i++) burst(520 - i * 60, 0.14, 0.9 - i * 0.12, 'bandpass', 2.4, i * 0.27, 190); },
  ablaze: () => { burst(500, 2.2, 1.1, 'lowpass', 0.7, 0, 1500); for (let i = 0; i < 12; i++) burst(2500 + Math.random() * 2000, 0.03, 0.4, 'bandpass', 2, Math.random() * 1.8); },
  ringing: () => { tone(3950, 2.4, 0.045); tone(4030, 2.1, 0.03); },
  lever: () => { burst(1300, 0.05, 0.6, 'bandpass', 2); metal(290, 0.3, 0.15, 0.03); burst(140, 0.13, 0.85, 'lowpass', 0.7, 0.06); },
  shutter: () => { burst(170, 1.7, 0.6, 'bandpass', 1.2); for (let i = 0; i < 12; i++) metal(130 + Math.random() * 60, 0.14, 0.05, i * 0.14); },
  slam: () => { burst(85, 0.6, 1.5); metal(58, 1.7, 0.3); },
  beep: () => tone(880, 0.12, 0.14, 'square'),
  go: () => { tone(233, 0.8, 0.2, 'sawtooth'); tone(311, 0.8, 0.14, 'sawtooth'); burst(110, 0.3, 0.6); },
  win: () => { for (const [h, t] of [[196, 0], [233, 0.24], [294, 0.48], [392, 0.72]]) { tone(h, 0.7, 0.13, 'sawtooth', t); tone(h / 2, 0.7, 0.13, 'triangle', t); } },
  lose: () => { for (const [h, t] of [[196, 0], [185, 0.34], [147, 0.68]]) { tone(h, 0.8, 0.14, 'sawtooth', t); tone(h / 2.01, 0.8, 0.14, 'triangle', t); } },
  button: () => { burst(1900, 0.03, 0.4, 'bandpass', 2); burst(260, 0.05, 0.45, 'lowpass', 0.7, 0.012); },
  static: () => burst(2500, 0.45, 0.4, 'highpass'),
};
const last = {};
export function sound(name, vol = 1, pan = 0) {
  if (!ctx || ctx.state !== 'running' || !SOUNDS[name] || vol < 0.02) return;
  if (ctx.currentTime - (last[name] ?? -1) < 0.03) return;
  last[name] = ctx.currentTime;
  bus = chain(vol, Math.max(-0.9, Math.min(0.9, pan)));
  SOUNDS[name]();
  bus = null;
}
