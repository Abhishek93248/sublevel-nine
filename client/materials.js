// Worn industrial surfaces, generated at start-up: colour, height (as a normal map), roughness and metalness.
import * as THREE from 'three';

const SIZE = 512, N = SIZE * SIZE;
const rng = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, k) => a + (b - a) * k;
const step = (a, b, v) => smooth(Math.max(0, Math.min(1, (v - a) / (b - a))));

// Tileable fractal noise, scaled to 0..1. px and py are the number of cells across.
function fbm(px, py, octaves, seed, gain = 0.5) {
  const out = new Float32Array(N), rand = rng(seed);
  let amp = 1, lo = Infinity, hi = -Infinity;
  for (let o = 0; o < octaves && px <= SIZE; o++, px *= 2, py *= 2, amp *= gain) {
    const grid = Float32Array.from({ length: px * py }, rand);
    for (let y = 0; y < SIZE; y++) {
      const fy = (y / SIZE) * py, y0 = Math.floor(fy), ty = smooth(fy - y0), r0 = (y0 % py) * px, r1 = ((y0 + 1) % py) * px;
      for (let x = 0; x < SIZE; x++) {
        const fx = (x / SIZE) * px, x0 = Math.floor(fx), tx = smooth(fx - x0), a = x0 % px, b = (x0 + 1) % px;
        out[y * SIZE + x] += amp * lerp(lerp(grid[r0 + a], grid[r0 + b], tx), lerp(grid[r1 + a], grid[r1 + b], tx), ty);
      }
    }
  }
  for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < N; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}

const field = {};
const noise = (name) => field[name] ??= {
  broad: () => fbm(3, 3, 6, 11), cloud: () => fbm(5, 5, 6, 47), grain: () => fbm(64, 64, 3, 23, 0.7), pits: () => fbm(40, 40, 3, 91),
  streak: () => fbm(26, 2, 4, 7), scratch: () => fbm(3, 90, 2, 63), crack: () => fbm(4, 4, 6, 133, 0.55),
}[name]();

function texture(data, srgb) {
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// fn(i, x, y, out) fills out = [red, green, blue (0..255), height, roughness, metalness]
function surface(fn, { bump = 2, metres = 3, ...extra } = {}) {
  const color = new Uint8Array(N * 4), orm = new Uint8Array(N * 4), normal = new Uint8Array(N * 4), h = new Float32Array(N), o = [0, 0, 0, 0, 0, 0];
  for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) {
    fn(i, x, y, o);
    color.set([Math.max(0, Math.min(255, o[0])), Math.max(0, Math.min(255, o[1])), Math.max(0, Math.min(255, o[2])), 255], i * 4);
    h[i] = o[3];
    orm.set([255, Math.max(0, Math.min(255, o[4] * 255)), Math.max(0, Math.min(255, o[5] * 255)), 255], i * 4);
  }
  for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) {
    const l = h[y * SIZE + ((x + SIZE - 1) & 511)], r = h[y * SIZE + ((x + 1) & 511)], u = h[((y + SIZE - 1) & 511) * SIZE + x], d = h[((y + 1) & 511) * SIZE + x];
    const nx = (l - r) * bump * 6, ny = (u - d) * bump * 6, k = 127.5 / Math.hypot(nx, ny, 1);
    normal.set([127.5 + nx * k, 127.5 + ny * k, 127.5 + k, 255], i * 4);
  }
  const ormMap = texture(orm);
  const m = new THREE.MeshStandardMaterial({ map: texture(color, true), normalMap: texture(normal), roughnessMap: ormMap, metalnessMap: ormMap, roughness: 1, metalness: 1, ...extra });
  m.userData.metres = metres;
  return m;
}

const concrete = (tone, damp) => surface((i, x, y, o) => {
  const b = noise('broad')[i], c = noise('cloud')[i], g = noise('grain')[i], p = noise('pits')[i], s = noise('streak')[i], k = Math.abs(noise('crack')[i] - 0.5);
  const crack = (1 - step(0.001, 0.008, k)) * step(0.5, 0.62, c), pit = step(0.74, 0.82, p);
  const stain = step(0.52, 0.85, s) * 0.42 + step(0.5, 0.9, b) * damp;
  const v = tone * (0.72 + c * 0.38 + (g - 0.5) * 0.2) * (1 - stain) * (1 - crack * 0.7) * (1 - pit * 0.4);
  const rust = step(0.76, 0.95, s) * 0.3;
  o[0] = v * (1.03 + rust * 0.5); o[1] = v * (1 - rust * 0.12); o[2] = v * (0.9 - rust * 0.4);
  o[3] = c * 0.5 + g * 0.16 - pit * 0.5 - crack * 0.9;
  o[4] = 0.93 - stain * 0.5 - g * 0.06;
  o[5] = 0;
}, { bump: 1.5, metres: 3.4 });

