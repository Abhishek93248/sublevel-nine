// Ricochet: a bare concrete box with three hatches, four posts and more and more blades.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { HATCHES, POSTS } from '/shared/games/ricochet.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, group, joint, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, glow } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const ricochet = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  for (let i = 0; i < 16; i++) put(still, block(0.025, 0.012, 3 + (i % 4) * 2, 0.004), M.black, Math.sin(i * 7.1) * 6, 0.002, Math.cos(i * 3.7) * 6, 0, i * 1.3); // old cuts in the floor
  for (const s of [-1, 1]) { put(still, block(0.1, 0.7, Z * 2, 0.02), M.steel, s * (X - 0.06), 0.36, 0); put(still, block(X * 2, 0.7, 0.1, 0.02), M.steel, 0, 0.36, s * (Z - 0.06)); }
  for (const [x, z, hx, hz] of POSTS) { put(still, block(hx * 2, 3.4, hz * 2, 0.05), M.wall, x, 1.7, z); put(still, block(hx * 2 + 0.08, 0.8, hz * 2 + 0.08, 0.02), M.steel, x, 0.4, z); put(still, block(hx * 2 + 0.1, 0.2, hz * 2 + 0.1, 0.02), M.ochre, x, 3.3, z); }
  const hatches = HATCHES.map(([s, z]) => {
    put(still, block(0.16, 1.5, 2.1, 0.03), M.ochre, s * (X - 0.06), 0.75, z);
    put(still, block(0.06, 1.1, 1.6, 0.01), M.black, s * (X - 0.16), 0.62, z);
    const door = joint(root, s * (X - 0.22), 0.62, z), eye = put(root, new THREE.SphereGeometry(0.12, 14, 10), glow(), s * (X - 0.2), 1.75, z);
    put(door, block(0.08, 1.16, 1.66, 0.02), M.red); for (const y of [-1, 1]) for (const k of [-1, 1]) bolt(door, -s * 0.05, y * 0.45, k * 0.7, 0, PI / 2, 0.05);
    bake(door);
    eye.castShadow = false;
    return { s, z, door, eye };
  });
  bake(still);
  const saws = Array.from({ length: 9 }, () => {
    const g = joint(root), blade = joint(g, 0, 0.32, 0);
    put(blade, tube(0.5, 0.5, 0.045, 32), M.steel);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; put(blade, new THREE.ConeGeometry(0.085, 0.2, 4), M.steel, Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55, 0, -a, -PI / 2 - 0.5); }
    put(blade, tube(0.15, 0.15, 0.12, 14), M.red);
    bake(blade);
    const base = group(g); put(base, tube(0.2, 0.28, 0.2, 14), M.black, 0, 0.12, 0); bake(base);
    g.visible = false;
    return { g, blade, x: 0, z: 0, on: false };
  });
  let last = null, age = 0;
  return {
    group: root, lamp: '#d6e6ff', deep: '#ff3a1c',
    enter() { for (const b of saws) { b.on = b.g.visible = false; } },
    event(e) { if (e.e === 'clang') burst(puff, e.x, 0.35, e.z, 9, 5, ['#ffd27a', '#ff8a2a'], 0.35); if (e.e === 'out') burst(puff, 0, -9, 0, 1, 1, ['#000000']); },
    update(s, t, dt, info) {
      if (s !== last) { last = s; age = 0; } else age += dt;
      saws.forEach((b, i) => {
        const v = s?.saws[i];
        b.g.visible = !!v;
        if (!v) { b.on = false; return; }
        const tx = v[0] + v[2] * age, tz = v[1] + v[3] * age;
        if (!b.on || Math.hypot(tx - b.x, tz - b.z) > 2) { b.on = true; b.x = tx; b.z = tz; }
        b.x = damp(b.x + v[2] * dt, tx, 12, dt); b.z = damp(b.z + v[3] * dt, tz, 12, dt);
        b.g.position.set(b.x, 0, b.z);
        b.blade.rotation.y -= dt * 26;
        if (Math.random() < 0.12) puff(b.x, 0.06, b.z, -v[2] * 0.3, 1.2, -v[3] * 0.3, 0.3, '#ffb45a', 0.7);
      });
      hatches.forEach((h, i) => { const on = s?.hatch === i; h.door.position.y = damp(h.door.position.y, on && s.t < 0.5 ? 1.75 : 0.62, 9, dt); h.eye.material.color.set(on && Math.sin(t * 22) > 0 ? '#ff4a26' : '#2a0b06').multiplyScalar(on ? 2 : 1); });
      const h = hatches[s?.hatch], live = saws.filter((b) => b.on).sort((a, b) => (info.eye ? Math.hypot(a.x - info.eye.x, a.z - info.eye.z) - Math.hypot(b.x - info.eye.x, b.z - info.eye.z) : 0));
      pool.forEach((p, i) => { const b = live[i - 1]; p.intensity = 0; if (!i) { p.color.set('#ff4a26'); if (h) { p.intensity = 14; p.position.set(h.s * (X - 1), 1.5, h.z); } } else if (b) { p.color.set('#ffb45a'); p.intensity = 3; p.position.set(b.x, 0.7, b.z); } });
      const n = s?.saws.length || 0;
      return { board: s && [h ? 'Hatch opening' : 'Blades loose', String(n), n / 9, !!h], ring: !!h, power: h ? 0.6 : 1 };
    },
  };
});
