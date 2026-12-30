// Bad batch: a dim clinic of lockers and partitions.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { LOCKERS, PARTS_WALLS } from '/shared/games/badbatch.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, group, joint, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, carry, glow, nameIn, ticker } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const badbatch = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.16, 0);
  for (let x = -6; x <= 6; x += 2) for (let z = -8; z <= 8; z += 2) if ((x + z) % 4 === 0) put(still, block(1.96, 0.02, 1.96, 0.005), M.enamel, x, -0.005, z);
  for (const [x, z, hx, hz] of PARTS_WALLS) {
    if (hx > 1) { // an examination table
      put(still, block(hx * 2, 0.16, hz * 2, 0.05), M.leather, x, 0.92, z); put(still, block(hx * 2 - 0.1, 0.08, hz * 2 - 0.1, 0.02), M.steel, x, 0.8, z);
      for (const a of [-1, 1]) for (const b of [-1, 1]) put(still, tube(0.035, 0.035, 0.8, 8), M.steel, x + a * (hx - 0.15), 0.4, z + b * (hz - 0.1));
      put(still, block(0.5, 0.12, hz * 1.6, 0.05), M.enamel, x - hx + 0.35, 1.04, z);
      continue;
    }
    put(still, block(hx * 2, 2.3, hz * 2, 0.03), M.green, x, 1.15, z);
    put(still, block(hx * 2 + 0.05, 0.5, hz * 2 + 0.03, 0.02), M.enamel, x, 1.55, z);
    put(still, block(hx * 2 + 0.08, 0.08, hz * 2 + 0.05, 0.02), M.steel, x, 2.32, z);
  }
  const doors = LOCKERS.map(([x, z, f]) => {
    const g = group(still, x, 0, z, f > 0 ? PI / 2 : -PI / 2); // front faces its own +z
    put(g, block(1, 2.05, 0.06, 0.02), M.grey, 0, 1.03, -0.25);
    for (const s of [-1, 1]) put(g, block(0.05, 2.05, 0.56, 0.01), M.grey, s * 0.48, 1.03, 0);
    for (const y of [0.05, 0.7, 1.35, 2.03]) put(g, block(0.94, 0.04, 0.5, 0.01), M.grey, 0, y, 0);
    for (let i = 0; i < 4; i++) put(g, tube(0.06, 0.06, 0.2, 10), i % 2 ? M.glass : M.enamel, -0.3 + i * 0.2, 0.84 + (i % 2) * 0.65, -0.05);
    const hinge = joint(root, x + f * 0.28, 1.03, z + f * 0.47);
    hinge.rotation.y = f > 0 ? PI / 2 : -PI / 2;
    const leaf = group(hinge, 0.47, 0, 0);
    put(leaf, block(0.92, 1.96, 0.05, 0.02), M.green); put(leaf, block(0.05, 0.2, 0.09, 0.02), M.steel, 0.34, 0, 0.05);
    for (let i = 0; i < 4; i++) put(leaf, block(0.5, 0.02, 0.02, 0.004), M.black, 0, 0.6 + i * 0.07, 0.03);
    bake(leaf);
    const light = put(root, new THREE.SphereGeometry(0.06, 12, 8), glow('#59ff7c'), x + f * 0.28, 2.16, z);
    light.castShadow = false;
    return { hinge, base: hinge.rotation.y, k: 0, light };
  });
  bake(still);
  const needle = joint(root), dose = glow('#8dff3a'), nb = group(needle);
  put(nb, tube(0.05, 0.05, 0.3, 14), M.glass, 0, 0, 0, PI / 2); put(nb, tube(0.075, 0.075, 0.03, 14), M.steel, 0, 0, 0.17, PI / 2); put(nb, tube(0.03, 0.03, 0.2, 10), M.steel, 0, 0, 0.26, PI / 2); put(nb, tube(0.006, 0.006, 0.24, 6), M.steel, 0, 0, -0.27, PI / 2);
  bake(nb);
  put(needle, tube(0.042, 0.042, 0.24, 14), dose, 0, 0, 0, PI / 2).castShadow = false;
  const clock = ticker();
  return {
    group: root, lamp: '#cfe8dc', deep: '#4aff6a',
    enter() { needle.visible = false; },
    event(e) { if (e.e === 'jab') burst(puff, needle.position.x, 1.3, needle.position.z, 40, 3, ['#8dff3a', '#d8ffa0'], 0.8, 0.7); },
    update(s, t, dt, info) {
      const left = clock(s, dt), hunt = s?.stage === 'hunt', digs = Object.values(s?.dig || {});
      doors.forEach((d, i) => { const dig = digs.find((v) => v[0] === i); d.k = damp(d.k, s?.open.includes(i) ? 1.9 : dig ? 0.12 + Math.sin(t * 40) * 0.05 : 0, 9, dt); d.hinge.rotation.y = d.base - d.k; d.light.visible = !!s && !s.open.includes(i) && !hunt; });
      const a = hunt && carry(needle, info, s.holder, { out: 0.55, up: 1.2, side: 0.2, scale: 1.4, self: { out: 0.62, up: 1.36, side: 0.24, scale: 0.42 } });
      if (!a) needle.visible = false; else if (Math.random() < 0.3) s.holder !== info.me && puff(needle.position.x, needle.position.y, needle.position.z, 0, -0.5, 0, 0.4, '#8dff3a', 0.5);
      dose.color.set('#8dff3a').multiplyScalar(1.5 + Math.sin(t * 9) * 0.5);
      pool.forEach((p, i) => { const q = LOCKERS[[1, 4, 0, 5, 2, 3][i]]; if (hunt) { p.intensity = i ? 0 : 9; p.color.set('#8dff3a'); if (a) p.position.set(a.x, 2.7, a.z); } else { p.intensity = s ? 4 : 0; p.color.set('#bfffd8'); p.position.set(q[0] + q[2] * 0.8, 2.2, q[1]); } });
      const me = s?.dig[info.me], mine = hunt && s.holder === info.me;
      return { board: s && (hunt ? [`${nameIn(info, s.holder)} has it`, left.toFixed(1), left / s.len, true] : ['Find the injector', String(Math.ceil(left)), left / s.len]), ring: hunt && left < 4, power: hunt ? 0.22 : 0.8, hud: me ? { small: 'Searching', bar: me[1] } : mine ? { small: 'Jab someone', big: left.toFixed(1), tone: 'bad' } : null };
    },
  };
});
