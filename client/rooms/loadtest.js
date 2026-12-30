// Load Test: 48 hydraulic plates over the shaft.
import * as THREE from 'three';
import { FLOOR, tilePos } from '/shared/worlds.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, put, tube } from '../parts.js';
import { DEEP, inHall } from './hall.js';

const { PI } = Math, S = FLOOR.size;
const GREEN = new THREE.Color('#37ff5a');

export const chamber = inHall(({ pool }) => {
  const root = new THREE.Group();

  // ---- the plates ----
  const cell = new THREE.Group(), w = S - 0.05;
  for (const s of [-1, 1]) { put(cell, block(w, 0.24, 0.17, 0.02), M.rust, 0, -0.12, s * (w / 2 - 0.085)); put(cell, block(0.17, 0.24, w - 0.3, 0.02), M.rust, s * (w / 2 - 0.085), -0.12, 0); }
  put(cell, block(w - 0.3, 0.14, w - 0.3, 0.02), M.tread, 0, -0.095, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { bolt(cell, a * (w / 2 - 0.085), 0.006, b * (w / 2 - 0.085), 0, 0, 0.045); put(cell, block(0.1, 0.5, 0.1), M.steel, a * 0.5, -0.45, b * 0.5, b * 0.5, 0, -a * 0.5); }
  put(cell, tube(0.2, 0.2, 0.5, 18), M.steel, 0, -0.6, 0);
  put(cell, tube(0.13, 0.13, DEEP - 3, 14), M.steel, 0, -DEEP / 2 + 1, 0).castShadow = false; // too deep for its shadow to be seen
  for (let y = -2; y > -DEEP + 4; y -= 2.4) put(cell, tube(0.19, 0.19, 0.12, 14), M.rust, 0, y, 0).castShadow = false;
  bake(cell);
  const layers = cell.children.map((m) => { const i = new THREE.InstancedMesh(m.geometry, m.material, 48); i.castShadow = m.castShadow; i.receiveShadow = true; i.frustumCulled = false; root.add(i); return i; });
  // neon tubes set into each plate: a circle and a cross, dark until powered
  const neon = () => new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const circle = new THREE.InstancedMesh(new THREE.TorusGeometry(0.5, 0.02, 8, 40).rotateX(PI / 2), neon(), 48);
  const bar = new THREE.CapsuleGeometry(0.02, 1.1, 4, 8).rotateX(PI / 2), cross = new THREE.InstancedMesh(new THREE.BufferGeometry().copy(joinTwo(bar)), neon(), 48);
  const gc = document.createElement('canvas');
  gc.width = gc.height = 128;
  const g2 = gc.getContext('2d'), grad = g2.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,.55)'); grad.addColorStop(0.55, 'rgba(255,255,255,.34)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g2.fillStyle = grad; g2.fillRect(0, 0, 128, 128);
  const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), 48);
  for (const m of [circle, cross, halo]) { m.frustumCulled = false; root.add(m); }
  const plates = Array.from({ length: 48 }, (_, i) => { const [x, z] = tilePos(i); return { x, z, y: 0, v: 0, tx: 0, tz: 0, wait: 0, glow: 0, seed: (i * 0.618) % 1, down: false }; });

  const o = new THREE.Object3D(), c = new THREE.Color(), e = new THREE.Euler(), off = new THREE.Color('#18201a');
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  let stage = '', settled = false;
  const matrix = (p) => { o.position.set(p.x, p.y, p.z); o.quaternion.setFromEuler(e.set(p.tx, 0, p.tz)); o.updateMatrix(); return o.matrix; };

  return {
    group: root, plates,
    // s is the game state from the server (null outside a round)
    update(s, t, dt, info) {
      if (s && s.stage !== stage) {
        if (s.stage === 'drop') { const keep = new Set(s.up); plates.forEach((p, i) => { if (!keep.has(i)) { p.down = true; p.wait = p.seed * 0.1; p.v = 0; p.ax = (p.seed - 0.5) * 1.3; p.az = (((p.seed * 7) % 1) - 0.5) * 1.3; } }); }
        if (s.stage === 'reset' || s.stage === 'rest') plates.forEach((p) => { if (p.down) { p.down = false; p.rise = 0; } });
        stage = s.stage;
      }
      // power-on ripple across the plates while you are brought in
      const wave = info.phase === 'intro' && info.wave !== undefined ? info.wave * 9 - 10 : null;
      const lit = [];
      let busyPlates = false;
      plates.forEach((p, i) => {
        if (p.down) {
          p.wait -= dt;
          if (p.wait <= 0) { p.v += 27 * dt; p.y = Math.max(-DEEP + 6, p.y - p.v * dt); p.tx = damp(p.tx, p.ax, 5, dt); p.tz = damp(p.tz, p.az, 5, dt); }
        } else if (p.y < 0) {
          p.rise += dt / (0.62 + p.seed * 0.25);
          p.y = p.rise >= 1 ? 0 : Math.min(-0.02, p.y * (1 - Math.min(1, p.rise * p.rise * 0.3 + dt * 2)));
          p.tx = damp(p.tx, 0, 14, dt); p.tz = damp(p.tz, 0, 14, dt);
          if (p.y === 0) p.tx = p.tz = 0;
        }
        const ripple = wave !== null && Math.abs(p.z - wave) < 1.1;
        const sign = s?.stage === 'show' ? Number(s.signs[i]) : ripple ? 1 : 0;
        const age = s?.stage === 'show' ? s.len - s.t - p.seed * 0.12 : 0;
        const want = ripple ? 0.8 : sign && age > 0 ? (age < 0.22 && Math.sin(age * 160 + p.seed * 9) > 0.1 ? 0.15 : 1) : 0; // tubes stutter as they strike
        p.glow = want > p.glow ? want : Math.max(0, p.glow - dt * 5);
        if (sign) p.sign = sign;
        if (p.down || p.y < 0 || p.glow > 0) busyPlates = true; else if (settled) return; // nothing about this plate has changed
        const m = matrix(p);
        for (const l of layers) l.setMatrixAt(i, m);
        // only the lit symbol shows, so the unlit one can't be mistaken for part of it
        const busy = p.glow > 0.02;
        circle.setMatrixAt(i, busy && p.sign === 2 ? hidden : m); cross.setMatrixAt(i, busy && p.sign === 1 ? hidden : m);
        o.position.y += 0.03; o.updateMatrix(); halo.setMatrixAt(i, o.matrix);
        const g = p.glow;
        circle.setColorAt(i, c.copy(off).lerp(GREEN, p.sign === 1 ? g : 0).multiplyScalar(1 + (p.sign === 1 ? g * 1.7 : 0)));
        cross.setColorAt(i, c.copy(off).lerp(GREEN, p.sign === 2 ? g : 0).multiplyScalar(1 + (p.sign === 2 ? g * 1.7 : 0)));
        halo.setColorAt(i, c.copy(GREEN).multiplyScalar(g * 0.34));
        if (g > 0.05) lit.push(p);
      });
      if (busyPlates || !settled) {
        for (const m of [...layers, circle, cross, halo]) m.instanceMatrix.needsUpdate = true;
        for (const m of [circle, cross, halo]) m.instanceColor.needsUpdate = true;
      }
      settled = !busyPlates;
      const { x: ex = 0, z: ez = 0 } = info.eye || {};
      lit.sort((a, b) => Math.hypot(a.x - ex, a.z - ez) - Math.hypot(b.x - ex, b.z - ez));
      pool.forEach((l, i) => { const p = lit[i]; l.intensity = p ? p.glow * 3.4 : 0; if (p) { l.position.x = p.x; l.position.z = p.z; } });

      const left = s ? Math.ceil(s.t * 10) / 10 : 0, late = s?.stage === 'dark' && s.t < 1;
      const board = s && { rest: [`Test ${s.cycle + 1}`, 'READY', 1], show: [`Test ${s.cycle}`, 'MEMORISE', s.t / s.len], dark: [`Test ${s.cycle}`, left.toFixed(1), s.t / s.len, late], drop: [`Test ${s.cycle}`, 'RELEASED', 1, true], reset: [`Test ${s.cycle}`, 'RESETTING', 1] }[s.stage];
      // the room browns out while the signs are lit, and nearly fails once they go dark
      return { board, ring: s?.stage === 'drop' || late, power: { show: 0.42, dark: 0.2, drop: 0.62 }[s?.stage] ?? 1 };
    },
  };
});

function joinTwo(bar) { // two crossed tubes as one geometry
  const a = bar.clone().rotateY(PI / 4).toNonIndexed(), b = bar.clone().rotateY(-PI / 4).toNonIndexed(), g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) { const s = a.attributes[k].itemSize, v = new Float32Array(a.attributes[k].array.length * 2); v.set(a.attributes[k].array); v.set(b.attributes[k].array, v.length / 2); g.setAttribute(k, new THREE.BufferAttribute(v, s)); }
  return g;
}
