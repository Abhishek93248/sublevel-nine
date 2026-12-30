// Assembly line: four workbenches, stacks to hide behind, and gun parts all over the floor.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { BENCHES, PARTS, STACKS } from '/shared/games/assembly.js';
import { M } from '../materials.js';
import { bake, block, group, hoop, joint, put, screen, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, carry, colorOf, glow, haze, many, nameIn, tracers } from './kit.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER, TINT = ['#7ab8ff', '#59ff7c', '#ffb03a', '#ff5a4a'];
// Each part of the gun, where it sits on it (muzzle along -z).
function piece(k, g) {
  if (k === 0) { put(g, tube(0.045, 0.045, 0.62, 14), M.steel, 0, 0, 0, PI / 2); put(g, tube(0.07, 0.07, 0.1, 14), M.black, 0, 0, -0.3, PI / 2); }
  if (k === 1) for (let i = 0; i < 6; i++) put(g, hoop(0.08, 0.018, 16), M.steel, 0, 0, -0.15 + i * 0.06);
  if (k === 2) { put(g, block(0.09, 0.32, 0.14, 0.03), M.leather, 0, -0.04, 0, 0.25); put(g, block(0.1, 0.08, 0.3, 0.02), M.black, 0, 0.13, -0.04); }
  if (k === 3) { put(g, tube(0.17, 0.17, 0.12, 20), M.red, 0, 0, 0, 0, 0, PI / 2); put(g, tube(0.05, 0.05, 0.16, 12), M.steel, 0, 0, 0, 0, 0, PI / 2); }
  return g;
}
const FIT = [[0, 0.05, -0.38], [0, 0.05, 0.02], [0, -0.1, 0.22], [0, -0.12, -0.08]];

