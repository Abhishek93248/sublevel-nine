// Night freight: the hall as a rail tunnel with six alcoves and a train that fills everything in between.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { ALCOVES, HALF, WALLS } from '/shared/games/freight.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, group, joint, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, glow, ticker } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER, GO = new THREE.Color('#3dff7a'), NO = new THREE.Color('#ff2f1c'), OFF = new THREE.Color('#15100c');

function engine(root) {
  const g = joint(root), body = group(g), lights = [];
  for (let i = 0; i < 4; i++) { // wagons behind the locomotive, which faces +z
    const w = group(body, 0, 0, -3.1 - i * 6);
    put(w, block(8.7, 1.9, 5.7, 0.08), i ? [M.rust, M.green, M.red][i - 1] : M.black, 0, 1.55, 0);
    put(w, block(8.9, 0.3, 5.8, 0.03), M.steel, 0, 0.5, 0);
    for (let k = -2; k <= 2; k++) for (const s of [-1, 1]) put(w, block(0.12, 1.8, 0.18, 0.02), M.steel, s * 4.4, 1.55, k * 1.25);
    for (const s of [-1, 1]) for (const z of [-1.8, 1.8]) put(w, tube(0.42, 0.42, 0.3, 20), M.steel, s * 2.4, 0.42, z, 0, 0, PI / 2);
  }
  put(body, block(8.4, 0.5, 0.3, 0.05), M.ochre, 0, 0.55, -0.1);
  for (let k = -5; k <= 5; k++) put(body, block(0.2, 0.75, 0.6, 0.02), M.steel, k * 0.74, 0.42, 0.1, -0.5);
  put(body, tube(1.05, 1.05, 0.4, 28), M.rust, 0, 1.65, -0.1, PI / 2);
  bake(body);
  for (const x of [-2.7, 0, 2.7]) { const l = put(g, new THREE.CircleGeometry(x ? 0.36 : 0.6, 28), glow('#fff1c4'), x, 1.65, 0.16); l.castShadow = false; l.material.color.multiplyScalar(4); lights.push(l); }
  g.visible = false;
  return g;
}

export const freight = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.17, 0);
  for (let z = -Z + 0.5; z < Z; z += 1) put(still, block(7.6, 0.08, 0.34, 0.02), M.rust, 0, -0.02, z);
  for (const x of [-2.4, 2.4]) { put(still, block(0.14, 0.12, Z * 2, 0.02), M.steel, x, 0.03, 0); put(still, block(0.34, 0.05, Z * 2, 0.01), M.steel, x, 0.0, 0); }
  for (const [x, z, hx, hz] of WALLS) {
    const back = hx < 0.6;
    put(still, block(hx * 2, 3.2, hz * 2, 0.03), back ? M.dark : M.wall, x, 1.6, z);
    if (!back) { put(still, block(hx * 2 + 0.06, 0.2, hz * 2 + 0.02, 0.02), M.rust, x, 3.2, z); put(still, block(0.05, 0.22, hz * 2 - 0.1, 0.01), M.ochre, x - Math.sign(x) * (hx + 0.01), 1.05, z); }
  }
  for (const s of [-1, 1]) { // tunnel mouths
    put(still, block(9.1, 2.8, 0.06, 0.01), M.black, 0, 1.4, s * (Z - 0.13)).castShadow = false;
    for (const x of [-1, 1]) put(still, block(0.4, 3, 0.4, 0.04), M.ochre, x * 4.7, 1.5, s * (Z - 0.2));
    put(still, block(9.8, 0.36, 0.4, 0.04), M.ochre, 0, 2.95, s * (Z - 0.2));
  }
  const bays = ALCOVES.map((a) => {
    put(still, block(1.4, 0.3, HALF * 2 + 0.3, 0.03), M.rust, a.x, 3.2, a.z);
    for (const s of [-1, 1]) for (const y of [0.5, 2.6]) bolt(still, a.x - a.side * 0.7, y, a.z + s * (HALF + 0.12), 0, PI / 2, 0.05);
    const lamp = put(root, new THREE.SphereGeometry(0.17, 18, 12), glow(), a.x - a.side * 0.78, 2.72, a.z), strip = put(root, block(0.1, 0.03, HALF * 2, 0.005), glow(), a.x - a.side * 0.62, 0.015, a.z);
    lamp.castShadow = strip.castShadow = false;
    const press = joint(root, a.x, 2.9, a.z);
    put(press, block(1.16, 0.5, HALF * 2 - 0.06, 0.04), M.steel);
    put(press, tube(0.16, 0.16, 3, 14), M.steel, 0, 1.7, 0);
    for (let k = -2; k <= 2; k++) put(press, block(1.1, 0.12, 0.1, 0.02), M.rust, 0, -0.28, k * 0.28);
    bake(press);
    return { ...a, lamp, strip, press };
  });
  bake(still);
  const train = engine(root), clock = ticker();
  let slam = 0;
  return {
    group: root, lamp: '#ffc98a', deep: '#ff4a1c',
    enter() { train.visible = false; for (const b of bays) b.press.position.y = 2.9; },
    event(e) { if (e.e === 'train') slam = 1; if (e.e === 'out' && slam > 0) { const i = Math.random() * 6 | 0; burst(puff, bays[i].x, 0.6, bays[i].z, 8, 3, ['#cdbfa8'], 0.6, 0.3); } },
    update(s, t, dt, info) {
      const left = clock(s, dt), go = s?.stage === 'train', sig = s?.stage === 'signal', late = sig && left < 1.3;
      slam = Math.max(0, slam - dt);
      bays.forEach((b, i) => {
        const ok = s?.safe.includes(i), on = (sig || go) && (ok || Math.sin(t * 14) > -0.4);
        for (const m of [b.lamp, b.strip]) m.material.color.copy(on ? (ok ? GO : NO) : OFF).multiplyScalar(on ? 1.7 : 1);
        b.press.position.y = go && !ok ? Math.max(0.32, b.press.position.y - dt * 26) : damp(b.press.position.y, 2.9, 5, dt);
      });
      const lit = bays.filter((_, i) => s?.safe.includes(i));
      pool.forEach((p, i) => { const b = lit[i]; p.intensity = 0; if (go && i === 0) { p.color.set('#ffe2a0'); p.intensity = 40; p.position.set(0, 1.7, train.position.z + s.dir * 1.6); } else if (b && (sig || go)) { p.color.copy(GO); p.intensity = 7; p.position.set(b.x - b.side * 0.3, 2.1, b.z); } });
      train.visible = go;
      if (go) {
        const head = -Z - 1 + (1 - left / s.len) * 52;
        train.position.z = head * s.dir;
        train.rotation.y = s.dir > 0 ? 0 : PI;
        for (let k = 0; k < 3; k++) puff((Math.random() < 0.5 ? -1 : 1) * 4.5, 0.15, train.position.z - s.dir * Math.random() * 10, (Math.random() - 0.5) * 3, 1 + Math.random() * 3, s.dir * 6, 0.5, k ? '#ffb45a' : '#ffffff', 0.7);
      }
      const n = s?.safe.length;
      return { shake: go && left > s.len * 0.25 ? 0.75 : late ? 0.25 : 0, board: s && { rest: [`Train ${s.cycle + 1}`, 'CLEAR', 1], signal: [`${n} safe alcove${n > 1 ? 's' : ''}`, left.toFixed(1), left / s.len, late], train: ['Stand clear', 'PASSING', 1, true] }[s.stage], ring: sig || go, power: sig ? 0.55 : go ? 0.35 : 1 };
    },
  };
});
