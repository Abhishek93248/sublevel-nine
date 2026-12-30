// Blueprint: four blocks to knock into shape, and the drawing they are supposed to match.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { Blueprint, CUBE, TABLES, cellPos } from '/shared/games/blueprint.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, group, joint, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, colorOf, glow, many, ticker } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const blueprint = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  for (const [x, z] of TABLES) { put(still, block(1.3, 0.12, 1.3, 0.03), M.steel, x, 0.88, z); put(still, tube(0.3, 0.45, 0.82, 20), M.rust, x, 0.41, z); for (const a of [-1, 1]) for (const b of [-1, 1]) bolt(still, x + a * 0.58, 0.95, z + b * 0.58, 0, 0, 0.04); }
  put(still, tube(1.1, 1.3, 0.3, 32), M.green, 0, 0.15, 0); put(still, tube(0.12, 0.12, 1.2, 14), M.steel, 0, 0.8, 0);
  bake(still);
  const rims = TABLES.map(([x, z]) => { const m = glow(); for (const s of [-1, 1]) { put(root, block(1.32, 0.03, 0.03, 0.005), m, x, 0.945, z + s * 0.65).castShadow = false; put(root, block(0.03, 0.03, 1.32, 0.005), m, x + s * 0.65, 0.945, z).castShadow = false; } return m; });
  const stone = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), cubes = many(root, block(CUBE * 0.96, CUBE * 0.96, CUBE * 0.96, 0.02), stone, 27 * 4, { tinted: true });
  // the pattern floats over your own table and over the middle of the room
  const model = many(root, block(CUBE * 0.92, CUBE * 0.92, CUBE * 0.92, 0.02), glow(), 27 * 2, { shadow: false, tinted: true }), gap = many(root, new THREE.BoxGeometry(CUBE * 0.9, CUBE * 0.9, CUBE * 0.9), glow('#ffffff', { wireframe: true }), 27 * 2, { shadow: false, tinted: true });
  const clock = ticker(), fly = [];
  let crew = [];
  return {
    group: root, lamp: '#dfe8ff', deep: '#3a6cff',
    enter() { fly.length = 0; },
    event(e) { if (e.e !== 'chip') return; const p = crew.find((q) => q.id === e.id); if (!p) return; const [tx, tz] = TABLES[p.slot], [x, y, z] = cellPos(e.i); burst(puff, tx + x, y, tz + z, 12, 2.4, ['#d8ccb0', '#9a8f7c'], 0.5, 0.5); fly.push({ x: tx + x, y, z: tz + z, vx: x * 7, vy: 2.5, vz: z * 7, t: 0 }); },
    update(s, t, dt, info) {
      crew = info.players || [];
      const left = clock(s, dt), study = s?.stage === 'study', judge = s?.stage === 'judge', carve = s?.stage === 'carve', late = carve && left < 4, mine = crew.find((p) => p.id === info.me);
      let look = -1;
      if (mine && carve && info.alive && info.eye && info.look) look = Blueprint.target({ ...info.eye, slot: mine.slot, yaw: info.look.yaw, pitch: info.look.pitch }, s.cut[mine.id] || []);
      cubes.begin(); model.begin(); gap.begin();
      for (const p of crew) {
        const [tx, tz] = TABLES[p.slot], cut = s?.cut[p.id] || [], up = info.people?.get(p.id)?.alive;
        for (let i = 0; i < 27; i++) {
          const [x, y, z] = cellPos(i), wrong = judge && s.plan.includes(i) !== cut.includes(i);
          if (study && p === mine) continue; // the drawing stands where your block will be
          if (cut.includes(i)) { if (wrong) gap.add(tx + x, y, tz + z, { color: '#ff3b26', k: 1.5 }); continue; }
          cubes.add(tx + x, y, tz + z, { color: !up ? '#4a4642' : wrong ? '#ff3b26' : p === mine && i === look ? '#ffd23a' : (i + Math.floor(i / 9)) % 2 ? '#c9bda0' : '#b3a688' });
        }
        rims[p.slot].color.set(up ? colorOf(info, p.slot) : '#2a2a2a');
      }
      if (study) for (const [ox, oy, oz, k] of [[0, 1.4, 0, 1.5], ...(mine ? [[TABLES[mine.slot][0], 0.95, TABLES[mine.slot][1], 1]] : [])]) for (let i = 0; i < 27; i++) {
        const [x, y, z] = cellPos(i), a = [ox + x * k, oy + (y - 0.95) * k, oz + z * k]; // same way round as the block on your table
        if (s.plan.includes(i)) gap.add(...a, { s: k, color: '#ff5a2a', k: 1.4 }); else model.add(...a, { s: k, color: (i + Math.floor(i / 9)) % 2 ? '#7fb2ff' : '#16379a' });
      }
      for (const f of fly) { f.t += dt; f.vy -= 12 * dt; f.x += f.vx * dt; f.y = Math.max(0.17, f.y + f.vy * dt); f.z += f.vz * dt; if (f.y <= 0.17) f.vx = f.vz = 0; cubes.add(f.x, f.y, f.z, { rx: f.t * 6, s: Math.max(0.01, 1 - f.t * 0.6), color: '#a89c80' }); }
      while (fly[0]?.t > 1.6) fly.shift();
      cubes.end(); model.end(); gap.end();
      pool.forEach((p, i) => { const q = TABLES[i]; if (study && i === 0) { p.intensity = 12; p.color.set('#4a8dff'); p.position.set(mine ? TABLES[mine.slot][0] : 0, 2.6, mine ? TABLES[mine.slot][1] : 0); } else { p.intensity = q ? 5 : 0; p.color.set('#ffe6c0'); if (q) p.position.set(q[0], 2.7, q[1]); } });
      const done = s?.cut[info.me]?.length ?? 0;
      return { board: s && { study: ['Memorise', left.toFixed(1), left / s.len], carve: ['Copy it', String(Math.ceil(left)), left / s.len, late], judge: ['Inspection', 'CHECK', 1, true] }[s.stage], ring: late || judge, power: study ? 0.5 : 1, hud: s && info.alive ? (carve ? { small: 'Pieces knocked out', big: `${done} / ${s.need}`, tone: done > s.need ? 'bad' : 'good' } : judge ? { small: 'Mistakes', big: String(s.wrong[info.me] ?? 0), tone: s.wrong[info.me] ? 'bad' : 'good' } : { small: `${s.need} pieces are missing`, big: 'MEMORISE', color: '#6fa0ff' }) : null };
    },
  };
});
