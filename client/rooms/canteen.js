// Canteen: one long table, four plates of peas, and a supervisor behind a newspaper.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { PEAS, SEATS } from '/shared/games/canteen.js';
import { M } from '../materials.js';
import { bake, block, damp, group, joint, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, glow, many, tracers } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const canteen = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.16, 0);
  for (let x = -7; x <= 7; x += 2) for (let z = -9; z <= 9; z += 2) if (((x + z) / 2) % 2) put(still, block(1.98, 0.02, 1.98, 0.004), M.enamel, x, -0.006, z);
  put(still, block(9.8, 0.1, 1.1, 0.03), M.steel, 0, 1.02, 0.75);
  for (const x of [-4.6, -1.5, 1.5, 4.6]) put(still, block(0.12, 1, 0.8, 0.02), M.rust, x, 0.5, 0.75);
  for (const [x] of SEATS) { put(still, tube(0.33, 0.25, 0.05, 32), M.enamel, x, 1.1, 0.85); put(still, tube(0.05, 0.045, 0.13, 14), M.steel, x + 0.42, 1.14, 0.6); }
  // the supervisor's desk
  put(still, block(2.6, 0.12, 1.1, 0.03), M.rust, 0, 1.05, -4.1); put(still, block(2.5, 1, 0.08, 0.02), M.green, 0, 0.55, -3.62);
  put(still, tube(0.07, 0.07, 0.16, 14), M.enamel, 0.95, 1.18, -3.9);
  bake(still);
  // the supervisor: coat, cap, one lamp for an eye
  const boss = joint(root, 0, 0, -4.9), bb = group(boss);
  put(bb, block(0.95, 0.9, 0.5, 0.16), M.green, 0, 1.35, 0); put(bb, tube(0.12, 0.14, 0.16, 14), M.leather, 0, 1.87, 0);
  bake(bb);
  const head = joint(boss, 0, 2.08, 0), hb = group(head);
  put(hb, block(0.44, 0.46, 0.44, 0.12), M.enamel, 0, 0, 0); put(hb, tube(0.29, 0.31, 0.13, 24), M.black, 0, 0.27, 0); put(hb, block(0.5, 0.03, 0.3, 0.01), M.black, 0, 0.21, 0.24);
  bake(hb);
  const eyes = [-1, 1].map((s) => { const e = put(head, new THREE.CircleGeometry(0.075, 20), glow(), s * 0.11, 0.02, 0.226); e.castShadow = false; return e; });
  const paper = joint(root, 0, 1.75, -4.28), sheet = new THREE.MeshStandardMaterial({ color: '#cfc8ac', roughness: 0.95, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { put(paper, block(0.66, 0.9, 0.012, 0.004), sheet, s * 0.33, 0, 0.03, 0, s * -0.16); put(paper, block(0.13, 0.11, 0.1, 0.03), M.leather, s * 0.62, -0.2, 0.0); for (let k = 0; k < 7; k++) put(paper, block(0.5, k ? 0.018 : 0.09, 0.004, 0.001), M.black, s * 0.33, 0.33 - k * 0.1, 0.045, 0, s * -0.16); }
  bake(paper);
  const pea = many(root, new THREE.SphereGeometry(0.033, 10, 8), new THREE.MeshStandardMaterial({ color: '#6fbf2f', roughness: 0.5, emissive: '#2c5a10', emissiveIntensity: 0.5 }), PEAS * 4, { shadow: false });
  const forks = SEATS.map(([x]) => { const f = joint(root, x + 0.3, 1.16, 0.95), g = group(f); put(g, block(0.025, 0.012, 0.3, 0.004), M.steel, 0, 0, 0.12); for (const k of [-1, 0, 1]) put(g, block(0.007, 0.008, 0.1, 0.002), M.steel, k * 0.014, 0, -0.08); bake(g); return f; });
  const shots = tracers(root, '#fff2c0');
  let down = 0, wild = 0;
  return {
    group: root, lamp: '#fff0c8', deep: '#ff4a1c',
    enter() { down = 0; },
    event(e) { if (e.e === 'fire') { shots.fire(e.line); burst(puff, e.line[0], e.line[1], e.line[2], 16, 2.5, ['#ffe2a0', '#ff8a2a'], 0.4); burst(puff, e.line[3], 1.3, e.line[5], 16, 2.5, ['#c8b8a0'], 0.6, 0.4); } },
    update(s, t, dt, info) {
      shots.update(dt);
      const watch = s?.stage === 'watch', rustle = s?.stage === 'rustle';
      down = damp(down, watch ? 1 : 0, watch ? 22 : 7, dt);
      wild = damp(wild, rustle ? 1 : 0, 14, dt);
      paper.position.set(Math.sin(t * 47) * 0.03 * wild, 1.95 - down * 0.75 - wild * 0.12, -4.28);
      paper.rotation.set(-down * 1.1 + Math.sin(t * 39) * 0.07 * wild, 0, Math.sin(t * 31) * 0.06 * wild);
      head.rotation.set((1 - down) * 0.35, watch ? Math.sin(t * 2.3) * 0.5 : 0, 0);
      for (const e of eyes) e.material.color.set(watch ? '#ff3b1c' : '#3a2a14').multiplyScalar(watch ? 2.4 : 1);
      pea.begin();
      for (const p of info.players || []) {
        const [x] = SEATS[p.slot], n = (s?.score[p.id] ?? PEAS) - (s?.fork[p.id] ?? 0);
        for (let i = 0; i < n; i++) { const l = i < 20 ? 0 : i < 31 ? 1 : 2, a = i * 2.4, r = [0.24, 0.17, 0.09][l] * Math.sqrt(((i % 20) + 0.6) / 20); pea.add(x + Math.cos(a) * r, 1.15 + l * 0.05, 0.85 + Math.sin(a) * r); }
        const f = forks[p.slot], on = s?.fork[p.id], me = p.id === info.me;
        f.visible = true;
        f.position.set(damp(f.position.x, x + (on ? 0.12 : 0.36), 14, dt), damp(f.position.y, on ? 1.4 : 1.15, 14, dt), damp(f.position.z, on ? 1.12 : 0.95, 14, dt));
        for (let i = 0; i < (on || 0); i++) pea.add(f.position.x + (i - 0.5) * 0.05, f.position.y + 0.025, f.position.z - 0.1);
      }
      for (let i = 0; i < 4; i++) if (!info.players?.some((p) => p.slot === i)) forks[i].visible = false;
      pea.end();
      pool.forEach((p, i) => { p.intensity = i === 0 ? (watch ? 20 : 11) : i === 1 ? 4 : 0; p.color.set(i === 0 && watch ? '#ff3b1c' : '#ffe6b0'); if (i) p.position.set(0, 2.4, 1); else p.position.set(0, 2.9, -3.1); });
      const me = info.me, n = s?.score[me] ?? 0;
      return { board: s && { read: ['Supervisor', 'READING', 1 - s.noise, s.noise > 0.75], rustle: ['Supervisor', '. . .', 0.5], watch: ['Supervisor', 'WATCHING', 1, true] }[s.stage], power: watch ? 0.5 : 1, ring: watch, hud: s && info.alive ? { small: watch ? 'Do not touch anything' : n ? `${n} peas left. Noise:` : 'Clean plate', big: watch ? 'STOP' : s.fork[me] ? 'EAT' : n ? 'LOAD' : 'DONE', bar: watch ? 1 : s.noise, tone: watch || s.noise > 0.7 ? 'bad' : 'good' } : null };
    },
  };
});
