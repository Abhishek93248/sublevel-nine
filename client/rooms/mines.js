// Live ground: a folded corridor, mines that only show when pinged, and the grinder that follows.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { DIVIDE, LENGTH, along, spot } from '/shared/games/mines.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, group, hoop, joint, put, sign, tube, warning } from '../parts.js';
import { inHall } from './hall.js';
import { burst, glow, haze, many } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const mines = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  for (let i = 0; i < 130; i++) { const a = Math.sin(i * 91.7) * 0.5 + 0.5, b = Math.sin(i * 47.3) * 0.5 + 0.5, r = 0.05 + (i % 5) * 0.03; put(still, new THREE.DodecahedronGeometry(r, 0), i % 3 ? M.dark : M.rust, (a - 0.5) * X * 1.95, r * 0.2, (b - 0.5) * Z * 1.95, a * 6, b * 6); }
  for (const [x, z, , hz] of DIVIDE) {
    put(still, block(0.2, 2.5, hz * 2, 0.03), M.rust, x, 1.25, z);
    for (let k = -hz + 0.6; k < hz; k += 1.5) { put(still, block(0.32, 2.6, 0.14, 0.02), M.steel, x, 1.3, z + k); bolt(still, x + 0.17, 2.2, z + k, 0, PI / 2, 0.05); bolt(still, x - 0.17, 2.2, z + k, 0, PI / 2, 0.05); }
    put(still, block(0.3, 0.12, hz * 2, 0.02), M.ochre, x, 2.55, z);
  }
  sign(root, warning(), 4.6, 0.4, -5.1, 0.012, -6.7, 0, -PI / 2);
  const gate = group(still, 5.1, 0, 7.9);
  for (const s of [-1, 1]) put(gate, block(0.24, 3, 0.24, 0.03), M.ochre, s * 2.2, 1.5, 0);
  put(gate, block(4.7, 0.3, 0.3, 0.03), M.ochre, 0, 3, 0);
  bake(still);
  const goal = put(root, block(4.3, 0.14, 0.06, 0.01), glow('#59ff7c'), 5.1, 2.78, 7.9);
  goal.castShadow = false;
  // two toothed drums rolling along on a frame
  const mill = joint(root), drums = [0.55, 1.6].map((y, i) => { const d = joint(mill, 0, y, i ? -0.25 : 0); put(d, tube(0.3, 0.3, 4.5, 18), M.steel, 0, 0, 0, 0, 0, PI / 2); for (let k = 0; k < 44; k++) { const a = k * 2.4; put(d, new THREE.ConeGeometry(0.09, 0.36, 5), M.rust, -2.15 + k * 0.1, Math.cos(a) * 0.42, Math.sin(a) * 0.42, a); } bake(d); return d; });
  const frame = group(mill);
  for (const s of [-1, 1]) put(frame, block(0.12, 2.3, 1, 0.03), M.ochre, s * 2.36, 1.15, -0.2);
  put(frame, block(4.8, 0.3, 0.9, 0.03), M.ochre, 0, 2.35, -0.2);
  bake(frame);
  const disc = many(root, tube(0.3, 0.34, 0.09, 20), M.black, 30), eye = many(root, new THREE.SphereGeometry(0.09, 12, 8), glow(), 30, { shadow: false, tinted: true }), halo = many(root, new THREE.CylinderGeometry(0.5, 0.5, 0.9, 24, 1, true), haze('#ff3b26', 0.22), 30, { shadow: false });
  const rings = Array.from({ length: 4 }, () => { const m = put(root, hoop(1, 0.02, 48), haze('#59ffb0', 0.9), 0, 0.06, 0, PI / 2); m.castShadow = m.visible = false; return { m, k: 0 }; });
  let n = 0, at = -6;
  return {
    group: root, lamp: '#e8d8a0', deep: '#ff4a1c',
    enter() { at = -6; for (const r of rings) r.k = 0; },
    event(e) {
      if (e.e === 'ping') { const r = rings[n++ % 4]; r.k = 1; r.m.position.set(e.x, 0.06, e.z); }
      if (e.e === 'boom' && e.x !== undefined) burst(puff, e.x, 0.2, e.z, 90, 8, ['#ff7a1c', '#ffe0a0', '#6a5a4a'], 0.8);
    },
    update(s, t, dt, info) {
      if (s) at = Math.abs(at - s.grinder) > 3 ? s.grinder : damp(at, s.grinder, 8, dt);
      const g = Math.max(-1.6, Math.min(LENGTH, at)), [x, z] = spot(g, 0), [ax, az] = spot(g + 0.05, 0);
      mill.position.set(x, 0, z);
      mill.rotation.y = damp(mill.rotation.y, Math.atan2(ax - x, az - z), 6, dt);
      drums[0].rotation.x += dt * 9; drums[1].rotation.x -= dt * 11;
      if (s && Math.random() < 0.6) puff(x + (Math.random() - 0.5) * 4, 0.3, z, (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.4, '#ffb45a', 0.6);
      for (const m of [disc, eye, halo]) m.begin();
      for (const [, mx, mz] of s?.lit || []) { disc.add(mx, 0.03, mz); eye.add(mx, 0.12, mz, { color: '#ff3b26', k: 1.2 + Math.sin(t * 16) }); halo.add(mx, 0.45, mz); }
      for (const m of [disc, eye, halo]) m.end();
      for (const r of rings) { r.k = Math.max(0, r.k - dt * 1.5); r.m.visible = r.k > 0; r.m.scale.setScalar(0.3 + (1 - r.k) * 3.4); r.m.material.opacity = r.k; }
      const mine = info.eye ? along(info.eye.x, info.eye.z) : 0, close = !!s && info.phase === 'play' && mine - s.grinder < 4;
      pool.forEach((p, i) => { p.intensity = i === 0 ? 9 : i === 1 ? 6 : 0; p.color.set(i ? '#59ff7c' : '#ff5a2a'); if (i) p.position.set(5.1, 2.3, 7.4); else p.position.set(ax, 1.2, az); });
      return { shake: close ? 0.35 : 0, board: s && ['Distance left', `${Math.max(0, Math.round(LENGTH - Math.max(0, mine)))} M`, Math.max(0, Math.min(1, mine / LENGTH)), close], ring: close, power: 0.85 };
    },
  };
});
