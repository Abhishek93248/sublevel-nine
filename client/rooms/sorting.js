// Sorting line: four posts, each with a belt, a furnace on the left and a packing chute on the right.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { DYES, POSTS, ruleText } from '/shared/games/sorting.js';
import { M } from '../materials.js';
import { bake, block, damp, group, hoop, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, colorOf, glow, many } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const sorting = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  POSTS.forEach(([x, z]) => {
    const g = group(still, x, 0, z);
    put(g, block(1, 0.14, 7.6, 0.03), M.rubber, 0, 0.88, -4.6);
    for (const s of [-1, 1]) { put(g, block(0.08, 0.3, 7.6, 0.02), M.ochre, s * 0.55, 0.88, -4.6); for (const k of [-1.2, -4.5, -7.6]) put(g, block(0.1, 0.8, 0.1, 0.02), M.steel, s * 0.5, 0.4, k); }
    put(g, block(1.4, 1.7, 0.7, 0.05), M.green, 0, 1.25, -8.3); put(g, block(0.9, 0.7, 0.08, 0.02), M.black, 0, 1.25, -7.94);
    put(g, block(0.8, 1, 1, 0.06), M.rust, -1.05, 0.5, -1.5); put(g, hoop(0.3, 0.07, 20), M.steel, -1.05, 1.02, -1.5, PI / 2); // furnace
    put(g, block(0.8, 0.8, 1, 0.04), M.grey, 1.05, 0.4, -1.5); put(g, block(0.66, 0.1, 0.86, 0.02), M.black, 1.05, 0.79, -1.5); // chute
  });
  bake(still);
  const fires = POSTS.map(([x, z]) => { const m = put(root, new THREE.CircleGeometry(0.27, 24), glow('#ff6a1c'), x - 1.05, 1.03, z - 1.5, -PI / 2); m.castShadow = false; return m; });
  const lives = many(root, new THREE.SphereGeometry(0.07, 12, 8), glow(), 12, { shadow: false, tinted: true });
  const skin = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0.1, emissive: '#ffffff', emissiveIntensity: 0.04 });
  const items = [block(0.44, 0.44, 0.44, 0.04), new THREE.SphereGeometry(0.26, 24, 16), tube(0.2, 0.2, 0.48, 22)].map((g) => many(root, g, skin, 24, { tinted: true }));
  const at = new Map(), flying = [];
  let flash = 0;
  return {
    group: root, lamp: '#ffe6c0', deep: '#ff5a1c',
    enter() { at.clear(); flying.length = 0; },
    event(e) {
      if (e.e === 'rule') flash = 1;
      const b = at.get(e.id);
      if (!b || !['burn', 'pack', 'wrong'].includes(e.e)) return;
      flying.push({ ...b, k: 0, to: e.e === 'burn' ? -1 : e.e === 'pack' ? 1 : 0 });
      if (e.e === 'burn') burst(puff, b.x - 1.05, 1.1, b.pz - 1.5, 10, 2.5, ['#ff8a2a', '#ffd27a'], 0.5);
      if (e.e === 'wrong') burst(puff, b.x, 1.2, b.z, 14, 2.5, ['#ff3b26'], 0.5);
      at.delete(e.id);
    },
    update(s, t, dt, info) {
      flash = Math.max(0, flash - dt * 0.8);
      for (const k of items) k.begin();
      lives.begin();
      for (const p of info.players || []) {
        const [x, z] = POSTS[p.slot], b = s?.belt[p.id];
        for (let i = 0; i < 3; i++) lives.add(x - 0.3 + i * 0.3, 2.25, z - 7.9, { color: i < (s?.score[p.id] ?? 3) ? colorOf(info, p.slot) : '#2a1512' });
        if (!b) { at.delete(p.id); continue; }
        let a = at.get(p.id);
        if (!a) at.set(p.id, a = { x, pz: z, z: z - 7.8, item: b });
        a.item = b;
        a.z = damp(a.z, z - 7.4 + b[2] * 6.1, 14, dt);
        items[b[0]].add(x, 1.2, a.z, { color: DYES[b[1]][1], ry: t + x });
      }
      for (const f of flying) { f.k += dt * 4; const h = Math.sin(Math.min(1, f.k) * PI) * 0.5; items[f.item[0]].add(f.x + f.to * 1.05 * f.k, 1.2 + h - (f.to ? 0 : f.k * 0.8), f.z + (f.pz - 1.5 - f.z) * f.k, { color: DYES[f.item[1]][1], s: 1 - f.k * 0.4, rz: f.k * 5 }); }
      while (flying[0]?.k >= 1) flying.shift();
      for (const k of items) k.end();
      lives.end();
      fires.forEach((f, i) => f.material.color.set('#ff6a1c').multiplyScalar(1.6 + Math.sin(t * 13 + i * 2) * 0.5));
      pool.forEach((p, i) => { const q = POSTS[[1, 2, 0, 3][i]]; p.intensity = q ? 6 : 0; p.color.set('#ff7a2a'); if (q) p.position.set(q[0] - 1.05, 1.5, q[1] - 1.5); });
      const rule = s && ruleText(s.rule), dye = s?.rule[0] === 'c' && s.rule[2] !== '!' ? DYES[+s.rule[1]][1] : null, soon = !!s && s.left < 1.5 && info.phase === 'play', n = s?.score[info.me];
      return { board: s && ['Burn', rule, Math.max(0, s.left / 9), soon, dye], ring: flash > 0.6, hud: s && info.alive ? { small: `Burn: left   Pack: right   ${n} li${n === 1 ? 'fe' : 'ves'}`, big: `BURN ${rule}`, color: dye || (flash > 0 && Math.sin(t * 25) > 0 ? '#ffffff' : '#ffb03a') } : null };
    },
  };
});
