// Scrapfall: four round platforms over the shaft, a press above each, and junk that never stops arriving.
import * as THREE from 'three';
import { DISCS, DISC_R } from '/shared/games/scrapfall.js';
import { M } from '../materials.js';
import { bake, block, bolt, damp, group, hoop, joint, put, tube } from '../parts.js';
import { DEEP, inHall } from './hall.js';
import { burst, colorOf, glow, many, ticker } from './kit.js';

const { PI } = Math;

export const scrapfall = inHall(({ pool, puff }) => {
  const root = new THREE.Group();
  const discs = DISCS.map(([x, z]) => {
    const g = joint(root, x, 0, z), body = group(g);
    put(body, tube(DISC_R, DISC_R - 0.1, 0.24, 48), M.tread, 0, -0.12, 0);
    put(body, hoop(DISC_R - 0.05, 0.07, 56), M.ochre, 0, -0.02, 0, PI / 2);
    put(body, tube(0.5, 0.7, 0.7, 20), M.rust, 0, -0.55, 0);
    put(body, tube(0.3, 0.3, DEEP - 3, 16), M.steel, 0, -DEEP / 2 + 1, 0).castShadow = false;
    for (let i = 0; i < 12; i++) bolt(body, Math.cos(i * 0.5236) * 2.2, 0.01, Math.sin(i * 0.5236) * 2.2, 0, 0, 0.06);
    bake(body);
    const ring = put(g, hoop(DISC_R - 0.3, 0.035, 56), glow(), 0, 0.02, 0, PI / 2);
    ring.castShadow = false;
    const press = joint(root, x, 5.2, z);
    put(press, tube(DISC_R - 0.1, DISC_R - 0.1, 0.5, 40), M.steel);
    put(press, hoop(DISC_R - 0.12, 0.08, 48), M.red, 0, -0.2, 0, PI / 2);
    put(press, tube(0.35, 0.35, 5, 18), M.steel, 0, 2.6, 0);
    bake(press);
    return { x, z, g, ring, press, y: 0, v: 0 };
  });
  const kinds = [many(root, block(0.5, 0.5, 0.5, 0.03), M.ochre, 30), many(root, tube(0.24, 0.24, 0.52, 18), M.red, 30), many(root, hoop(0.24, 0.11, 18), M.rubber, 30)];
  const seen = new Map(), clock = ticker();
  let hit = 0;
  return {
    group: root, lamp: '#ffd9a0', deep: '#ff6a1c',
    enter() { seen.clear(); for (const d of discs) d.y = d.v = 0; },
    event(e) { if (e.e === 'boom') hit = 1; if (e.e === 'thud') burst(puff, e.x, 0.15, e.z, 5, 1.6, ['#b8a888'], 0.5, 0.3); },
    update(s, t, dt, info) {
      const left = clock(s, dt), press = s?.stage === 'press', late = s?.stage === 'load' && left < 3;
      hit = Math.max(0, hit - dt * 1.4);
      discs.forEach((d, i) => {
        const gone = s?.down.includes(i), doomed = s?.doomed.includes(i), p = info.players?.find((q) => q.slot === i);
        if (gone && info.phase !== 'intro') { d.v += 16 * dt; d.y = Math.max(-DEEP, d.y - d.v * dt); } else if (gone) d.y = -DEEP; else { d.v = 0; d.y = damp(d.y, 0, 8, dt); }
        d.g.visible = d.y > -DEEP + 1;
        d.g.position.y = d.y;
        const n = p ? s?.score?.[p.id] ?? 0 : 0;
        d.ring.material.color.set(doomed ? '#ff3b26' : p ? colorOf(info, i) : '#222222').multiplyScalar(doomed ? 1.5 + Math.sin(t * 30) : late ? 1.2 + Math.sin(t * 12) * 0.5 : 1);
        d.press.position.y = doomed && press && left < 0.45 ? damp(d.press.position.y, 0.5, 14, dt) : gone && hit > 0 ? d.press.position.y : damp(d.press.position.y, 5.2 - Math.min(1.6, n * 0.13), 3, dt);
      });
      for (const k of kinds) k.begin();
      const live = new Set();
      for (const [id, k, x, y, z, by] of s?.junk || []) {
        live.add(id);
        let j = seen.get(id);
        if (!j) seen.set(id, j = { x, y, z, r: id });
        const rate = by ? 30 : 20;
        j.x = damp(j.x, x, rate, dt); j.y = damp(j.y, y, rate, dt); j.z = damp(j.z, z, rate, dt);
        const a = by && info.people?.get(by), self = by === info.me, moving = Math.abs(j.y - 0.25) > 0.12 && !by;
        if (moving) j.r += dt * 7;
        const d = self ? 0.8 : 0.5;
        kinds[k].add(a ? a.x - Math.sin(a.yaw) * d : j.x, a ? a.y + (self ? 1.12 : 1.1) : j.y, a ? a.z - Math.cos(a.yaw) * d : j.z, { ry: a ? a.yaw : j.r, rx: k === 2 ? PI / 2 + (moving ? j.r : 0) : moving ? j.r : 0, s: self ? 0.62 : 1 });
      }
      for (const id of seen.keys()) if (!live.has(id)) seen.delete(id);
      for (const k of kinds) k.end();
      const mine = info.players?.find((p) => p.id === info.me), my = s?.score?.[info.me] ?? 0, top = s ? Math.max(0, ...Object.entries(s.score).filter(([id]) => info.people?.get(+id)?.alive).map((e) => e[1])) : 0;
      pool.forEach((p, i) => { const d = discs[i]; p.intensity = d && d.y > -1 ? 4 : 0; if (d) { p.color.copy(d.ring.material.color); p.position.set(d.x, 0.8, d.z); } });
      return { shake: hit, board: s && (press ? ['Too much scrap', 'CRUSH', 1, true] : ['Press drops in', left.toFixed(0), left / s.len, late]), ring: late || press, power: late || press ? 0.65 : 1, hud: mine && s && info.alive && { small: my && my >= top ? 'Yours is the fullest' : 'Scrap on your platform', big: String(my), tone: my && my >= top ? 'bad' : 'good' } };
    },
  };
});
