// Weight limit: twenty scale plates over the shaft. A lit plate shows one lamp for every worker it can hold.
import * as THREE from 'three';
import { PLATES, platePos } from '/shared/games/weightlimit.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, put, tube } from '../parts.js';
import { DEEP, inHall } from './hall.js';

const OK = new THREE.Color('#4dd8ff'), FULL = new THREE.Color('#ffc23a'), OVER = new THREE.Color('#ff3b26'), OFF = new THREE.Color('#10161a');

export const weightlimit = inHall(({ pool }) => {
  const root = new THREE.Group(), cell = new THREE.Group(), n = PLATES.count, w = PLATES.w - 0.08, d = PLATES.d - 0.08;
  put(cell, block(w, 0.2, d, 0.03), M.grey, 0, -0.1, 0);
  put(cell, block(w - 0.7, 0.03, d - 0.7, 0.01), M.tread, 0, 0.0, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) bolt(cell, a * (w / 2 - 0.18), 0.01, b * (d / 2 - 0.18), 0, 0, 0.06);
  put(cell, tube(0.35, 0.35, 0.7, 18), M.rust, 0, -0.5, 0);
  put(cell, tube(0.2, 0.2, DEEP - 3, 14), M.steel, 0, -DEEP / 2 + 1, 0).castShadow = false;
  bake(cell);
  const layers = cell.children.map((m) => { const i = new THREE.InstancedMesh(m.geometry, m.material, n); i.castShadow = m.castShadow; i.receiveShadow = true; return i; });
  const paint = () => new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const edge = new THREE.InstancedMesh(new THREE.RingGeometry(1.5, 1.62, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2), paint(), n);
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.36, 28).rotateX(-Math.PI / 2), paint(), n * 2);
  for (const m of [...layers, edge, dots]) { m.frustumCulled = false; root.add(m); }
  const plates = Array.from({ length: n }, (_, i) => { const [x, z] = platePos(i); return { x, z, y: 0, v: 0 }; });
  const o = new THREE.Object3D(), c = new THREE.Color();
  let key = null;
  return {
    group: root, lamp: '#cfe4ff', deep: '#ff4a1c',
    enter() { key = null; for (const p of plates) p.y = p.v = 0; },
    update(s, t, dt, info) {
      let moving = false;
      const falling = s?.stage === 'drop';
      plates.forEach((p, i) => {
        if (falling && s.up && !s.up.includes(i)) { p.v += 27 * dt; p.y = Math.max(-DEEP + 6, p.y - p.v * dt); moving = true; } else if (p.y < 0) { p.v = 0; p.y = damp(p.y, 0, 9, dt); if (p.y > -0.01) p.y = 0; moving = true; }
      });
      const now = JSON.stringify([s?.stage, s?.limits, s?.load]);
      if (moving || now !== key) {
        key = now;
        plates.forEach((p, i) => {
          const limit = s?.limits[i] || 0, load = s?.load[i] || 0;
          o.scale.setScalar(1);
          o.position.set(p.x, p.y, p.z);
          o.updateMatrix();
          for (const l of layers) l.setMatrixAt(i, o.matrix);
          o.position.y = p.y + 0.025;
          o.updateMatrix();
          edge.setMatrixAt(i, o.matrix);
          edge.setColorAt(i, c.copy(!limit ? OFF : load > limit ? OVER : load === limit ? FULL : OK).multiplyScalar(limit ? 1.3 : 1));
          for (let k = 0; k < 2; k++) {
            o.position.x = p.x + (limit === 2 ? (k - 0.5) * 1 : 0);
            o.scale.setScalar(k < limit ? 1 : 0.0001);
            o.updateMatrix();
            dots.setMatrixAt(i * 2 + k, o.matrix);
            dots.setColorAt(i * 2 + k, c.copy(load > limit ? OVER : k < load ? FULL : OK).multiplyScalar(1.3));
          }
        });
        for (const m of [...layers, edge, dots]) m.instanceMatrix.needsUpdate = true;
        edge.instanceColor.needsUpdate = dots.instanceColor.needsUpdate = true;
      }
      const lit = Object.keys(s?.limits || {}).map(Number);
      pool.forEach((l, i) => { const p = plates[lit[i]]; l.intensity = p ? 5 : 0; if (p) { l.color.copy(OK); l.position.set(p.x, p.y + 0.7, p.z); } });
      const late = s?.stage === 'call' && s.t < 1.2;
      return { board: s && { rest: [`Load ${s.cycle + 1}`, 'READY', 1], call: [`Load ${s.cycle}`, s.t.toFixed(1), s.t / s.len, late], drop: [`Load ${s.cycle}`, 'RELEASED', 1, true], reset: [`Load ${s.cycle}`, 'RESETTING', 1] }[s.stage], ring: late || falling, power: s?.stage === 'call' ? 0.6 : 1 };
    },
  };
});
