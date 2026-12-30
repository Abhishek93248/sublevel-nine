// Searchlight: the hall goes dark and beams from the ceiling roam between low walls.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { COVER } from '/shared/games/searchlight.js';
import { M } from '../materials.js';
import { bake, block, damp, put } from '../parts.js';
import { inHall } from './hall.js';

const { x: X, z: Z, height: H } = CHAMBER, PALE = new THREE.Color('#dff0ff'), HUNT = new THREE.Color('#ff5a3a');

export const searchlight = inHall(({ pool, puff }) => {
  const root = new THREE.Group();
  put(root, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  for (const [x, z, hx, hz] of COVER) { put(root, block(hx * 2, 1.05, hz * 2, 0.04), M.wall, x, 0.52, z); put(root, block(hx * 2 + 0.08, 0.1, hz * 2 + 0.08, 0.02), M.ochre, x, 1.06, z); }
  bake(root);
  const glow = (geometry, opacity) => { const m = put(root, geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.castShadow = m.receiveShadow = m.visible = false; return m; };
  const beams = Array.from({ length: 6 }, () => ({ disc: glow(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), 0.42), cone: glow(new THREE.CylinderGeometry(0.08, 1, H - 0.4, 28, 1, true).translate(0, (H - 0.4) / 2, 0), 0.06), x: 0, z: 0, on: false }));
  return {
    group: root, lamp: '#9fb8d8', deep: '#1c4cff',
    enter() { for (const b of beams) b.on = false; },
    update(s, t, dt, info) {
      beams.forEach((b, i) => {
        const v = s?.beams[i];
        b.disc.visible = b.cone.visible = !!v;
        if (!v) { b.on = false; return; }
        if (!b.on) { b.on = true; b.x = v[0]; b.z = v[1]; }
        b.x = damp(b.x, v[0], 14, dt); b.z = damp(b.z, v[1], 14, dt);
        b.disc.position.set(b.x, 0.03 + i * 0.002, b.z); b.disc.scale.set(v[2], 1, v[2]);
        b.cone.position.set(b.x, 0, b.z); b.cone.scale.set(v[2], 1, v[2]);
        for (const m of [b.disc, b.cone]) m.material.color.copy(v[3] ? HUNT : PALE);
      });
      pool.forEach((p, i) => { const b = beams[i]; p.intensity = b.on ? 9 : 0; p.color.copy(s?.beams[i]?.[3] ? HUNT : PALE); p.position.set(b.x, 1.4, b.z); });
      const mine = s?.heat[info.me] || 0;
      for (const p of info.players || []) { const h = s?.heat[p.id] || 0, a = info.people?.get(p.id); if (a?.alive && h > 0.15 && Math.random() < h * 0.6) puff(a.x, a.y + 1.2, a.z, (Math.random() - 0.5), 1.4, (Math.random() - 0.5), 0.45, '#ffd9a0', 0.4); }
      return { board: s && (mine > 0.1 ? ['In the light', `${Math.min(99, Math.round(mine * 100))}%`, mine, true] : [`Beams ${s.beams.length}`, String(Math.ceil(s.t)), s.t / s.len]), power: s && info.phase === 'play' ? 0.3 : 1, ring: mine > 0.5 };
    },
  };
});
