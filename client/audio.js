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

const SOUNDS = {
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
  boom: () => { burst(70, 1.1, 1.6); burst(900, 0.6, 0.7, 'lowpass', 0.7, 0, 120); metal(52, 1.8, 0.28); },
  shove: () => burst(700, 0.13, 0.3, 'bandpass', 0.8, 0, 260),
  shoved: () => { burst(150, 0.14, 0.95); metal(330, 0.2, 0.08); },
  out: () => { tone(620, 1.1, 0.13, 'sawtooth', 0, 70); burst(1500, 1.1, 0.24, 'bandpass', 1.5, 0, 180); burst(80, 0.6, 0.85, 'lowpass', 0.7, 0.95); metal(66, 1.3, 0.2, 0.95); },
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