export const assembly = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.15, 0);
  for (const [x, z, hx, hz, h] of STACKS) { const n = h > 2 ? 3 : 1; for (let i = 0; i < n; i++) put(still, block(hx * 2 - (i % 2) * 0.12, h / n - 0.02, hz * 2 - (i % 2) * 0.12, 0.05), [M.green, M.rust, M.ochre][(i + (n > 1 ? 0 : 1)) % 3], x, (i + 0.5) * (h / n), z, 0, (i % 2) * 0.05); }
  const lamps = [], boards = BENCHES.map(([x, z], i) => {
    const f = x > 0 ? -1 : 1, g = group(still, x, 0, z);
    put(g, block(1.4, 0.1, 2.1, 0.02), M.rust, 0, 0.92, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) put(g, block(0.1, 0.9, 0.1, 0.02), M.steel, a * 0.6, 0.45, b * 0.95);
    put(g, block(0.12, 1.5, 2.1, 0.02), M.green, -f * 0.62, 1.7, 0);
    const l = put(root, block(0.06, 0.06, 2.1, 0.01), glow(), x + f * 0.72, 0.92, z);
    l.castShadow = false;
    lamps.push(l);
    return screen(root, 1.5, 0.75, x - f * 0.54, 1.95, z, f * PI / 2, 256);
  });
  bake(still);
  const floor = [0, 1, 2, 3].map((k) => { const g = piece(k, group(new THREE.Group())); bake(g); return g.children.map((m) => many(root, m.geometry, m.material, 8)); });
  const mark = many(root, new THREE.CylinderGeometry(0.34, 0.34, 0.5, 24, 1, true), haze('#ffffff', 0.35), 32, { shadow: false, tinted: true });
  const hands = [0, 1, 2, 3].map(() => PARTS.map((_, k) => { const j = joint(root); piece(k, j); bake(j); j.visible = false; return j; }));
  const guns = [0, 1, 2, 3].map(() => { const j = joint(root), b = group(j); FIT.forEach((p, k) => piece(k, group(b, ...p))); put(b, block(0.11, 0.13, 0.46, 0.02), M.black, 0, 0.05, 0.1); bake(b); j.visible = false; return j; });
  const built = BENCHES.map(([x, z]) => PARTS.map((_, k) => { const j = joint(root, x + FIT[k][2] * 0, 1.08 + FIT[k][1], z + FIT[k][2] * 1.3); piece(k, j); bake(j); j.visible = false; return j; }));
  const shots = tracers(root);
  return {
    group: root, lamp: '#ffd9a0', deep: '#ff5a1c',
    enter() { for (const j of [...hands.flat(), ...guns, ...built.flat()]) j.visible = false; },
    event(e) { if (e.e === 'fire') { shots.fire(e.line); burst(puff, e.line[3], e.line[4], e.line[5], 14, 3.5, ['#ffd27a', '#ff8a2a'], 0.4); } },
    update(s, t, dt, info) {
      shots.update(dt);
      for (const k of floor.flat()) k.begin();
      mark.begin();
      const me = info.me, want = s && s.need[me] ? s.need[me][s.built[me]] : -1;
      for (const [k, x, z] of s?.parts || []) { for (const m of floor[k]) m.add(x, 0.3 + Math.sin(t * 2 + x) * 0.05, z, { ry: t * 1.2 + x }); mark.add(x, 0.25, z, { color: TINT[k], k: k === want ? 1.4 : 0.25 }); }
      for (const k of floor.flat()) k.end();
      mark.end();
      for (let i = 0; i < 4; i++) {
        const p = info.players?.find((q) => q.slot === i), up = p && info.people?.get(p.id)?.alive, c = p ? s?.carry[p.id] : undefined, armed = up && s?.nails[p.id];
        hands[i].forEach((j, k) => { j.visible = false; if (up && c === k) carry(j, info, p.id, { out: 0.5, up: 1.15, self: { out: 0.7, up: 1.32, side: 0.24, scale: 0.7 } }); });
        guns[i].visible = false;
        if (armed) carry(guns[i], info, p.id, { out: 0.5, up: 1.25, side: 0.16, self: { out: 0.55, up: 1.4, side: 0.2, scale: 0.75 } });
        built[i].forEach((j, k) => { j.visible = !!(up && !armed && s.need[p.id]?.slice(0, s.built[p.id]).includes(k)); });
        const n = p && s?.need[p.id]?.[s.built[p.id]], color = p ? colorOf(info, i) : '#222222';
        lamps[i].material.color.set(color);
        boards[i].show([p?.id, up, n, armed, color].join(), (g, w, h) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = '22px "B612 Mono", monospace'; g.fillText(p ? p.name.toUpperCase() : 'CLOSED', w / 2, 24, w - 20); if (!up || !s) return; g.fillStyle = armed ? '#ff4b2b' : TINT[n] || '#59ff7c'; g.font = '56px "Saira Stencil One", Impact, sans-serif'; g.fillText(armed ? 'ARMED' : PARTS[n] || '', w / 2, h * 0.62, w - 20); });
      }
      const gunman = info.players?.find((p) => s?.nails[p.id] && info.people?.get(p.id)?.alive), g = gunman && info.people.get(gunman.id), my = s?.built[me] ?? 0;
      pool.forEach((p, i) => { const b = BENCHES[i]; p.intensity = b && s ? 4 : 0; if (b) { p.color.copy(lamps[i].material.color); p.position.set(b[0] * 0.85, 1.7, b[1]); } if (g && i === 0) { p.intensity = 8; p.color.set('#ff3b26'); p.position.set(g.x, 1.9, g.z); } });
      return { board: s && (gunman ? ['Armed', nameIn(info, gunman.id), 1, true] : ['Build yours first', String(Math.ceil(s.t)), s.t / s.len]), ring: !!gunman, power: gunman ? 0.65 : 1, hud: s && info.alive && !s.nails[me] && want >= 0 ? { small: `Part ${my + 1} of 4`, big: PARTS[want], color: TINT[want] } : null };
    },
  };
});
