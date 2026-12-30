// Fuse run: crates to dodge around, and one coloured socket in each corner.
import * as THREE from 'three';
import { LAMPS } from '/shared/looks.js';
import { CHAMBER } from '/shared/worlds.js';
import { CRATES, GOAL, SOCKETS } from '/shared/games/fuserun.js';
import { M } from '../materials.js';
import { bake, block, bolt, group, hoop, joint, pipe, put, tube } from '../parts.js';
import { inHall } from './hall.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const fuserun = inHall(({ pool, puff }) => {
  const root = new THREE.Group();
  put(root, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  put(root, block(3, 0.03, Z * 2, 0.008), M.tread, 0, 0.005, 0);
  CRATES.forEach(([x, z, hx, hz], i) => {
    const h = i ? 1.15 : 0.95, g = group(root, x, h / 2, z);
    put(g, block(hx * 2, h, hz * 2, 0.03), i ? M.ochre : M.green);
    for (const y of [-1, 1]) for (const s of [-1, 1]) { put(g, block(hx * 2 + 0.04, 0.09, 0.05, 0.01), M.steel, 0, y * (h / 2 - 0.08), s * hz); put(g, block(0.05, 0.09, hz * 2 + 0.04, 0.01), M.steel, s * hx, y * (h / 2 - 0.08), 0); }
  });
  const sockets = SOCKETS.map(([x, z]) => {
    const g = group(root, x + Math.sign(x) * 0.95, 0, z + Math.sign(z) * 0.2, x > 0 ? -PI / 2 : PI / 2);
    put(g, block(1.3, 1.9, 0.5, 0.04), M.grey, 0, 0.95, 0);
    put(g, block(1.05, 0.5, 0.06, 0.02), M.black, 0, 1.45, 0.25);
    put(g, tube(0.17, 0.17, 0.12, 20), M.steel, 0, 0.85, 0.28, PI / 2);
    for (const a of [-1, 1]) for (const b of [0.15, 1.8]) bolt(g, a * 0.56, b, 0.26, PI / 2);
    pipe(g, [[0.4, 1.9, 0], [0.4, 6, 0]], 0.05, M.steel, 1.5);
    const glow = new THREE.MeshBasicMaterial({ color: '#222222' }), ring = put(root, hoop(1.45, 0.035, 48), glow, x, 0.03, z, PI / 2);
    const eye = put(g, hoop(0.2, 0.03, 24), glow, 0, 0.85, 0.32);
    const bulbs = Array.from({ length: GOAL }, (_, i) => put(g, new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: '#111111' }), -0.4 + i * 0.2, 1.45, 0.31));
    for (const m of [ring, eye, ...bulbs]) { m.userData.live = true; m.castShadow = false; }
    return { x, z, glow, bulbs };
  });
  bake(root);
  const amber = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc65a').multiplyScalar(1.6) });
  const fuses = Array.from({ length: 9 }, () => { // glass fuse with steel caps
    const f = joint(root);
    const core = put(f, tube(0.07, 0.07, 0.3, 14), amber);
    core.userData.live = true;
    for (const s of [-1, 1]) put(f, tube(0.095, 0.095, 0.12, 16), M.steel, 0, s * 0.2, 0);
    bake(f);
    f.visible = false;
    return f;
  });
  const c = new THREE.Color();
  return {
    group: root, lamp: '#ffd7a0', deep: '#ff4a1c',
    update(s, t, dt, info) {
      const players = info.players || [];
      sockets.forEach((k, i) => {
        const p = players.find((q) => q.slot === i), n = s?.score?.[p?.id] || 0;
        c.set(p ? LAMPS[p.look[0]][1] : '#1a1a1a');
        k.glow.color.copy(c);
        k.bulbs.forEach((b, j) => { if (j < n) b.material.color.copy(c); else b.material.color.set('#141414'); });
      });
      let f = 0;
      const lit = [];
      for (const [id, x, z] of s?.items || []) { const m = fuses[f++]; if (!m) break; m.visible = true; m.scale.setScalar(1); m.position.set(x, 0.5 + Math.sin(t * 2.4 + id) * 0.07, z); m.rotation.set(0.5, t * 1.7 + id, 0); lit.push(m); }
      for (const id of s?.carry || []) { // held out in front of whoever has it
        const a = info.people?.get(id), m = fuses[f];
        if (!a || !m) continue;
        f++;
        m.visible = true;
        const self = id === info.me, d = self ? 0.8 : 0.42;
        m.position.set(a.x - Math.sin(a.yaw) * d, a.y + (self ? 1.22 : 1.15), a.z - Math.cos(a.yaw) * d);
        m.rotation.set(0, a.yaw, PI / 2);
        m.scale.setScalar(self ? 0.5 : 1);
        if (Math.random() < 0.15) puff(m.position.x, m.position.y, m.position.z, 0, 0.6, 0, 0.3, '#ffc65a', 0.35);
      }
      for (; f < fuses.length; f++) fuses[f].visible = false;
      pool.forEach((p, i) => { const m = lit[i]; p.intensity = m ? 2.2 : 0; if (m) { p.color.set('#ffb84a'); p.position.set(m.position.x, 0.7, m.position.z); } });
      return { board: s && ['Fuse run', String(Math.ceil(s.t)), s.t / s.len, s.t < 10], ring: !!s && info.phase === 'play' && s.t < 5 };
    },
  };
});
