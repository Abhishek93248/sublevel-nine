// Power grid: eighty glass floor panels that take the colour of the last worker to cross them.
import * as THREE from 'three';
import { LAMPS } from '/shared/looks.js';
import { CHAMBER } from '/shared/worlds.js';
import { GRID, panelPos } from '/shared/games/powergrid.js';
import { M } from '../materials.js';
import { bake, block, put } from '../parts.js';
import { inHall } from './hall.js';

const { x: X, z: Z } = CHAMBER;

export const powergrid = inHall(({ pool }) => {
  const root = new THREE.Group();
  put(root, block(X * 2, 0.3, Z * 2, 0.02), M.black, 0, -0.17, 0);
  for (let i = 0; i <= GRID.cols; i++) put(root, block(0.1, 0.06, Z * 2, 0.01), M.steel, i * GRID.w - X, -0.02, 0);
  for (let i = 0; i <= GRID.rows; i++) put(root, block(X * 2, 0.06, 0.1, 0.01), M.steel, 0, -0.022, i * GRID.d - Z);
  bake(root);
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(GRID.w - 0.14, 0.04, GRID.d - 0.14), new THREE.MeshBasicMaterial({ color: '#ffffff' }), GRID.count);
  panels.frustumCulled = false;
  root.add(panels);
  const o = new THREE.Object3D(), c = new THREE.Color(), list = Array.from({ length: GRID.count }, () => ({ who: '.', k: 0 }));
  list.forEach((_, i) => { const [x, z] = panelPos(i); o.position.set(x, -0.02, z); o.updateMatrix(); panels.setMatrixAt(i, o.matrix); panels.setColorAt(i, c.set('#10130f')); });
  let live = true;
  return {
    group: root, lamp: '#d8e4ff', deep: '#7a3cff',
    enter() { live = true; for (const p of list) { p.who = '.'; p.k = 0; } },
    update(s, t, dt, info) {
      const colour = (slot) => LAMPS[info.players?.find((p) => p.slot === +slot)?.look[0] ?? 4][1];
      list.forEach((p, i) => { const who = s?.owner[i] ?? '.'; if (who !== p.who) { p.who = who; p.k = 1; live = true; } });
      if (live) { // repaint only while something is changing; a panel flashes as it is taken
        live = false;
        list.forEach((p, i) => { p.k = Math.max(0, p.k - dt * 3); if (p.k > 0) live = true; if (p.who === '.') c.set('#10130f'); else c.set(colour(p.who)).multiplyScalar(0.42 + p.k * 1.1); panels.setColorAt(i, c); });
        panels.instanceColor.needsUpdate = true;
      }
      const crew = info.players || [];
      pool.forEach((l, i) => { const p = crew[i], a = p && info.people?.get(p.id); l.intensity = a && s ? 3 : 0; if (a) { l.color.set(LAMPS[p.look[0]][1]); l.position.set(a.x, 0.6, a.z); } });
      const late = !!s && info.phase === 'play' && s.t < 6;
      return { board: s && ['Panels held', String(Math.ceil(s.t)), s.t / s.len, late], ring: late, power: 0.75 };
    },
  };
});
