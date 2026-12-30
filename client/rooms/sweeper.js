// Sweep arm: a round deck on a column, with a motor and one or two swinging arms.
import * as THREE from 'three';
import { DECK } from '/shared/games/sweeper.js';
import { wrap } from '/shared/games/base.js';
import { M } from '../materials.js';
import { bake, beam, block, bolt, damp, hoop, joint, put, tube } from '../parts.js';
import { DEEP, inHall } from './hall.js';

const { PI } = Math;

export const sweeper = inHall(({ pool, puff }) => {
  const root = new THREE.Group();
  put(root, tube(DECK.r, DECK.r - 0.15, 0.4, 64), M.tread, 0, -0.2, 0);
  put(root, hoop(DECK.r - 0.02, 0.07, 72), M.ochre, 0, -0.05, 0, PI / 2);
  for (const r of [2, 4]) put(root, hoop(r, 0.02, 64), M.rust, 0, 0.0, 0, PI / 2);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; bolt(root, Math.cos(a) * (DECK.r - 0.3), 0.01, Math.sin(a) * (DECK.r - 0.3), 0, 0, 0.05); }
  for (let i = 0; i < 6; i++) beam(root, 5.6, 0.3, M.rust, Math.cos((i / 6) * PI * 2) * 2.6, -0.9, Math.sin((i / 6) * PI * 2) * 2.6, 0, -(i / 6) * PI * 2, PI / 2 - 0.2);
  put(root, tube(0.9, 1.1, DEEP - 3, 24), M.steel, 0, -DEEP / 2 + 1, 0).castShadow = false;
  put(root, block(DECK.hub * 2, 0.3, DECK.hub * 2, 0.04), M.green, 0, 0.15, 0);
  put(root, tube(0.42, 0.5, 1.5, 24), M.green, 0, 1.2, 0);
  put(root, tube(0.2, 0.2, 0.2, 16), M.steel, 0, 2, 0);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#241204', emissive: '#ff9a2e', emissiveIntensity: 0.2 }), dome = put(root, new THREE.SphereGeometry(0.16, 16, 10), lampMat, 0, 2.15, 0);
  dome.userData.live = true;
  const stripe = new THREE.MeshBasicMaterial({ color: '#ff8a1e' }); // glows, so the arm can be seen coming in poor light
  const arms = [0, 1].map((k) => {
    const a = joint(root, 0, 0.42, 0);
    put(a, tube(0.56, 0.56, 0.16, 28), M.steel, 0, 0, 0);
    put(a, tube(0.1, 0.1, DECK.r - 0.5, 14), M.steel, DECK.r / 2 + 0.2, 0, 0, 0, 0, PI / 2);
    for (let i = 0; i < 7; i++) put(a, tube(0.14, 0.14, 0.34, 16), i % 2 ? stripe : M.red, 1.1 + i * 0.72, 0, 0, 0, 0, PI / 2);
    put(a, block(0.35, 0.42, 0.42, 0.06), M.red, DECK.r - 0.2, 0, 0);
    bake(a);
    a.visible = !k;
    return a;
  });
  bake(root);
  let angle = 0, rise = 0;
  return {
    group: root, lamp: '#ffe2b8', deep: '#2f7dff',
    enter() { angle = 0; rise = 0; },
    update(s, t, dt) {
      const w = s?.w || 0, turning = s?.stage === 'turn';
      angle += w * dt;
      if (s) angle += wrap(s.a - angle) * Math.min(1, dt * 7); // glide to where the server says it is
      rise = damp(rise, s?.arms > 1 ? 1 : 0, 3, dt);
      arms.forEach((a, k) => { a.rotation.y = -(angle + k * DECK.second); a.position.y = k ? 0.42 + (1 - rise) * 1.1 : 0.42; });
      arms[1].visible = rise > 0.02;
      const flash = turning ? Math.max(0, Math.sin(t * 22)) : 0;
      lampMat.emissiveIntensity = 0.2 + flash * 5;
      if (Math.abs(w) > 1.6 && Math.random() < 0.4) puff(Math.cos(angle) * 5.6, 0.45, Math.sin(angle) * 5.6, 0, 1, 0, 0.3, '#ff8a3a', 0.8);
      pool.forEach((p, i) => { p.intensity = i ? 0 : 2 + flash * 14; p.color.set('#ff9a2e'); p.position.set(0, 2.4, 0); });
      return { board: s && [turning ? 'Reversing' : 'Sweep arm', String(Math.ceil(s.t)), s.t / s.len, turning], ring: turning };
    },
  };
});
