// Loading bay: painted bays, two racks, a heap of crates and four pallet trucks.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { BAY, BAYS, RACKS } from '/shared/games/loading.js';
import { M } from '../materials.js';
import { bake, block, damp, group, joint, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { colorOf, glow, many, ticker } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

function truck(root) {
  const g = joint(root), b = group(g); // faces -z, like the driver
  put(b, block(0.8, 0.34, 0.7, 0.06), M.ochre, 0, 0.3, 0.05);
  put(b, block(0.7, 0.5, 0.2, 0.05), M.black, 0, 0.5, 0.42);
  for (const s of [-1, 1]) { put(b, block(0.12, 0.05, 1.05, 0.015), M.steel, s * 0.22, 0.09, -0.8); put(b, block(0.07, 1.25, 0.09, 0.02), M.steel, s * 0.27, 0.75, -0.32); for (const z of [-0.2, 0.35]) put(b, tube(0.13, 0.13, 0.12, 16), M.rubber, s * 0.4, 0.13, z, 0, 0, PI / 2); }
  for (const y of [0.4, 0.95, 1.36]) put(b, block(0.6, 0.06, 0.06, 0.015), M.steel, 0, y, -0.32);
  bake(b);
  const lamp = put(g, new THREE.SphereGeometry(0.08, 12, 8), glow(), 0.3, 1.46, -0.32);
  lamp.castShadow = false;
  g.visible = false;
  return { g, lamp };
}

export const loading = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  for (const [x, z, hx, hz] of RACKS) { for (const y of [0.3, 1.3, 2.3]) put(still, block(hx * 2, 0.08, hz * 2, 0.02), M.ochre, x, y, z); for (const a of [-1, 1]) for (const b of [-1, 0, 1]) put(still, block(0.09, 2.6, 0.09, 0.015), M.steel, x + a * (hx - 0.05), 1.3, z + b * (hz - 0.05)); for (let i = 0; i < 5; i++) put(still, block(0.6, 0.5, 0.5, 0.03), i % 2 ? M.rust : M.green, x, (i % 2 ? 1.6 : 0.6), z - 1 + i * 0.5); }
  bake(still);
  const edges = BAYS.map(([x, z]) => { const m = glow(), parts = []; for (const s of [-1, 1]) parts.push(put(root, block(0.1, 0.02, BAY * 2, 0.004), m, x + s * BAY, 0.012, z), put(root, block(BAY * 2, 0.02, 0.1, 0.004), m, x, 0.012, z + s * BAY)); for (const p of parts) p.castShadow = false; return m; });
  const box = many(root, block(0.78, 0.62, 0.78, 0.03), M.ochre, 16), strap = many(root, block(0.8, 0.07, 0.8, 0.01), M.black, 16), sled = many(root, block(0.86, 0.1, 0.86, 0.02), M.rust, 16);
  const trucks = [0, 1, 2, 3].map(() => truck(root)), clock = ticker(), pos = [];
  return {
    group: root, lamp: '#ffe2b0', deep: '#ff7a1c',
    enter() { pos.length = 0; for (const k of trucks) k.g.visible = false; },
    update(s, t, dt, info) {
      const left = clock(s, dt), late = s?.stage === 'shift' && left < 5, count = s?.stage === 'count', alive = [];
      trucks.forEach((k, i) => {
        const p = info.players?.find((q) => q.slot === i), a = p && info.people?.get(p.id);
        k.g.visible = !!(a?.alive && s);
        if (!k.g.visible) return;
        alive.push(p);
        k.g.position.set(a.x - Math.sin(a.yaw) * 0.55, a.y, a.z - Math.cos(a.yaw) * 0.55);
        k.g.rotation.y = a.yaw;
        k.lamp.material.color.set(colorOf(info, i)).multiplyScalar(1.4);
        if (a.speed > 3 && Math.random() < 0.15) puff(a.x, 0.1, a.z, 0, 0.6, 0, 0.5, '#8a8070', 0.25);
      });
      const low = s ? Math.min(...alive.map((p) => s.score[p.id] ?? 0)) : 0;
      BAYS.forEach((_, i) => { const p = alive.find((q) => q.slot === i), last = p && s.score[p.id] === low; edges[i].color.set(p ? colorOf(info, i) : '#1a1a1a').multiplyScalar(late && last ? 0.6 + Math.abs(Math.sin(t * 10)) : p ? 1 : 0.6); });
      for (const m of [box, strap, sled]) m.begin();
      (s?.crates || []).forEach(([x, z, by], i) => {
        const c = pos[i] ??= { x, z }, a = by && info.people?.get(by);
        let y = 0.44, ry = 0;
        if (a) { c.x = a.x - Math.sin(a.yaw) * 1.42; c.z = a.z - Math.cos(a.yaw) * 1.42; y = by === info.me ? 0.56 : 0.6; ry = a.yaw; } else { c.x = damp(c.x, x, 14, dt); c.z = damp(c.z, z, 14, dt); }
        box.add(c.x, y, c.z, { ry }); strap.add(c.x, y, c.z, { ry }); sled.add(c.x, y - 0.36, c.z, { ry });
      });
      for (const m of [box, strap, sled]) m.end();
      pool.forEach((p, i) => { const b = BAYS[i]; p.intensity = b ? 4 : 0; if (b) { p.color.copy(edges[i].color); p.position.set(b[0], 1.2, b[1]); } });
      const mine = s?.score[info.me] ?? 0;
      return { board: s && (count ? ['Counting', 'STOP', 1, true] : [`Shift ${s.cycle} of 4`, String(Math.ceil(left)), left / s.len, late]), ring: late || count, hud: s && info.alive && { small: mine === low ? 'Yours is the emptiest bay' : 'Crates in your bay', big: String(mine), tone: mine === low ? 'bad' : 'good' } };
    },
  };
});
