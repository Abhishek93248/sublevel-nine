// The shaft hall that every minigame is played in: walls, ceiling, lamps, fans, displays and the pit.
// It is built once and shared. Each game only adds its own floor and machinery, and the lights never
// change in number, so switching games needs no new shaders and costs no waiting.
import * as THREE from 'three';
import { CHAMBER, FLOOR } from '/shared/worlds.js';
import { M, decal } from '../materials.js';
import { bake, beam, block, bolt, cable, damp, fan, gauge, group, hoop, joint, lamp, pipe, put, screen, shadowSize, sign, tube, valve, warning } from '../parts.js';

const { PI } = Math, { x: X, z: Z, height: H } = CHAMBER;
export const DEEP = 20;
const PUFFS = 320;

function build() {
  const root = new THREE.Group(), still = group(root);

  // ---- concrete shell, cast in panels ----
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -Z + (i + 0.5) * (Z / 3);
      put(still, block(0.5, H / 2 - 0.03, Z / 3 - 0.035, 0.025), M.wall, s * (X + 0.25), H * 0.75, z);
      put(still, block(0.5, H / 2 - 0.03, Z / 3 - 0.035, 0.025), M.wall, s * (X + 0.25), H * 0.25, z);
      for (const y of [1, 2.4, 4.2, 5.6]) for (const d of [-1, 1]) put(still, tube(0.045, 0.045, 0.06, 10), M.black, s * (X - 0.005), y, z + d * 1.05, 0, 0, PI / 2);
    }
    put(still, block(0.5, DEEP, Z * 2 + 1), M.dark, s * (X + 0.27), -DEEP / 2, 0);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = -X + (i + 0.5) * (X / 2);
      if (!(s < 0 && (i === 1 || i === 2))) put(still, block(X / 2 - 0.035, H - 0.03, 0.5, 0.025), M.wall, x, H / 2, s * (Z + 0.25));
    }
    put(still, block(X * 2 + 1, DEEP, 0.5), M.dark, 0, -DEEP / 2, s * (Z + 0.27));
  }
  // lip where the shaft begins
  for (const s of [-1, 1]) {
    put(still, block(0.34, 0.3, Z * 2, 0.03), M.rust, s * (X - 0.12), -0.42, 0);
    put(still, block(X * 2, 0.3, 0.34, 0.03), M.rust, 0, -0.42, s * (Z - 0.12));
    for (let z = -Z + 0.6; z < Z; z += 1.2) bolt(still, s * (X - 0.3), -0.42, z, 0, PI / 2, 0.05);
    const w = sign(still, warning(), Z * 2, 0.3, s * (X - 0.006), 0.17, 0, -s * PI / 2);
    w.material = warning();
  }
  // shaft ribs and side pipes vanishing downwards
  for (let y = -2.6; y > -DEEP; y -= 3) {
    for (const s of [-1, 1]) { beam(still, Z * 2, 0.34, M.rust, s * (X - 0.15), y, 0, PI / 2); beam(still, X * 2, 0.34, M.rust, 0, y, s * (Z - 0.15), 0, 0, PI / 2); }
  }
  for (const [x, z, r] of [[-X + 0.35, -5.2, 0.16], [-X + 0.3, -4.7, 0.09], [X - 0.35, 3.4, 0.17], [X - 0.3, 4, 0.08], [X - 0.3, -7, 0.12]]) pipe(still, [[x, H, z], [x, -DEEP, z]], r, r > 0.12 ? M.green : M.rust, 2.6);

  // ---- ceiling: joists, ducts, lamps on a gantry ----
  put(still, block(X * 2 + 1, 0.4, Z * 2 + 1), M.dark, 0, H + 0.2, 0);
  for (let z = -Z + 1.2; z < Z; z += 2.4) beam(still, X * 2, 0.3, M.rust, 0, H - 0.2, z, 0, 0, PI / 2);
  for (const x of [-3.6, 3.6]) beam(still, Z * 2, 0.36, M.ochre, x, H - 0.62, 0, PI / 2);
  const duct = group(still, 0, H - 0.75, 0);
  for (let i = 0; i < 8; i++) { put(duct, block(1.25, 0.72, 2.3, 0.03), M.grey, 0, 0, -8.4 + i * 2.4); put(duct, block(1.36, 0.83, 0.09, 0.02), M.steel, 0, 0, -7.2 + i * 2.4); }
  for (const z of [-5, 0, 5]) for (let k = 0; k < 6; k++) put(duct, block(0.9, 0.012, 0.05, 0.004), M.black, 0, -0.365, z - 0.3 + k * 0.11);
  pipe(still, [[-5.3, H - 0.5, -Z], [-5.3, H - 0.5, 2.6], [-X + 0.3, H - 0.5, 2.6], [-X + 0.3, 1.1, 2.6], [-X + 0.3, 1.1, Z]], 0.13, M.red);
  pipe(still, [[5.6, H - 0.45, -Z], [5.6, H - 0.45, Z]], 0.1, M.rust);
  pipe(still, [[5.9, H - 0.45, -Z], [5.9, H - 0.45, Z]], 0.06, M.steel);
  for (let i = 0; i < 6; i++) cable(still, [-3.6 + (i % 2) * 7.2, H - 0.7, -8 + i * 2.7], [0.6 - (i % 2) * 1.2, H - 0.45, -6.8 + i * 2.7], 0.35 + (i % 3) * 0.14);

  // steel columns against the walls
  for (const s of [-1, 1]) for (const z of [-6.4, 0, 6.4]) {
    beam(still, H, 0.36, M.rust, s * (X - 0.2), H / 2, z, 0, PI / 2);
    put(still, block(0.5, 0.05, 0.5, 0.01), M.steel, s * (X - 0.24), 0.02, z);
    put(still, block(0.4, 0.5, 0.06), M.rust, s * (X - 0.3), H - 1, z + 0.1);
  }

  // ---- fans on the side walls ----
  const fans = [fan(still, -X + 0.22, 3.5, -3.2, PI / 2, 1.15, '#8a7a4a'), fan(still, X - 0.22, 3.5, 3.2, -PI / 2, 1.15, '#56705f'), fan(still, X - 0.22, 3.5, -3.2, -PI / 2, 1.15, '#8a7a4a')];
  valve(still, -X + 0.3, 1.1, 5.4, PI / 2);
  gauge(still, -X + 0.12, 1.75, 4.6, PI / 2, 0.16, 1.3);
  gauge(still, -X + 0.12, 1.75, 4.15, PI / 2, 0.12, -0.8);
  // control cabinets
  for (const [x, z, r] of [[X - 0.24, 0.95, -PI / 2], [-X + 0.24, -0.95, PI / 2]]) {
    const c = group(still, x, 1.25, z, r);
    put(c, block(1.1, 1.7, 0.42, 0.03), M.green);
    put(c, block(0.98, 1.55, 0.04, 0.015), M.green, 0, 0, 0.215);
    for (let i = 0; i < 4; i++) put(c, block(0.13, 0.13, 0.05, 0.02), i === 2 ? M.red : M.black, -0.3 + i * 0.2, 0.48, 0.25);
    for (let i = 0; i < 5; i++) put(c, block(0.7, 0.018, 0.02, 0.004), M.black, 0, -0.35 - i * 0.07, 0.235);
    put(c, block(0.06, 0.24, 0.07, 0.015), M.steel, 0.42, 0, 0.25);
    sign(c, decal('480 V', { size: 120, h: 160 }), 0.5, 0.16, 0, 0.18, 0.238);
    pipe(c, [[0.3, 0.85, 0], [0.3, 5, 0]], 0.04, M.steel, 1.4);
  }

  // ---- end wall: observation window and test display ----
  const end = group(still, 0, 0, -Z);
  put(end, block(X, 1.35, 0.5, 0.025), M.wall, 0, 0.67, -0.25);
  put(end, block(X, 0.62, 0.5, 0.025), M.wall, 0, H - 0.31, -0.25);
  for (const s of [-1, 1]) put(end, block(0.32, 4.7, 0.62, 0.03), M.rust, s * (X / 2 - 0.12), 3.68, -0.2);
  put(end, block(X, 0.22, 0.66, 0.03), M.rust, 0, 1.42, -0.18);
  put(end, block(X, 0.22, 0.66, 0.03), M.rust, 0, 3.35, -0.18);
  put(end, block(X, 0.22, 0.66, 0.03), M.rust, 0, 5.95, -0.18);
  for (const x of [-1.25, 1.25]) put(end, block(0.12, 1.8, 0.4), M.rust, x, 2.4, -0.2);
  for (let x = -3.4; x <= 3.4; x += 0.68) for (const y of [1.42, 3.35, 5.95]) bolt(end, x, y, 0.16, PI / 2, 0, 0.05);
  // room behind the glass: a desk, a chair, an amber lamp, nobody visible
  const booth = group(end, 0, 0, -0.4);
  put(booth, block(X, 0.1, 2.6), M.dark, 0, 1.35, -1.3);
  put(booth, block(X, 2.3, 0.1), tint(M.wall, '#8d7a55'), 0, 2.4, -2.6);
  put(booth, block(3, 0.08, 0.7), M.rust, 0.3, 1.92, -0.9);
  for (let i = 0; i < 3; i++) put(booth, block(0.5, 0.42, 0.4, 0.03), M.green, -0.7 + i * 0.72, 2.16, -1, 0, 0.12 * (i - 1));
  put(booth, block(0.5, 0.7, 0.08, 0.05), M.black, 1.75, 2.12, -1.6, 0, -0.5);
  const boothLight = new THREE.PointLight('#ff9d3f', 7, 6, 1.7);
  boothLight.position.set(-1.6, 3, -Z - 1.6);
  root.add(boothLight);
  const glass = put(end, new THREE.PlaneGeometry(X - 0.5, 1.75), new THREE.MeshPhysicalMaterial({ color: '#20261f', transparent: true, opacity: 0.32, roughness: 0.18, metalness: 0.2 }), 0, 2.4, -0.15);
  glass.userData.live = true;
  glass.castShadow = false;
  // display housings, one on each end wall
  const boards = [-1, 1].map((s) => {
    const b = group(still, 0, s < 0 ? 4.65 : 3.9, s * (Z - 0.1), s < 0 ? 0 : PI);
    put(b, block(4.7, 2.2, 0.3, 0.05), M.green, 0, 0, 0);
    for (const y of [-1, 1]) put(b, block(4.9, 0.14, 0.42, 0.03), M.rust, 0, y * 1.06, 0.02);
    for (const x of [-1, 1]) { put(b, block(0.14, 2.2, 0.42, 0.03), M.rust, x * 2.38, 0, 0.02); for (const y of [-1, 1]) bolt(b, x * 2.38, y * 1.06, 0.24, PI / 2, 0, 0.07); }
    put(b, block(4.44, 1.94, 0.03), M.black, 0, 0, 0.15);
    if (s > 0) for (const x of [-1.7, 1.7]) beam(b, 2.2, 0.16, M.rust, x, 1.9, -0.02);
    return screen(b, 4.3, 1.8, 0, 0, 0.17, 0, 768);
  });
  // far door
  const door = group(still, 0, 0, Z - 0.02, PI);
  put(door, block(2.6, 2.7, 0.18, 0.04), M.rust, 0, 1.35, 0);
  for (const s of [-1, 1]) { put(door, block(1.13, 2.45, 0.1, 0.03), M.ochre, s * 0.575, 1.27, 0.1); for (const y of [0.55, 1.95]) put(door, block(0.9, 0.09, 0.05, 0.015), M.steel, s * 0.575, y, 0.17); }
  sign(door, decal('09', { w: 256, h: 256, size: 220, color: '#1c1710' }), 1.1, 1.1, 0.02, 1.3, 0.158);
  sign(still, decal('SHAFT C\nSTAND CLEAR OF EDGE', { size: 78 }), 2.6, 1.3, -5.4, 2, Z - 0.004, PI);
  sign(still, decal('MAX LOAD 400', { size: 88, h: 128 }), 2.2, 0.55, X - 0.004, 1.5, -7.9, -PI / 2);
  sign(still, decal('48', { w: 256, h: 256, size: 220 }), 1.3, 1.3, -X + 0.004, 4.4, 8, PI / 2);
  bake(still);

  // ---- bottom of the shaft ----
  const pit = joint(root, 0, -DEEP + 2.5, 0), low = new THREE.MeshStandardMaterial({ color: '#0b0c0c', roughness: 0.8, fog: false });
  for (let i = 0; i < 6; i++) { const a = group(pit); a.rotation.y = (i / 6) * PI * 2; put(a, block(2.1, 0.12, 6, 0.03), low, 0, 0, 3.6, 0, 0, 0.45); }
  put(pit, tube(1.2, 1.4, 1, 24), low);
  const ember = put(root, new THREE.CircleGeometry(12, 40), new THREE.MeshBasicMaterial({ color: '#4a1206', fog: false }), 0, -DEEP + 0.6, 0, -PI / 2);
  ember.castShadow = false;

  // ---- lights ----
  const warm = '#ffc27a', bulbs = [];
  const spots = [[-3.6, -4.2], [3.6, 4.2]].map(([x, z]) => {
    const holder = group(root, x, H - 1.15, z);
    bulbs.push(lamp(holder, 0, 0, 0, warm, { wide: 0.34 }));
    put(holder, tube(0.03, 0.03, 0.5, 8), M.steel, 0, 0.5, 0);
    bake(holder);
    const l = new THREE.SpotLight(warm, 210, 26, 1.12, 0.75, 1.75);
    l.position.set(x, H - 1.15, z);
    l.target.position.set(x * 0.25, 0, z * 0.35);
    l.castShadow = true;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.03;
    l.shadow.radius = 4;
    l.shadow.camera.near = 0.6;
    root.add(l, l.target);
    const shaft = put(root, new THREE.ConeGeometry(4.2, H - 1, 40, 1, true).translate(0, -(H - 1) / 2, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } },
      vertexShader: 'varying vec3 n; varying vec3 v; varying float h; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-p.xyz); h = uv.y; gl_Position = projectionMatrix*p; }',
      fragmentShader: 'uniform float k; varying vec3 n; varying vec3 v; varying float h; void main(){ float e = pow(abs(dot(normalize(n),normalize(v))),2.2); gl_FragColor = vec4(vec3(1.,.72,.42)*e*pow(h,1.6)*.075*k,1.); }',
    }), x, H - 1.1, z);
    shaft.castShadow = shaft.receiveShadow = false;
    return { l, shaft };
  });
  const sky = new THREE.HemisphereLight('#8a978c', '#2a1c14', 0.62);
  root.add(sky);
  const deep = new THREE.PointLight('#ff4a1c', 60, 22, 1.4);
  deep.position.set(0, -DEEP + 5, 0);
  root.add(deep);
  const pool = Array.from({ length: 6 }, () => { const l = new THREE.PointLight('#37ff5a', 0, 5.5, 1.6); l.position.y = 0.55; root.add(l); return l; });
  const alarm = [-1, 1].map((s) => {
    const b = group(root, s * (X - 0.35), 5.2, s * 1.2);
    put(b, tube(0.13, 0.16, 0.12, 18), M.steel);
    const dome = put(b, new THREE.SphereGeometry(0.12, 16, 10), new THREE.MeshStandardMaterial({ color: '#2a0503', emissive: '#ff2a12', emissiveIntensity: 0.05 }), 0, 0.1, 0);
    const l = new THREE.PointLight('#ff2a12', 0, 14, 1.5);
    l.position.set(-s * 0.4, 0, 0);
    b.add(l);
    return { dome, l };
  });

  // ---- steam, sparks and smoke ----
  const dots = new THREE.BufferGeometry(), at = new Float32Array(PUFFS * 3), tone = new Float32Array(PUFFS * 3);
  dots.setAttribute('position', new THREE.BufferAttribute(at, 3));
  dots.setAttribute('color', new THREE.BufferAttribute(tone, 3));
  const soft = document.createElement('canvas');
  soft.width = soft.height = 64;
  const sg = soft.getContext('2d'), fade = sg.createRadialGradient(32, 32, 1, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
  sg.fillStyle = fade; sg.fillRect(0, 0, 64, 64);
  const cloud = new THREE.Points(dots, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(soft), size: 0.75, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  cloud.frustumCulled = cloud.visible = false;
  root.add(cloud);
  const puffs = Array.from({ length: PUFFS }, () => ({ life: 0, span: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, c: new THREE.Color() }));
  let nextPuff = 0;
  function puff(x, y, z, vx, vy, vz, span, color, k = 1) {
    const p = puffs[nextPuff++ % PUFFS];
    Object.assign(p, { x, y, z, vx, vy, vz, span, life: span });
    p.c.set(color).multiplyScalar(k);
    cloud.visible = true;
  }
  function drift(dt) {
    if (!cloud.visible) return;
    let any = false;
    puffs.forEach((p, i) => {
      p.life = Math.max(0, p.life - dt);
      if (p.life > 0) { any = true; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 1.5; p.vy *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; }
      const k = p.life / p.span;
      at[i * 3] = p.x; at[i * 3 + 1] = p.y; at[i * 3 + 2] = p.z;
      tone[i * 3] = p.c.r * k; tone[i * 3 + 1] = p.c.g * k; tone[i * 3 + 2] = p.c.b * k;
    });
    dots.attributes.position.needsUpdate = dots.attributes.color.needsUpdate = true;
    cloud.visible = any;
  }

  let power = 1;
  return {
    root, pool, puff, sets: [],
    mood({ lamp: tone = '#ffc27a', deep: glow = '#ff4a1c' }) {
      for (const { l } of spots) l.color.set(tone);
      for (const b of bulbs) b.material.emissive.set(tone);
      deep.color.set(glow);
      for (const l of pool) l.intensity = 0;
      for (const p of puffs) p.life = 0;
    },
    tune(tier) { sky.intensity = 0.62 * tier.fill; pool.forEach((l, i) => { l.visible = i < tier.pool; }); for (const { l } of spots) shadowSize(l, tier.shadow); },
    // now2: what the game wants from the room: { power, ring (alarm), board: [heading, big text, bar 0..1, alert, colour of the big text] }
    update(now2, now, dt, info) {
      const t = now / 1000;
      drift(dt);
      // the room browns out while the signs are lit, and nearly fails once they go dark
      const flick = Math.sin(t * 31) * Math.sin(t * 7.3) > 0.9 ? 0.6 : 1;
      power = damp(power, now2.power ?? 1, 8, dt);
      spots.forEach(({ l, shaft }, i) => { const k = power * (i ? flick : 1); l.intensity = 210 * k; shaft.material.uniforms.k.value = k; bulbs[i].material.emissiveIntensity = 3.2 * k; });
      const beat = now2.ring ? Math.max(0, Math.sin(t * 11)) : 0;
      for (const a of alarm) { a.dome.material.emissiveIntensity = 0.05 + beat * 5; a.l.intensity = beat * 26; }
      fans.forEach((f, i) => { f.spin.rotation.z += dt * (2.4 + i * 0.7) * (0.4 + power * 0.6); });
      pit.rotation.y += dt * 1.5;
      deep.intensity = 52 + Math.sin(t * 9) * 9;
      boothLight.intensity = 7 * (Math.sin(t * 23) * Math.sin(t * 5.1) > 0.95 ? 0.3 : 1);

      const [head, big, fill, alert = false, letter] = info.phase === 'intro' ? [info.title || '', info.left > 3.05 ? 'STAND BY' : String(Math.max(1, Math.ceil(info.left))), 1]
        : info.phase === 'end' || info.phase === 'final' ? ['Test complete', info.verdict || 'END', 1] : now2.board || ['Shaft C', 'IDLE', 0];
      const ink = alert ? '#ff4b2b' : '#59ff7c';
      for (const b of boards) b.show([head, big, Math.round(fill * 40), alert, letter, info.lamps?.join(), info.tally?.join()].join('|'), (g, w2, h2) => {
        g.fillStyle = ink; g.textBaseline = 'middle';
        g.font = '44px "B612 Mono", monospace'; g.textAlign = 'left'; g.fillText(head, 34, 46, w2 - 120 - (info.lamps?.length || 0) * 52);
        (info.lamps || []).forEach(([col, up], i) => { g.globalAlpha = up ? 1 : 0.2; g.fillStyle = col; g.beginPath(); g.arc(w2 - 44 - i * 52, 46, 17, 0, 7); g.fill(); g.globalAlpha = 1; if (info.tally) { g.fillStyle = '#040806'; g.textAlign = 'center'; g.font = '26px "B612 Mono", monospace'; g.fillText(String(info.tally[i]), w2 - 44 - i * 52, 48); } });
        g.fillStyle = ink; g.textAlign = 'center'; g.font = `${big.length > 5 ? 116 : 176}px "Saira Stencil One", Impact, sans-serif`; if (letter) g.fillStyle = letter; g.fillText(big, w2 / 2, h2 * 0.52, w2 - 60);
        g.fillStyle = g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(34, h2 - 52, w2 - 68, 26); g.fillRect(38, h2 - 48, (w2 - 76) * fill, 18);
      });
    },
  };
}

let hall = null;
// Turns make(hall) -> { group, update(s, t, dt, info) -> now2, lamp, deep } into a room.
export const inHall = (make) => () => {
  hall ??= build();
  const set = make(hall);
  set.group.visible = false;
  hall.root.add(set.group);
  hall.sets.push(set);
  return {
    group: hall.root, tune: hall.tune, puff: hall.puff,
    spectate: { pos: [X - 0.9, 5.3, Z - 1], look: [-0.8, -0.4, -1.6] },
    background: '#060807', fog: [11, 40],
    enter() { for (const s of hall.sets) s.group.visible = s === set; hall.mood(set); set.enter?.(); },
    event(e) { set.event?.(e); },
    update(s, now, dt, info) { const out = set.update(s, now / 1000, dt, info); hall.update(out, now, dt, info); return out; }, // out.hud and out.shake are for the player's own screen
  };
};
const tint = (m, color) => { const k = m.clone(); k.color.set(color); k.userData.metres = m.userData.metres; return k; };
