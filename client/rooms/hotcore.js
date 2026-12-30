// Hot core: pillars to run around, and a glowing core that rides on whoever is stuck with it.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { PILLARS } from '/shared/games/hotcore.js';
import { M } from '../materials.js';
import { bake, block, bolt, group, hoop, joint, put, sign, tube, warning } from '../parts.js';
import { inHall } from './hall.js';

const { PI } = Math, { x: X, z: Z, height: H } = CHAMBER;

export const hotcore = inHall(({ pool, puff }) => {
  const root = new THREE.Group();
  put(root, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  for (const x of [-1, 1]) sign(root, warning(), 0.22, 14, x * 5.4, 0.012, 0, 0, -PI / 2);
  PILLARS.forEach(([x, z, hx, hz], i) => {
    const g = group(root, x, 0, z);
    if (i < 4) {
      put(g, block(hx * 2, H, hz * 2, 0.05), M.wall, 0, H / 2, 0);
      for (const y of [0.25, 2.6]) put(g, block(hx * 2 + 0.1, 0.4, hz * 2 + 0.1, 0.02), M.ochre, 0, y, 0);
    } else { // the empty cradle the core came from
      put(g, tube(0.9, 1.05, 0.5, 8), M.green, 0, 0.25, 0);
      put(g, tube(0.62, 0.8, 0.5, 24), M.steel, 0, 0.72, 0);
      put(g, hoop(0.5, 0.07, 28), M.ochre, 0, 1, 0, PI / 2);
      for (let k = 0; k < 8; k++) bolt(g, Math.cos(k * 0.785) * 0.82, 0.51, Math.sin(k * 0.785) * 0.82, 0, 0, 0.05);
    }
  });
  bake(root);
  const core = joint(root), hot = new THREE.MeshBasicMaterial({ color: '#ff5a1c' });
  const ball = put(core, new THREE.IcosahedronGeometry(0.17, 2), hot);
  ball.userData.live = true;
  ball.castShadow = false;
  for (const r of [0, PI / 2]) put(core, hoop(0.22, 0.022, 28), M.steel, 0, 0, 0, 0, r, 0);
  put(core, hoop(0.22, 0.022, 28), M.steel, 0, 0, 0, PI / 2);
  bake(core);
  const legs = joint(core); // it only stands up when it is loose
  for (let i = 0; i < 6; i++) { const a = joint(legs), g = group(a); a.rotation.y = (i / 6) * PI * 2; put(g, tube(0.018, 0.018, 0.3, 6), M.steel, 0.3, 0.06, 0, 0, 0, 1.1); put(g, tube(0.016, 0.008, 0.34, 6), M.steel, 0.46, -0.06, 0, 0, 0, 0.25); bake(g); }
  const at = new THREE.Vector3();
  let was = 0, flash = 0, live = false;
  const last = new THREE.Vector3();
  return {
    group: root, lamp: '#ffcf9a', deep: '#ff2a12',
    enter() { was = 0; flash = 0; live = false; },
    update(s, t, dt, info) {
      const a = s?.holder ? info.people?.get(s.holder) : null, heat = a ? 1 - s.t / s.len : 0, c = s?.loose, hot2 = c ? 1 - s.t / s.len : heat, beat = 0.5 + 0.5 * Math.sin(t * (5 + (s?.loose ? (1 - s.t / s.len) ** 2 : heat * heat) * 34));
      core.visible = !!a || !!c;
      legs.visible = !!c?.[3];
      legs.children.forEach((l, i) => { l.rotation.z = Math.sin(t * 26 + i * 2.1) * 0.22; });
      if (c) {
        if (was) at.copy(last); // it leaves from wherever it was held
        at.lerp(new THREE.Vector3(c[0], c[1] + (c[3] ? 0.02 : 0), c[2]), 1 - Math.exp(-20 * dt));
        core.position.copy(at); core.scale.setScalar(1.25);
        core.rotation.set(c[3] ? 0 : t * 9, c[3] ? t * 2 : t * 7, 0);
        last.copy(at);
        hot.color.setRGB(1.6 + beat * 2.4 * hot2, 0.32 + beat * 0.8 * hot2, 0.08);
        if (Math.random() < 0.5) puff(at.x, at.y + 0.1, at.z, 0, 1, 0, 0.4, '#ff6a2a', 0.5);
        was = 0; live = true;
      } else       if (a) {
        const self = s.holder === info.me, d = self ? 0.85 : 0.45;
        core.position.set(a.x - Math.sin(a.yaw) * d, a.y + (self ? 1.2 : 1.15), a.z - Math.cos(a.yaw) * d);
        core.scale.setScalar(self ? 0.6 : 1);
        core.rotation.set(t * 1.3, t * 2, 0);
        last.copy(core.position);
        hot.color.setRGB(1.6 + beat * 2.4 * heat, 0.32 + beat * 0.8 * heat, 0.08);
        if (Math.random() < 0.2 + heat * 0.5) puff(last.x, last.y + 0.1, last.z, (Math.random() - 0.5) * 0.5, 1.2, (Math.random() - 0.5) * 0.5, 0.5, '#ff6a2a', 0.5);
      } else if ((was || live) && s?.stage === 'rest') {
        live = false;
        flash = 1;
        for (let i = 0; i < 90; i++) { const q = Math.random() * PI * 2, u = Math.random() * 7; puff(last.x, last.y, last.z, Math.cos(q) * u, (Math.random() - 0.2) * 7, Math.sin(q) * u, 0.5 + Math.random() * 0.8, i % 3 ? '#ff6a1c' : '#ffe0a0', 0.9); }
      }
      was = s?.holder || 0;
      flash = Math.max(0, flash - dt * 1.6);
      pool.forEach((p, i) => { p.color.set(i ? '#ff3a12' : '#ff7a2a'); p.position.set(last.x, last.y + 0.25, last.z); p.intensity = i ? 0 : (a || c ? 5 + beat * hot2 * 12 : 0) + flash * flash * 60; });
      return { board: s && (a ? ['Core held by', (info.players?.find((p) => p.id === s.holder)?.name || '').toUpperCase(), 1, heat > 0.6] : c ? ['The core is', 'LOOSE', 1, true] : ['Hot core', 'STAND BY', 1]), ring: hot2 > 0.75 || flash > 0.3, power: 1 - hot2 * 0.35 };
    },
  };
});
