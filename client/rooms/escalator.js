// Down escalator: four moving staircases running the wrong way, with a toothed drum at the bottom.
import * as THREE from 'three';
import { FOOT, LANES, RISE, TOP } from '/shared/games/escalator.js';
import { M } from '../materials.js';
import { bake, block, damp, group, joint, put, tube } from '../parts.js';
import { inHall } from './hall.js';
import { burst, colorOf, glow, many, nameIn } from './kit.js';

const { PI } = Math, RUN = FOOT - TOP, STEPS = 26, SLOPE = RISE / RUN;

export const escalator = inHall(({ pool, puff }) => {
  const root = new THREE.Group(), still = group(root), long = Math.hypot(RUN, RISE), tilt = Math.atan(SLOPE);
  put(still, block(15.2, 0.3, 19.2, 0.02), M.dark, 0, -1.2, 0);
  for (const x of [-7.2, -3.6, 0, 3.6, 7.2]) { put(still, block(0.5, 1.2, long + 1, 0.05), M.rust, x, RISE / 2 - 0.05, -0.1, tilt); put(still, block(0.3, 0.14, long + 1, 0.05), M.rubber, x, RISE / 2 + 0.62, -0.1, tilt); }
  put(still, block(15.2, 0.3, 3, 0.03), M.tread, 0, RISE - 0.2, TOP - 1.7);
  put(still, block(15.2, RISE, 0.3, 0.03), M.wall, 0, RISE / 2 - 0.4, TOP - 0.4);
  bake(still);
  const tread = many(root, block(3, 0.34, RUN / STEPS + 0.04, 0.02), M.tread, STEPS * 4 + 8), lip = many(root, block(3, 0.03, 0.05, 0.005), M.ochre, STEPS * 4 + 8, { shadow: false });
  const teeth = LANES.map((x) => { const d = joint(root, x, -0.25, FOOT + 0.75); put(d, tube(0.4, 0.4, 3, 18), M.steel, 0, 0, 0, 0, 0, PI / 2); for (let k = 0; k < 28; k++) { const a = k * 2.4; put(d, new THREE.ConeGeometry(0.1, 0.42, 5), M.red, -1.4 + k * 0.103, Math.cos(a) * 0.52, Math.sin(a) * 0.52, a); } bake(d); return d; });
  const lamps = LANES.map((x) => { const m = put(root, block(3, 0.1, 0.1, 0.02), glow(), x, RISE + 0.02, TOP - 0.2); m.castShadow = false; return m; });
  let roll = 0, slip = 0;
  const GLYPH = { U: '↑', D: '↓', L: '←', R: '→' };
  return {
    group: root, lamp: '#ffe2c0', deep: '#ff3a1c',
    event(e) { if (e.e === 'slip') slip = 0.35; if (e.e === 'out') for (const x of LANES) burst(puff, x, 0, FOOT + 0.5, 12, 4, ['#ff5a2a', '#ffd27a'], 0.6); },
    update(s, t, dt, info) {
      slip = Math.max(0, slip - dt);
      roll = (roll + dt * (s ? 1.1 + s.speed * 9 : 0.6)) % (RUN / STEPS);
      tread.begin(); lip.begin();
      for (const x of LANES) for (let i = 0; i < STEPS; i++) { const z = TOP + i * (RUN / STEPS) + roll, y = RISE * (1 - (z - TOP) / RUN); tread.add(x, y - 0.17, z); lip.add(x, y + 0.005, z + RUN / STEPS / 2); }
      tread.end(); lip.end();
      for (const d of teeth) d.rotation.x += dt * 8;
      LANES.forEach((_, i) => lamps[i].material.color.set(info.players?.some((p) => p.slot === i) ? colorOf(info, i) : '#1a1a1a'));
      pool.forEach((p, i) => { p.color.set('#ff4a1c'); p.intensity = i < 4 ? 7 : 0; p.position.set(LANES[[1, 2, 0, 3][i]] ?? 0, 0.4, FOOT + 0.4); });
      const me = info.me, h = s?.climb[me] ?? 0.5, list = s?.next[me], top = s && Object.entries(s.climb).filter(([id]) => info.people?.get(+id)?.alive).sort((a, b) => b[1] - a[1])[0];
      const hud = s && info.alive && info.phase === 'play' && list ? { big: GLYPH[list[0].at(-1)], color: s.stun[me] || slip ? '#6a5a50' : list[0].length > 1 ? '#ff4b2b' : '#59ff7c', next: list.slice(1).map((k) => [GLYPH[k.at(-1)], k.length > 1 ? '#ff4b2b' : '#59ff7c']), small: list[0].length > 1 ? 'Press the opposite' : `${(s.streak[me] || 0) % 9} of 9 in a row`, bar: h, tone: h < 0.25 ? 'bad' : 'good' } : null;
      return { shake: h < 0.2 && info.alive && s ? 0.3 : 0, board: s && ['In the lead', nameIn(info, +top?.[0]) || 'CLIMB', top?.[1] ?? 0, h < 0.2], ring: h < 0.2 && !!s, hud };
    },
  };
});
