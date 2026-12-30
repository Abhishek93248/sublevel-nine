// The ready room: lockers, a briefing table, and one lever per worker that opens the shutter.
import * as THREE from 'three';
import { LAMPS } from '/shared/looks.js';
import { LEVERS, READY } from '/shared/worlds.js';
import { M, decal, tinted } from '../materials.js';
import { bake, beam, block, bolt, cable, damp, fan, gauge, group, hoop, joint, lamp, pipe, put, screen, shadowSize, sign, tube, valve, warning } from '../parts.js';

const { PI } = Math, { x: X, z: Z, height: H } = READY;

export function readyRoom() {
  const root = new THREE.Group(), still = group(root);
  put(still, block(X * 2 + 1, 0.3, Z * 2 + 1), M.floor, 0, -0.15, 0);
  put(still, block(2.1, 0.03, Z * 2, 0.008), M.tread, 0, 0.012, 0);
  put(still, block(X * 2 + 1, 0.3, Z * 2 + 1), M.dark, 0, H + 0.15, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = -Z + (i + 0.5) * (Z / 2);
    put(still, block(0.4, 1.15, Z / 2 - 0.02, 0.02), M.green, s * (X + 0.2), 0.57, z); // painted dado
    put(still, block(0.4, H - 1.17, Z / 2 - 0.03, 0.02), M.wall, s * (X + 0.2), 1.17 + (H - 1.17) / 2, z);
    put(still, block(0.08, 0.07, Z / 2, 0.01), M.steel, s * (X - 0.01), 1.17, z);
  }
  for (let i = 0; i < 4; i++) {
    const x = -X + (i + 0.5) * (X / 2);
    put(still, block(X / 2 - 0.03, H, 0.4, 0.02), M.wall, x, H / 2, Z + 0.2);
    if (i === 0 || i === 3) put(still, block(X / 2 - 0.03, H, 0.4, 0.02), M.wall, x, H / 2, -Z - 0.2);
  }
  put(still, block(X, 0.75, 0.4, 0.02), M.wall, 0, H - 0.37, -Z - 0.2);
  for (const z of [-3.4, 0, 3.4]) { beam(still, X * 2, 0.24, M.rust, 0, H - 0.14, z, 0, 0, PI / 2); for (const s of [-1, 1]) beam(still, H, 0.24, M.rust, s * (X - 0.13), H / 2, z, 0, PI / 2); }

  // shutter door
  for (const s of [-1, 1]) { put(still, block(0.34, H - 0.6, 0.6, 0.03), M.rust, s * 2.12, (H - 0.6) / 2, -Z - 0.05); for (let y = 0.3; y < 2.8; y += 0.5) bolt(still, s * 2.12, y, -Z + 0.27, PI / 2, 0, 0.05); }
  put(still, block(4.6, 0.36, 0.62, 0.04), M.rust, 0, 2.8, -Z - 0.05);
  sign(still, warning(), 4.2, 0.22, 0, 2.8, -Z + 0.264);
  put(still, tube(0.24, 0.24, 4.2, 24), M.steel, 0, 3.12, -Z - 0.02, 0, 0, PI / 2);
  const shutter = joint(root, 0, 0, -Z - 0.08);
  for (let i = 0; i < 14; i++) put(shutter, block(3.96, 0.19, 0.12, 0.035), M.ochre, 0, 0.1 + i * 0.192, 0);
  put(shutter, block(3.96, 0.14, 0.2, 0.03), M.steel, 0, 0.07, 0.03);
  bake(shutter);
  sign(shutter, decal('SHAFT ACCESS', { size: 100, h: 128, color: '#e0d6b0' }), 2.9, 0.72, 0, 1.55, 0.085);
  put(still, new THREE.PlaneGeometry(5, 3), M.black, 0, 1.4, -Z - 0.9);

  // lockers along the back wall
  for (let i = 0; i < 5; i++) {
    const l = group(still, -2.9 + i * 0.62, 0, Z - 0.27, PI);
    put(l, block(0.58, 1.95, 0.5, 0.015), M.grey, 0, 1.02, 0);
    put(l, block(0.52, 1.82, 0.025, 0.01), i === 2 ? M.rust : M.grey, 0, 1.02, 0.25, 0, i === 3 ? 0.02 : 0);
    for (let k = 0; k < 4; k++) put(l, block(0.26, 0.014, 0.012, 0.003), M.black, 0, 1.72 - k * 0.05, 0.266);
    put(l, block(0.025, 0.14, 0.04, 0.008), M.steel, 0.19, 1.05, 0.275);
    sign(l, decal(String(i + 11), { w: 128, h: 128, size: 80 }), 0.15, 0.15, -0.14, 1.5, 0.268);
  }
  // hooks with spare overalls
  for (let i = 0; i < 3; i++) {
    const x = 1.3 + i * 0.55;
    put(still, tube(0.012, 0.012, 0.14, 8), M.steel, x, 1.95, Z - 0.07, PI / 2);
    put(still, new THREE.CapsuleGeometry(0.15, 0.75, 6, 12), tinted(M.cloth, ['#7d7355', '#39485c', '#87452a'][i]), x, 1.4, Z - 0.13).scale.set(1.15, 1, 0.45);
    for (const s of [-1, 1]) put(still, new THREE.CapsuleGeometry(0.055, 0.5, 4, 10), tinted(M.cloth, ['#7d7355', '#39485c', '#87452a'][i]), x + s * 0.2, 1.42, Z - 0.13, 0, 0, s * 0.1);
  }
  // table with a drawing and a lamp over it
  const desk = group(still, 0, 0, 0.2);
  put(desk, block(1.5, 0.06, 2.2, 0.02), M.steel, 0, 0.86, 0);
  put(desk, block(1.36, 0.1, 2.06), M.green, 0, 0.79, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) put(desk, block(0.08, 0.84, 0.08), M.rust, a * 0.66, 0.42, b * 1);
  put(desk, block(1.25, 0.03, 1.9), M.rust, 0, 0.25, 0);
  const plan = decal('', { w: 512, h: 700, back: '#20404a' }), pg = plan.map.image.getContext('2d');
  pg.strokeStyle = 'rgba(205,225,220,.75)'; pg.lineWidth = 2;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) { pg.strokeRect(96 + c * 54, 110 + r * 54, 48, 48); if ((r * 5 + c * 3) % 7 === 0) { pg.beginPath(); pg.arc(120 + c * 54, 134 + r * 54, 14, 0, 7); pg.stroke(); } }
  pg.fillStyle = 'rgba(205,225,220,.8)'; pg.font = '26px "B612 Mono", monospace'; pg.fillText('PLATE ARRAY 6 x 8', 96, 80); pg.fillText('SEE FOREMAN', 96, 600);
  sign(desk, plan, 0.78, 1.06, 0.12, 0.896, 0.1, 0, -PI / 2).rotation.z = 0.12;
  put(desk, tube(0.05, 0.045, 0.11, 18), M.enamel, -0.48, 0.945, 0.7);
  put(desk, hoop(0.035, 0.008, 14), M.enamel, -0.42, 0.95, 0.7);
  put(desk, block(0.34, 0.12, 0.2, 0.02), M.red, -0.42, 0.95, -0.65, 0, 0.3);
  put(desk, tube(0.03, 0.03, 0.26, 12), M.steel, 0.5, 0.92, -0.75, PI / 2, 0, 0.5);

  // pipes, fan, gauges
  pipe(still, [[-X + 0.25, H - 0.4, -Z], [-X + 0.25, H - 0.4, Z]], 0.11, M.red);
  pipe(still, [[-X + 0.5, H - 0.32, -Z], [-X + 0.5, H - 0.32, Z]], 0.06, M.steel);
  pipe(still, [[X - 0.28, H - 0.4, Z], [X - 0.28, H - 0.4, -3], [X - 0.28, 0, -3]], 0.13, M.green);
  valve(still, X - 0.16, 1.5, -3, -PI / 2, 0.17);
  gauge(still, X - 0.04, 1.75, -4.1, -PI / 2, 0.15, 0.9);
  gauge(still, X - 0.04, 1.75, -4.5, -PI / 2, 0.1, -1.2);
  const vent = fan(still, X - 0.16, 2.45, 3.6 + 0.35, -PI / 2, 0.55, '#6d5c37');
  for (let i = 0; i < 4; i++) cable(still, [-X + 0.3, H - 0.25, -4 + i * 2.2], [X - 0.4, H - 0.2, -3.2 + i * 2.1], 0.22 + (i % 2) * 0.13);
  sign(still, decal('SUBLEVEL', { size: 118, h: 160 }), 2, 0.62, -X + 0.004, 2.35, 3.9 - 0.2, PI / 2);
  sign(still, decal('9', { w: 256, h: 256, size: 250 }), 1, 1, -X + 0.004, 1.75, 3.7, PI / 2);

  // wall monitor
  const box = group(still, 3.2, 1.95, -Z + 0.2);
  put(box, block(1.75, 1.2, 0.5, 0.06), M.grey);
  put(box, block(1.58, 1.03, 0.06, 0.03), M.black, 0, 0, 0.24);
  for (const x of [-0.6, 0.6]) beam(box, 1.1, 0.1, M.rust, x, 1.1, -0.05);
  const monitor = screen(box, 1.46, 0.92, 0, 0, 0.275, 0, 640);

  // lever stations
  const extras = []; // small lights that low detail does without
  const levers = LEVERS.map(([x, z], i) => {
    const g = group(still, x - Math.sign(x) * 0.02, 1.2, z, x < 0 ? PI / 2 : -PI / 2);
    put(g, block(0.62, 0.95, 0.12, 0.03), M.ochre, 0, 0, 0.05);
    put(g, block(0.16, 0.6, 0.06, 0.01), M.black, 0, -0.06, 0.1);
    for (const a of [-1, 1]) for (const b of [-1, 1]) bolt(g, a * 0.25, b * 0.41, 0.115, PI / 2, 0, 0.03);
    pipe(g, [[0, 0.45, 0.03], [0, 2.2, 0.03]], 0.035, M.steel, 0.9);
    const arm = joint(g, 0, -0.06, 0.1);
    put(arm, tube(0.07, 0.07, 0.15, 16), M.steel, 0, 0, 0, 0, 0, PI / 2);
    put(arm, tube(0.022, 0.026, 0.42, 12), M.steel, 0, 0, 0.21, PI / 2);
    put(arm, tube(0.038, 0.034, 0.17, 14), M.red, 0, 0, 0.47, PI / 2);
    bake(arm);
    const bulb = put(g, new THREE.SphereGeometry(0.055, 16, 10), new THREE.MeshStandardMaterial({ color: '#1a1a16', emissive: '#ff3a1c', emissiveIntensity: 2 }), 0.2, 0.33, 0.13);
    bulb.userData.live = true;
    const plate = screen(g, 0.34, 0.1, -0.06, 0.33, 0.118, 0, 256);
    const hood = group(g, 0, 0.72, 0.16);
    put(hood, tube(0.05, 0.13, 0.12, 18, true), M.steel, 0, 0, 0);
    const spot = new THREE.PointLight('#ffc98a', 1.5, 3, 1.6);
    spot.position.set(x - Math.sign(x) * 0.45, 1.85, z);
    root.add(spot);
    extras.push(spot);
    return { arm, bulb, plate, angle: 0.75 };
  });
  bake(still);

  const bulbs = [[0, 0.2], [0, -3.7]].map(([x, z], i) => {
    const holder = group(root, x, 2.55, z);
    const b = lamp(holder, 0, 0, 0, '#ffc27a', { wide: 0.27 });
    put(holder, tube(0.012, 0.012, 0.8, 6), M.rubber, 0, 0.6, 0);
    bake(holder);
    const l = new THREE.SpotLight('#ffc27a', i ? 34 : 50, 13, 1.25, 0.8, 1.7);
    l.position.set(x, 2.5, z);
    l.target.position.set(x, 0, z);
    l.castShadow = true;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.02;
    l.shadow.radius = 4;
    l.shadow.camera.near = 0.35;
    root.add(l, l.target);
    return { b, l, base: l.intensity, holder };
  });
  const sky = new THREE.HemisphereLight('#8d9a8c', '#33261c', 0.7);
  root.add(sky);
  const fill = new THREE.PointLight('#5c8f78', 5, 9, 1.6);
  fill.position.set(3, 2.2, -4);
  root.add(fill);

  return {
    group: root, background: '#070908', fog: [8, 30],
    tune(tier) { sky.intensity = 0.7 * tier.fill; for (const l of extras) l.visible = tier.lamps > 0; for (const { l } of bulbs) shadowSize(l, tier.shadow); },
    spectate: { pos: [3.7, 2.7, 4.5], look: [-1, 0.8, -2] },
    menu: { pos: [2.05, 1.72, 3.9], look: [-1.05, 1.25, -1.6] },
    update(s, now, dt, info) {
      const t = now / 1000, open = info.phase === 'launch' ? Math.min(1, Math.max(0, (3.2 - info.left - 0.4) / 2.2)) : 0;
      shutter.position.y = damp(shutter.position.y, open * 2.5, 12, dt);
      vent.spin.rotation.z += dt * 3;
      bulbs.forEach(({ b, l, base, holder }, i) => { const k = Math.sin(t * 29 + i) * Math.sin(t * 6.1) > 0.94 ? 0.5 : 1; l.intensity = base * k; b.material.emissiveIntensity = 3 * k; holder.rotation.z = Math.sin(t * 0.8 + i) * 0.02; });
      const players = info.players || [];
      levers.forEach((v, i) => {
        const p = players.find((q) => q.slot === i);
        v.angle = damp(v.angle, p?.ready ? 0.75 : -0.75, 13, dt);
        v.arm.rotation.x = v.angle;
        v.bulb.material.emissive.set(p ? (p.ready ? '#37ff5a' : '#ff3a1c') : '#000000');
        v.plate.show(p ? p.name + p.id : '-', (g, w, h) => { g.fillStyle = p ? LAMPS[p.look[0]][1] : '#3f4a42'; g.font = '40px "B612 Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p ? p.name : 'VACANT', w / 2, h / 2, w - 12); });
      });
      monitor.show([info.code, info.solo, info.phase, players.map((p) => p.name + p.ready).join()].join('|'), (g, w, h) => {
        g.fillStyle = '#59ff7c'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.font = '34px "B612 Mono", monospace'; g.fillText(info.solo ? 'Solo shift' : 'Room code', 34, 42);
        g.font = '104px "Saira Stencil One", Impact, sans-serif'; g.fillText(info.phase === 'launch' ? 'GO TO SHAFT' : info.solo ? 'PULL LEVER' : info.code || '----', 32, 122, w - 64);
        g.font = '32px "B612 Mono", monospace';
        for (let i = 0; i < 4; i++) { const p = players.find((q) => q.slot === i); g.fillStyle = p ? (p.ready ? '#59ff7c' : '#ff8a5c') : '#38503f'; g.fillText(p ? `${p.name.padEnd(13)}${p.ready ? 'ready' : 'waiting'}` : 'vacant', 34, 212 + i * 46); }
      });
    },
  };
}
