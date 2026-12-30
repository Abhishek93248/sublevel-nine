// Turret duty: a yard of cover with a gun nest at one end and a line to touch at the other.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { COVER, DECK, FAR, NEAR, NEST } from '/shared/games/turret.js';
import { rayBox } from '/shared/games/base.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, group, joint, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, glow, haze, nameIn, ticker, tracers } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const turret = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  for (const [x, z, hx, hz, h] of COVER) {
    put(still, block(hx * 2, h, hz * 2, 0.04), h > 2 ? M.wall : M.rust, x, h / 2, z);
    put(still, block(hx * 2 + 0.08, 0.12, hz * 2 + 0.08, 0.02), M.ochre, x, h - 0.02, z);
    for (let i = 0; i < 4; i++) put(still, new THREE.CircleGeometry(0.035, 8), M.black, x + Math.sin(i * 9 + x) * hx * 0.8, h * (0.3 + 0.15 * i), z - hz - 0.006, 0, PI);
  }
  put(still, block(X * 2, DECK, 1.9, 0.04), M.wall, 0, DECK / 2, -8.65);
  put(still, block(X * 2, 0.5, 0.14, 0.03), M.steel, 0, DECK + 0.2, -7.75);
  for (let x = -7; x <= 7; x += 1) bolt(still, x, DECK + 0.3, -7.66, PI / 2, 0, 0.05);
  bake(still);
  const lines = [NEAR, FAR].map((z) => { const m = put(root, block(X * 2, 0.02, 0.16, 0.004), glow('#59ff7c'), 0, 0.012, z); m.castShadow = false; return m; });
  const gun = joint(root, NEST[0], DECK + 1.28, NEST[1] + 0.35), gb = group(gun); // points along -z before turning
  put(gb, block(0.34, 0.3, 0.8, 0.04), M.green, 0, 0, 0); put(gb, tube(0.06, 0.075, 1.5, 16), M.steel, 0, 0.02, -1.05, PI / 2); put(gb, tube(0.1, 0.1, 0.2, 16), M.black, 0, 0.02, -1.75, PI / 2); put(gb, tube(0.17, 0.17, 0.16, 18), M.ochre, 0.27, 0.02, 0, 0, 0, PI / 2);
  bake(gb);
  put(root, tube(0.08, 0.2, 1.3, 14), M.rust, NEST[0], DECK + 0.6, NEST[1] + 0.35);
  const laser = put(root, new THREE.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(PI / 2), haze('#ff2a1c', 0.65)), dot = put(root, new THREE.SphereGeometry(0.06, 10, 8), glow('#ff5a3a'));
  laser.castShadow = dot.castShadow = false;
  const shots = tracers(root), clock = ticker(), aim = new THREE.Vector3(0, 0, 1);
  let kick = 0;
  return {
    group: root, lamp: '#ffe0b0', deep: '#ff4a1c',
    event(e) {
      if (e.e === 'fire') { shots.fire(e.line); kick = 1; burst(puff, e.line[3], e.line[4], e.line[5], 12, 3, ['#ffd27a', '#9a8f80'], 0.45); }
      if (e.e === 'hit') burst(puff, 0, -9, 0, 1, 1, ['#000000']);
    },
    update(s, t, dt, info) {
      const left = clock(s, dt), late = !!s && info.phase === 'play' && left < 4, own = s?.gunner === info.me && info.first;
      shots.update(dt);
      kick = Math.max(0, kick - dt * 4);
      if (s?.aim) aim.lerp(new THREE.Vector3(...s.aim), 1 - Math.exp(-18 * dt)).normalize();
      if (own && info.dir) aim.set(...info.dir);
      gun.visible = true;
      gun.rotation.set(Math.asin(Math.max(-1, Math.min(1, aim.y))), Math.atan2(-aim.x, -aim.z), 0, 'YXZ');
      gun.position.set(NEST[0], DECK + (own ? 1.2 : 1.28), NEST[1] + (own ? 0.15 : 0.35)).addScaledVector(aim, own ? 0.75 - kick * 0.15 : -kick * 0.15);
      const r = { x: NEST[0], y: DECK + 1.62, z: NEST[1], dx: aim.x, dy: aim.y, dz: aim.z };
      let d = r.dy < 0 ? Math.min(24, -r.y / r.dy) : 24;
      for (const [x, z, hx, hz, h] of COVER) d = Math.min(d, rayBox(r, x, h / 2, z, hx, h / 2, hz));
      const a = new THREE.Vector3(r.x + aim.x * 1.6, r.y - 0.18 + aim.y * 1.6, r.z + aim.z * 1.6), b = new THREE.Vector3(r.x + aim.x * d, r.y + aim.y * d, r.z + aim.z * d);
      laser.visible = dot.visible = !!s;
      laser.position.lerpVectors(a, b, 0.5); laser.lookAt(b); laser.scale.set(1, 1, a.distanceTo(b)); dot.position.copy(b);
      laser.material.opacity = s?.cool > 0 ? 0.15 : 0.6;
      lines.forEach((m) => m.material.color.set('#59ff7c').multiplyScalar(0.8 + Math.sin(t * 5) * 0.3));
      pool.forEach((p, i) => { p.intensity = i === 0 ? 3 + kick * 40 : i === 1 ? 5 : 0; p.color.set(i ? '#59ff7c' : '#ff8a4a'); p.position.set(0, i ? 1 : DECK + 1.6, i ? FAR : NEST[1] + 1.6); });
      return { board: s && [`${nameIn(info, s.gunner)} on the gun`, String(Math.ceil(left)), left / s.len, late], ring: kick > 0.6, hud: own ? { small: s.cool > 0 ? 'Loading' : 'Ready', bar: 1 - s.cool } : null };
    },
  };
});
