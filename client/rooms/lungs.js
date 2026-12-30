// Steam lungs: four stools, four masks, and a boiler with a gauge for each worker.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { STOOLS } from '/shared/games/lungs.js';
import { M } from '../materials.js';
import { bake, block, cable, damp, gauge, group, hoop, joint, pipe, put, tube, valve } from '../parts.js';
import { inHall } from './hall.js';
import { burst, colorOf, glow, ticker } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const lungs = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.tread, 0, -0.15, 0);
  // the boiler
  put(still, tube(1.5, 1.5, 9.4, 40), M.rust, 0, 2.3, -3.6, 0, 0, PI / 2);
  for (const x of [-4.6, -2.4, 0, 2.4, 4.6]) { put(still, hoop(1.53, 0.07, 48), M.steel, x, 2.3, -3.6, 0, PI / 2); put(still, block(0.4, 1, 1.4, 0.04), M.wall, x * 0.95, 0.4, -3.6); }
  for (const s of [-1, 1]) put(still, new THREE.SphereGeometry(1.5, 28, 18), M.rust, s * 4.7, 2.3, -3.6).scale.x = 0.35;
  pipe(still, [[-3, 3.6, -3.6], [-3, 5.6, -3.6], [3, 5.6, -3.6], [3, 3.6, -3.6]], 0.2, M.green);
  valve(still, 0, 3.4, -2.1, 0, 0.34);
  gauge(still, 1.1, 3.35, -2.2, 0, 0.22, -0.9); gauge(still, -1.1, 3.35, -2.2, 0, 0.22, 1.2);
  const seats = STOOLS.map(([x, z]) => {
    put(still, block(0.7, 1.05, 0.5, 0.05), M.green, x, 0.52, z - 1.1);
    cable(still, [x + 0.2, 1, z - 1.1], [x + 0.2, 1.4, -2.2], 0.5, 0.05);
    // a glass cylinder that shows how full the lungs are
    put(still, tube(0.24, 0.24, 0.06, 24), M.steel, x, 1.08, z - 1.1); put(still, tube(0.24, 0.24, 0.06, 24), M.steel, x, 2, z - 1.1);
    for (const a of [0.8, 2.4, 3.9, 5.5]) put(still, tube(0.014, 0.014, 0.9, 6), M.steel, x + Math.cos(a) * 0.21, 1.54, z - 1.1 + Math.sin(a) * 0.21);
    const fill = put(root, tube(0.16, 0.16, 1, 22), glow('#bfe8ff'), x, 1.5, z - 1.1), band = put(root, tube(0.225, 0.225, 1, 26, true), new THREE.MeshBasicMaterial({ color: '#59ff7c', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }), x, 1.5, z - 1.1);
    fill.castShadow = band.castShadow = false;
    return { x, z, fill, band, k: 0 };
  });
  bake(still);
  const clock = ticker();
  const out = (e, n, colors, info) => { const q = seats[e.slot ?? 0]; if (q) for (let i = 0; i < n; i++) puff(q.x + (i % 2 ? 0.42 : -0.42), 1.25, q.z - 1.3, (i % 2 ? 1 : -1) * (0.5 + Math.random()), 0.8 + Math.random() * 1.4, -0.6 - Math.random() * 1.5, 0.8, colors[i % colors.length], 0.12); };
  let crew = [];
  return {
    group: root, lamp: '#ffd9b0', deep: '#ff6a1c',
    event(e) { const slot = crew.find((p) => p.id === e.id)?.slot; if (slot === undefined) return; if (e.e === 'exhale') out({ slot }, 14, ['#dfeaf0']); if (e.e === 'perfect') out({ slot }, 34, ['#bfffd0', '#ffffff']); if (e.e === 'cough' || e.e === 'puffed') out({ slot }, e.e === 'cough' ? 26 : 8, ['#6a6058']); },
    update(s, t, dt, info) {
      crew = info.players || [];
      const left = clock(s, dt), late = s?.stage === 'breathe' && left < 5;
      seats.forEach((q, i) => {
        const p = crew.find((k) => k.slot === i), v = p ? s?.air[p.id] ?? 0 : 0, b = p && s?.band[p.id], bad = p && s?.choke[p.id] > 0;
        q.k = damp(q.k, v, 24, dt);
        q.fill.visible = q.k > 0.01; q.fill.scale.y = Math.max(0.01, q.k * 0.86); q.fill.position.y = 1.11 + q.k * 0.43;
        q.fill.material.color.set(bad ? '#ff3b26' : b && v >= b[0] && v <= b[1] ? '#59ff7c' : p ? colorOf(info, i) : '#444444');
        q.band.visible = !!b && !!info.people?.get(p.id)?.alive;
        if (b) { q.band.scale.y = (b[1] - b[0]) * 0.86; q.band.position.y = 1.11 + (b[0] + b[1]) * 0.43; }
      });
      pool.forEach((p, i) => { const q = seats[[1, 2, 0, 3][i]]; p.intensity = q ? 3 : 0; if (q) { p.color.copy(q.fill.material.color); p.position.set(q.x, 1.9, q.z - 0.7); } });
      if (Math.random() < 0.15) puff((Math.random() - 0.5) * 8, 3.8, -3, 0, 0.8, 0.3, 1, '#a8a098', 0.2);
      const me = info.me, a = s?.air[me] ?? 0, b = s?.band[me], bad = s?.choke[me] > 0, n = s?.score[me] ?? 0, low = s ? Math.min(...crew.filter((p) => info.people?.get(p.id)?.alive).map((p) => s.score[p.id])) : 0;
      return { board: s && (s.stage === 'count' ? ['Lung capacity', 'CHECK', 1, true] : [`Set ${s.cycle}`, String(Math.ceil(left)), left / s.len, late]), ring: late, hud: s && info.alive && s.stage === 'breathe' ? { small: bad ? 'Choking' : s.shake[me] > 0 ? 'Your gauge is shaking' : n === low ? 'You have the fewest breaths' : 'Breaths', big: String(n), bar: a, lo: b?.[0], hi: b?.[1], tone: bad || n === low ? 'bad' : 'good' } : null };
    },
  };
});
