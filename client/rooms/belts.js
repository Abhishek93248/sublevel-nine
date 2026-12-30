// Return belt: four slatted conveyors with a shredder drum at each end.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { BELTS, beltX } from '/shared/games/belts.js';
import { M } from '../materials.js';
import { bake, block, damp, joint, put, sign, tube, warning } from '../parts.js';
import { inHall } from './hall.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER, SLATS = 24, STEP = (BELTS.end * 2) / SLATS;
const RED = new THREE.Color('#ff4b2b'), GREEN = new THREE.Color('#59ff7c');

export const belts = inHall(({ pool, puff }) => {
  const root = new THREE.Group();
  put(root, block(X * 2, 0.5, BELTS.end * 2 - 0.3, 0.02), M.black, 0, -0.42, 0);
  for (let i = 0; i <= 4; i++) put(root, block(0.12, 0.3, BELTS.end * 2, 0.02), M.steel, -X + i * BELTS.w, -0.14, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) put(root, tube(0.22, 0.22, BELTS.w - 0.2, 20), M.steel, beltX(i), -0.23, s * BELTS.end, 0, 0, PI / 2);
    put(root, block(X * 2, 0.5, 0.2, 0.03), M.rust, 0, -0.35, s * (Z - 0.15));
    sign(root, warning(), X * 2, 0.3, 0, 0.35, s * (Z - 0.03), s > 0 ? PI : 0);
  }
  bake(root);
  const slat = new THREE.InstancedMesh(block(BELTS.w - 0.18, 0.07, STEP - 0.05, 0.015), M.grey, SLATS * 4);
  const arrow = new THREE.Shape([[0, 0.42], [0.55, -0.1], [0.55, -0.42], [0, 0.1], [-0.55, -0.42], [-0.55, -0.1]].map((p) => new THREE.Vector2(...p)));
  const chevron = new THREE.InstancedMesh(new THREE.ShapeGeometry(arrow).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 16);
  for (const m of [slat, chevron]) { m.frustumCulled = false; root.add(m); }
  slat.receiveShadow = true;
  const drums = [-1, 1].flatMap((s) => [0, 1].map((k) => { // toothed drums turning towards each other
    const d = joint(root, 0, -1.5 - k * 0.2, s * (7.95 + k * 0.95));
    put(d, tube(0.32, 0.32, X * 2 - 0.3, 18), M.rust, 0, 0, 0, 0, 0, PI / 2);
    for (let i = 0; i < 26; i++) { const a = i * 1.9; put(d, block(0.2, 0.34, 0.16, 0.02), M.steel, -X + 0.5 + i * 0.57, Math.cos(a) * 0.36, Math.sin(a) * 0.36, a); }
    bake(d);
    return { d, w: (k ? 1 : -1) * s * 5 };
  }));
  const shift = [0, 0, 0, 0], o = new THREE.Object3D(), c = new THREE.Color();
  return {
    group: root, lamp: '#ffe0b0', deep: '#ff2a12',
    update(s, t, dt) {
      const v = s?.v || shift.map(() => 0), warn = s?.stage === 'warn', blink = Math.sin(t * 20) > 0;
      for (let i = 0; i < 4; i++) {
        shift[i] = (((shift[i] + v[i] * dt) % (BELTS.end * 2)) + BELTS.end * 2) % (BELTS.end * 2);
        for (let k = 0; k < SLATS; k++) {
          const z = ((k * STEP + shift[i]) % (BELTS.end * 2)) - BELTS.end;
          o.position.set(beltX(i), -0.035, z + STEP / 2 > BELTS.end ? BELTS.end - STEP / 2 : z);
          o.rotation.set(0, 0, 0);
          o.updateMatrix();
          slat.setMatrixAt(i * SLATS + k, o.matrix);
          if (k % 6) continue;
          // arrows show which way the belt runs, or is about to run
          const j = i * 4 + k / 6, way = warn ? s.next[i] : v[i];
          o.position.y = 0.008;
          o.rotation.y = way > 0 ? PI : 0;
          o.scale.setScalar(way ? 1 : 0.0001);
          o.updateMatrix();
          o.scale.setScalar(1);
          chevron.setMatrixAt(j, o.matrix);
          chevron.setColorAt(j, c.copy(warn ? RED : GREEN).multiplyScalar(warn ? (blink ? 1.5 : 0.25) : 0.6));
        }
      }
      slat.instanceMatrix.needsUpdate = chevron.instanceMatrix.needsUpdate = chevron.instanceColor.needsUpdate = true;
      for (const { d, w } of drums) d.rotation.x += w * dt;
      if (Math.random() < 0.3) puff((Math.random() * 2 - 1) * X, -1.1, (Math.random() < 0.5 ? -1 : 1) * 8.4, 0, 2, 0, 0.4, '#ff7a2a', 0.8);
      pool.forEach((p, i) => { p.intensity = i < 2 ? 9 : 0; p.color.set('#ff3a18'); p.position.set(0, -0.3, i ? 8.4 : -8.4); });
      return { board: s && (warn ? ['Belts', 'CHANGING', s.t / s.len, true] : [`Belts, speed ${s.cycle}`, s.cycle ? 'RUNNING' : 'READY', s.t / s.len]), ring: warn };
    },
  };
});
