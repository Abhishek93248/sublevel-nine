// Colour call: four big lamps set in the floor, reshuffled before every call.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { COLOURS, PADS, PAD_R } from '/shared/games/colourcall.js';
import { M } from '../materials.js';
import { bake, block, bolt, hoop, put, tube } from '../parts.js';
import { inHall } from './hall.js';

const { PI } = Math, { x: X, z: Z } = CHAMBER;

export const colourcall = inHall(({ pool, puff }) => {
  const root = new THREE.Group();
  put(root, block(X * 2, 0.3, Z * 2, 0.02), M.floor, 0, -0.16, 0);
  put(root, tube(2.2, 2.2, 0.05, 48), M.tread, 0, -0.012, 0);
  put(root, hoop(2.2, 0.05, 56), M.ochre, 0, 0.01, 0, PI / 2);
  for (const [x, z] of PADS) { put(root, hoop(PAD_R + 0.08, 0.07, 56), M.steel, x, 0.02, z, PI / 2); for (let i = 0; i < 8; i++) bolt(root, x + Math.cos(i * 0.785) * (PAD_R + 0.3), 0.01, z + Math.sin(i * 0.785) * (PAD_R + 0.3), 0, 0, 0.05); }
  bake(root);
  const pads = PADS.map(([x, z]) => {
    const disc = put(root, new THREE.CircleGeometry(PAD_R, 48), new THREE.MeshBasicMaterial({ color: '#111111' }), x, 0.012, z, -PI / 2);
    const post = put(root, tube(0.09, 0.09, 2.6, 14), new THREE.MeshBasicMaterial({ color: '#111111' }), x + Math.sign(x) * 2.3, 1.3, z + Math.sign(z) * 2.3); // seen over people's heads
    disc.castShadow = post.castShadow = false;
    return { x, z, disc, post };
  });
  const c = new THREE.Color();
  let was = '';
  return {
    group: root, lamp: '#fff0d8', deep: '#ff4a1c',
    enter() { was = ''; },
    update(s, t) {
      pads.forEach((p, i) => {
        const win = s?.stage === 'score' && s.goal === i, k = !s ? 0.1 : s.stage === 'score' ? (win ? 1.1 + Math.sin(t * 20) * 0.4 : 0.12) : 0.8;
        c.set(COLOURS[s?.pads[i] ?? i][1]).multiplyScalar(k);
        p.disc.material.color.copy(c);
        p.post.material.color.copy(c);
        const l = pool[i];
        if (l) { l.color.set(COLOURS[s?.pads[i] ?? i][1]); l.intensity = k * 8; l.position.set(p.x, 0.9, p.z); }
        if (win && was !== 'score') for (let n = 0; n < 24; n++) { const a = Math.random() * PI * 2; puff(p.x + Math.cos(a) * PAD_R, 0.1, p.z + Math.sin(a) * PAD_R, 0, 2 + Math.random() * 2, 0, 0.7, COLOURS[s.pads[i]][1], 0.7); }
      });
      was = s?.stage;
      const board = s && (s.stage === 'call' ? [`Follow the ${s.rule}`, COLOURS[s.word][0], s.t / s.len, false, COLOURS[s.ink][1]] : [s.stage === 'score' ? 'Lives left' : `Call ${s.cycle + 1}`, s.stage === 'score' ? COLOURS[s.pads[s.goal]]?.[0] || 'DONE' : 'READY', 1]);
      return { board, power: s?.stage === 'call' ? 0.7 : 1 };
    },
  };
});
