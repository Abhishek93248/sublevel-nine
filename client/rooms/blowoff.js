// Blow-off: a concrete floor crossed by grated steam lines.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { LANES, cellPos } from '/shared/games/blowoff.js';
import { M } from '../materials.js';
import { bake, block, damp, put } from '../parts.js';
import { inHall } from './hall.js';

const { x: X, z: Z } = CHAMBER, AMBER = new THREE.Color('#ff9a2e'), WHITE = new THREE.Color('#e8f4ff');

export const blowoff = inHall(({ pool, puff }) => {
  const root = new THREE.Group();
  put(root, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.16, 0);
  // grating along the middle of every line, with a steel frame
  for (let c = 0; c < 6; c++) { const [x] = cellPos(c, 0); put(root, block(0.5, 0.05, Z * 2, 0.01), M.steel, x, -0.018, 0); }
  for (let r = 0; r < 8; r++) { const [, z] = cellPos(0, r); put(root, block(X * 2, 0.05, 0.5, 0.01), M.steel, 0, -0.016, z); }
  for (let c = 0; c < 6; c++) for (let r = 0; r < 8; r++) { const [x, z] = cellPos(c, r); put(root, block(0.72, 0.06, 0.72, 0.02), M.rust, x, -0.012, z); for (let k = -2; k < 3; k++) put(root, block(0.52, 0.02, 0.05, 0.004), M.black, x, 0.016, z + k * 0.12); }
  bake(root);
  // glow over each line
  const lanes = [];
  for (const [list, n] of [['cols', 6], ['rows', 8]]) for (let i = 0; i < n; i++) {
    const col = list === 'cols', [x, z] = cellPos(col ? i : 0, col ? 0 : i);
    const m = put(root, new THREE.PlaneGeometry(col ? LANES.w - 0.06 : X * 2, col ? Z * 2 : LANES.d - 0.06), new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), col ? x : 0, 0.035 + (col ? 0 : 0.004), col ? 0 : z, -Math.PI / 2);
    m.castShadow = m.receiveShadow = false;
    m.visible = false;
    lanes.push({ list, i, col, x, z, m, k: 0 });
  }
  return {
    group: root, lamp: '#ffd9a0', deep: '#ff7a1c',
    update(s, t, dt, info) {
      const blast = s?.stage === 'blast', warn = s?.stage === 'warn', near = warn && s.t < 0.7;
      const lit = [];
      for (const l of lanes) {
        const on = (blast || warn) && s[l.list].includes(l.i);
        l.k = on ? (blast ? 0.6 : 0.42 + 0.2 * Math.sin(t * (near ? 34 : 13))) : damp(l.k, 0, 9, dt);
        l.m.visible = l.k > 0.01;
        l.m.material.opacity = l.k;
        l.m.material.color.copy(blast ? WHITE : AMBER);
        if (!on) continue;
        lit.push(l);
        const long = l.col ? Z : X, a = () => (Math.random() * 2 - 1) * long, side = () => (Math.random() - 0.5) * 0.7;
        const n = blast ? 2 : Math.random() < 0.25 ? 1 : 0;
        for (let k = 0; k < n; k++) puff(l.col ? l.x + side() : a(), 0.05, l.col ? a() : l.z + side(), side(), blast ? 5 + Math.random() * 5 : 1.2, side(), blast ? 0.75 : 0.5, '#cfe0e8', blast ? 0.55 : 0.18);
      }
      pool.forEach((p, i) => { const l = lit[i]; p.intensity = l ? (blast ? 9 : 4) : 0; if (l) { p.color.copy(blast ? WHITE : AMBER); p.position.set(l.col ? l.x : (info.eye?.x || 0), 0.7, l.col ? (info.eye?.z || 0) : l.z); } });
      const board = s && { rest: [`Vent ${s.cycle + 1}`, 'READY', 1], warn: [`Vent ${s.cycle}`, s.t.toFixed(1), s.t / s.len, near], blast: [`Vent ${s.cycle}`, 'BLOW-OFF', 1, true] }[s.stage];
      return { board, ring: blast || near, power: warn ? 0.6 : 1 };
    },
  };
});