// Paint over steel, chipped down to rust.
const painted = (r, g, b, wear, metres = 1.8) => surface((i, x, y, o) => {
  const c = noise('cloud')[i], d = noise('broad')[i], n = noise('grain')[i], s = noise('streak')[i], q = noise('scratch')[i];
  const chip = step(0.62 - wear, 0.68 - wear, c * 0.72 + n * 0.28), edge = chip * (1 - step(0.7 - wear, 0.86 - wear, c * 0.72 + n * 0.28));
  const dirt = 0.55 + d * 0.5 - step(0.55, 0.9, s) * 0.35, line = step(0.83, 0.9, q) * (1 - chip) * 0.35;
  const rr = 74 + n * 62, rg = 40 + n * 28, rb = 23 + n * 14;
  o[0] = lerp(r * dirt * (0.9 + n * 0.2), rr * (0.5 + d * 0.6), chip) + line * 60;
  o[1] = lerp(g * dirt * (0.9 + n * 0.2), rg * (0.5 + d * 0.6), chip) + line * 55;
  o[2] = lerp(b * dirt * (0.9 + n * 0.2), rb * (0.5 + d * 0.6), chip) + line * 50;
  o[3] = (1 - chip) * 0.35 + edge * 0.12 + n * (0.08 + chip * 0.28);
  o[4] = lerp(0.46 + d * 0.25, 0.88, chip) - line;
  o[5] = lerp(0.25, 0.4, chip) + line;
}, { bump: 1.6, metres });

const steel = surface((i, x, y, o) => {
  const c = noise('cloud')[i], n = noise('grain')[i], q = noise('scratch')[i], d = noise('broad')[i];
  const rust = step(0.6, 0.85, c) * 0.8, sc = step(0.62, 0.95, q), v = 74 + n * 26 + sc * 42 - d * 26;
  o[0] = lerp(v, 92 + n * 40, rust); o[1] = lerp(v * 0.98, 52 + n * 20, rust); o[2] = lerp(v * 0.94, 30, rust);
  o[3] = n * 0.12 + sc * 0.1 + rust * n * 0.4;
  o[4] = lerp(0.36 + n * 0.22 - sc * 0.08, 0.85, rust);
  o[5] = lerp(0.9, 0.35, rust);
}, { bump: 1.3, metres: 1.4 });

// Raised-lozenge tread plate.
const tread = surface((i, x, y, o) => {
  const cell = 64, cx = Math.floor(x / cell), cy = Math.floor(y / cell), lx = (x % cell) - 32, ly = (y % cell) - 32, a = (cx + cy) % 2 ? 0.785 : -0.785;
  const u = lx * Math.cos(a) + ly * Math.sin(a), v = -lx * Math.sin(a) + ly * Math.cos(a), loz = 1 - step(0.75, 1.05, Math.hypot(u / 27, v / 7.5));
  const c = noise('cloud')[i], n = noise('grain')[i], d = noise('broad')[i], rust = step(0.56, 0.8, c) * (1 - loz * 0.75), grime = step(0.35, 0.8, d) * (1 - loz) * 0.5;
  const val = (60 + n * 22 + loz * 48) * (1 - grime);
  o[0] = lerp(val, 84 + n * 36, rust * 0.8); o[1] = lerp(val * 0.98, 50 + n * 18, rust * 0.8); o[2] = lerp(val * 0.93, 30, rust * 0.8);
  o[3] = loz * 0.85 + n * 0.1;
  o[4] = lerp(0.62 - loz * 0.26 + n * 0.1, 0.9, rust);
  o[5] = lerp(0.8, 0.3, rust);
}, { bump: 1.1, metres: 1.15 });

const cloth = surface((i, x, y, o) => {
  const weave = (Math.sin(x * 1.57) * Math.sin(y * 1.57)) * 0.5 + 0.5, c = noise('cloud')[i], n = noise('grain')[i], v = 205 * (0.62 + c * 0.4 + n * 0.1);
  o[0] = o[1] = o[2] = v;
  o[3] = weave * 0.25 + c * 1.1;
  o[4] = 0.95; o[5] = 0;
}, { bump: 1, metres: 0.7 });

const plain = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const M = {
  wall: concrete(128, 0.45), floor: concrete(98, 0.6), dark: concrete(62, 0.5),
  green: painted(74, 92, 76, 0.02), ochre: painted(168, 118, 40, 0.05), red: painted(134, 38, 26, 0.04), grey: painted(92, 96, 94, 0.0), rust: painted(80, 52, 38, 0.22),
  steel, tread, cloth,
  rubber: plain('#16181a', 0.82), black: plain('#090b0b', 0.6), leather: plain('#4a3524', 0.78), glass: plain('#0c1311', 0.12, 0.1), enamel: plain('#c9c3a8', 0.45),
};
const tints = new Map();
export function tinted(material, color) { // same texture, different dye
  const key = material.uuid + color;
  if (!tints.has(key)) { const m = material.clone(); m.color.set(color); m.userData.metres = material.userData.metres; tints.set(key, m); }
  return tints.get(key);
}

// Stencilled signs and warning stripes, worn away in places.
export function decal(text, { w = 512, h = 256, color = '#d9d2b4', back = null, size = 150, font = 'stencil', stripes = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); }
  if (stripes) { g.fillStyle = '#15130e'; for (let x = -h; x < w + h; x += 92) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 46, h); g.lineTo(x + 46 + h, 0); g.lineTo(x + h, 0); g.fill(); } }
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${size}px ${font === 'mono' ? '"B612 Mono", monospace' : '"Saira Stencil One", Impact, sans-serif'}`;
  text.split('\n').forEach((line, i, all) => g.fillText(line, w / 2, h / 2 + (i - (all.length - 1) / 2) * size * 1.05, w * 0.94));
  const img = g.getImageData(0, 0, w, h), wear = noise('grain'), broad = noise('cloud');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y & 511) * 512 + (x & 511), worn = step(0.58, 0.74, broad[k] * 0.6 + wear[k] * 0.4), i = (y * w + x) * 4;
    img.data[i + 3] *= 1 - worn * 0.92;
    const d = 0.65 + wear[k] * 0.45;
    img.data[i] *= d; img.data[i + 1] *= d; img.data[i + 2] *= d;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
}
