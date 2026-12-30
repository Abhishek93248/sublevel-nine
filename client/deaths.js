// What happens to a worker who loses: the gun that drops from the ceiling, or whatever the game does to them.
// It only needs the server's word on who, where and how; everything after that is acted out here.
import * as THREE from 'three';
import { CHAMBER } from '/shared/worlds.js';
import { M } from './materials.js';
import { bake, block, group, hoop, joint, put, tube } from './parts.js';
import { burst, glow, haze, many } from './rooms/kit.js';

const { PI } = Math, UP = new THREE.Vector3(0, 1, 0);
export const LEAD = 1.15; // seconds between the gun coming down and the shot
const ease = (k) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
const DROPS = 110, GUNS = 3, STAINS = 8;
// How each death moves. fling: [speed, lift, extra turns]; held: seconds on their feet before they go down;
// dark: when your own view goes black; blood: how much; sink: pulled down through the floor
const KINDS = {
  shot: { lead: LEAD, dark: 1.5, blood: 26, spark: ['#ffe2a0', '#ff8a2a'] },
  gunned: { fling: [2.2, 4, 0], dark: 1.4, blood: 26, spark: ['#ffe2a0', '#ff8a2a'] },
  blast: { fling: [4.5, 7.5, 1], dark: 1.5, blood: 40, spark: ['#ff7a1c', '#ffe0a0', '#6a5a4a'] },
  hit: { fling: [15, 5, 1], dark: 1.1, blood: 34 },
  slash: { fling: [6, 4.5, 0], dark: 1.3, blood: 44, spark: ['#ffd27a'] },
  crush: { dark: 0.35, blood: 44 },
  grind: { sink: 1.1, dark: 0.95, blood: 0, spray: 1.1 },
  poison: { held: 1.5, dark: 2.4, blood: 0, fumes: ['#8dff3a', '#d8ffa0'], stain: '#6dff3a' },
  choke: { held: 1.5, dark: 2.4, blood: 0, fumes: ['#dfeaf0', '#9fb0b8'], stain: '#8fb4d8' },
  burn: { held: 1.15, dark: 1.9, blood: 0, flames: 2.6, stain: '#ff7a1c' },
  fall: { dark: 0.72, blood: 0 },
};

export class Deaths {
  // cue(name, death): tells the page to make a sound, or that your view has gone dark
  constructor(scene, cue) {
    Object.assign(this, { cue, list: new Map(), flash: 0 });
    const root = this.root = new THREE.Group();
    scene.add(root);
    this.guns = Array.from({ length: GUNS }, () => sentry(root));
    this.blood = many(root, new THREE.IcosahedronGeometry(0.032, 1), new THREE.MeshStandardMaterial({ color: '#5a0505', roughness: 0.25 }), DROPS, { shadow: false });
    this.drops = Array.from({ length: DROPS }, () => ({ life: 0 }));
    this.nextDrop = 0;
    const shape = new THREE.Shape(), n = 26;
    for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 2, r = 1 + Math.sin(a * 3) * 0.13 + Math.sin(a * 7 + 1) * 0.1 + Math.sin(a * 11) * 0.05; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const flat = new THREE.ShapeGeometry(shape), wet = new THREE.MeshStandardMaterial({ color: '#2e0303', roughness: 0.18 });
    this.stains = Array.from({ length: STAINS }, () => { const m = put(root, flat, wet, 0, 0, 0, -PI / 2, 0, 0); m.castShadow = m.visible = false; return m; });
    this.nextStain = 0;
  }

  get(id) { return this.list.get(id); }
  // Still worth watching: the results wait for this.
  get busy() { return [...this.list.values()].some((d) => d.t < Math.max(1.1, d.kind.held || 0, d.mine ? d.kind.dark + 0.9 : 0) + 0.35); }

  clear(people) {
    for (const [id, d] of this.list) { const b = people.get(id)?.body; if (b) { b.root.rotation.set(0, 0, 0); b.root.scale.setScalar(1); b.revive(); } if (d.gun) d.gun.busy = false; }
    this.list.clear();
    for (const g of this.guns) { g.busy = false; g.root.visible = false; }
    for (const s of this.stains) s.visible = false;
    for (const p of this.drops) p.life = 0;
    this.flash = 0;
  }

  // ev: the server's message. at: where the worker is drawn now. world: what a body can lie on or run into.
  start(ev, at, mine, world) {
    const kind = KINDS[ev.how] || KINDS.shot, yaw = at?.yaw ?? ev.yaw ?? 0;
    const d = { id: ev.id, ev, how: KINDS[ev.how] ? ev.how : 'shot', kind, mine, world, yaw, t: -(kind.lead || 0) - (ev.wait || 0), x: ev.x, y: ev.y, z: ev.z, base: ev.y, vy: 0, turn: 0, lean: 0, ox: (at?.x ?? ev.x) - ev.x, oz: (at?.z ?? ev.z) - ev.z, q: new THREE.Quaternion(), scale: 1 };
    if (Math.hypot(d.ox, d.oz) > 2) d.ox = d.oz = 0;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (kind.lead) {
      d.gun = this.guns.find((g) => !g.busy);
      if (d.gun) { // in front of them, or wherever there is room for it
        d.gun.busy = true;
        const spot = [0, 0.8, -0.8, PI].map((a) => { const c = Math.cos(a), s = Math.sin(a); return [d.x + (fx * c - fz * s) * 1.95, d.z + (fx * s + fz * c) * 1.95]; }).find(([x, z]) => Math.abs(x) < 6.9 && Math.abs(z) < 8.9) || [d.x * 0.7, d.z * 0.7];
        [d.gx, d.gz] = spot;
        d.fired = 0;
      }
    }
    const [wx, wz] = ev.dx || ev.dz ? [ev.dx, ev.dz] : d.gun ? unit(d.x - d.gx, d.z - d.gz) : ev.how === 'poison' || ev.how === 'choke' ? [fx, fz] : [-fx, -fz];
    [d.dx, d.dz] = this.way(d, wx, wz);
    if (kind.fling) d.fly = { vx: wx * kind.fling[0], vz: wz * kind.fling[0], vy: kind.fling[1], air: (2 * kind.fling[1]) / 18 };
    if (d.how === 'fall') d.vy = -12;
    this.list.set(ev.id, d);
    if (kind.lead && !ev.wait) this.cue('sentry', d);
    return d;
  }

  // The direction closest to the one wanted that leaves room to lie down.
  way(d, x, z) {
    for (const a of [0, 0.7, -0.7, 1.57, -1.57, 2.3, -2.3, PI]) {
      const c = Math.cos(a), s = Math.sin(a), dx = x * c - z * s, dz = x * s + z * c;
      if ([0.9, 1.75].every((r) => { const px = d.x + dx * r, pz = d.z + dz * r; return Math.abs(px) < CHAMBER.x - 0.15 && Math.abs(pz) < CHAMBER.z - 0.15 && !d.world.boxes.some(([bx, bz, hx, hz]) => Math.abs(px - bx) < hx + 0.2 && Math.abs(pz - bz) < hz + 0.2); })) return [dx, dz];
    }
    return [x, z];
  }
  floor(d) { return d.ev.ground && d.base > 0.05 ? d.base : d.world.floor(d.x, d.z); }

  spill(x, y, z, n, speed, dx = 0, dz = 0) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * speed; Object.assign(this.drops[this.nextDrop++ % DROPS], { life: 1.6 + Math.random(), x, y, z, vx: Math.cos(a) * u + dx * speed * Math.random(), vy: (Math.random() * 0.9 + 0.1) * speed, vz: Math.sin(a) * u + dz * speed * Math.random(), s: 0.5 + Math.random() * 1.1, down: false }); }
  }
  pool(x, y, z, size) { const s = this.stains[this.nextStain++ % STAINS]; s.visible = true; s.position.set(x, y + 0.012 + (this.nextStain % STAINS) * 0.0015, z); s.rotation.z = Math.random() * 6; s.userData = { size, k: 0 }; }

  strike(d, puff) { // the moment it happens
    const { kind } = d, y = d.y + 1.3;
    d.struck = true;
    this.cue(d.how, d);
    if (d.gun) { d.fired = 1; if (puff) burst(puff, d.gun.tip.x, d.gun.tip.y, d.gun.tip.z, 14, 2.5, ['#ffe2a0', '#ff8a2a'], 0.35); }
    if (d.mine && ['shot', 'gunned', 'blast'].includes(d.how)) this.flash = 1;
    if (kind.blood) this.spill(d.x, y, d.z, kind.blood, d.how === 'crush' ? 4 : 3, d.dx, d.dz);
    if (kind.spark && puff && !d.mine) burst(puff, d.x, y + 0.4, d.z, 20, d.how === 'blast' ? 7 : 3.5, kind.spark, 0.5);
  }

  update(dt, people, puff) {
    this.flash = Math.max(0, this.flash - dt * 4.5);
    for (const d of this.list.values()) {
      const was = d.t, { kind } = d;
      d.t += dt;
      d.ox *= Math.exp(-14 * dt); d.oz *= Math.exp(-14 * dt);
      if (kind.lead) {
        if (d.ev.wait && was < -kind.lead && d.t >= -kind.lead) this.cue('sentry', d);
        for (const at of [-0.62, -0.42, -0.26, -0.13]) if (was < at && d.t >= at) this.cue('lock', d);
      }
      if (d.t >= 0 && !d.struck) this.strike(d, puff);
      if (d.struck) this.move(d, dt, puff);
      if (d.mine && !d.dark && d.t >= kind.dark) { d.dark = true; this.cue('dark', d); }
      const body = people.get(d.id)?.body;
      if (body) {
        d.q.setFromAxisAngle(d.axis ??= new THREE.Vector3(d.dz, 0, -d.dx).normalize(), d.lean);
        body.root.quaternion.setFromAxisAngle(UP, d.yaw).premultiply(d.q);
        body.root.position.set(d.x + d.ox, d.y + Math.abs(Math.sin(d.lean)) * 0.2 * (d.scale < 1 ? 0 : 1), d.z + d.oz);
        body.root.scale.set(2 - d.scale > 1.4 ? 1.4 : 2 - d.scale, d.scale, 2 - d.scale > 1.4 ? 1.4 : 2 - d.scale);
        body.die(dt, d.how, d.t, d.struck && d.t > (kind.held || 0), (d.dx * -Math.sin(d.yaw) + d.dz * -Math.cos(d.yaw)) > 0.3);
        d.tall = 1.62 - (0.92 - body.hips.position.y);
      }
    }
    for (const g of this.guns) { const d = [...this.list.values()].find((q) => q.gun === g); g.update(dt, d); if (d && !g.root.visible && d.t > 1) { d.gun = null; g.busy = false; } }
    this.liquid(dt);
  }

  move(d, dt, puff) {
    const { kind, how } = d;
    if (how === 'fall') { // on down the shaft, into the fan at the bottom
      d.vy -= 18 * dt; d.y += d.vy * dt; d.lean = Math.min(2.4, d.lean + dt * 2.2);
      if (d.y < -16.5 && !d.landed) { d.landed = true; this.spill(d.x, -16, d.z, 24, 6); this.cue('grind', d); }
      return;
    }
    if (kind.sink) {
      const k = Math.min(1, d.t / kind.sink);
      d.y = d.base - k * 2.3;
      d.ox = Math.sin(d.t * 71) * 0.045; d.oz = Math.cos(d.t * 83) * 0.045;
      if (d.t < kind.spray && Math.random() < dt * 55) { this.spill(d.x, d.base + 0.1, d.z, 3, 4.2); if (puff) burst(puff, d.x, d.base + 0.1, d.z, 1, 4, ['#ffb060'], 0.3); }
      if (d.t > 0.7 && !d.landed) { d.landed = true; this.pool(d.x, d.base, d.z, 0.75); }
      return;
    }
    if (how === 'crush') {
      d.scale = Math.max(0.1, 1 - d.t * 9);
      if (d.scale <= 0.1 && !d.landed) { d.landed = true; this.pool(d.x, d.base, d.z, 0.9); }
      return;
    }
    if (kind.fumes && d.t < 2.2 && puff && Math.random() < dt * 22) puff(d.x + d.dx * d.lean, d.y + (d.lean > 1 ? 0.25 : 1.3), d.z + d.dz * d.lean, Math.random() - 0.5, 0.7, Math.random() - 0.5, 0.9, kind.fumes[Math.random() * 2 | 0], 0.35);
    if (kind.flames && d.t < kind.flames && puff) for (let i = 0; i < 2; i++) { const h = Math.random() * 1.7, c = Math.cos(d.lean), s = Math.sin(d.lean); puff(d.x + d.dx * h * s + (Math.random() - 0.5) * 0.35, d.y + h * c + 0.15, d.z + d.dz * h * s + (Math.random() - 0.5) * 0.35, 0, 1.6 + Math.random(), 0, 0.45, Math.random() < 0.5 ? '#ff7a1c' : '#ffd27a', 0.6); }
    const f = d.fly;
    if (f && !d.landed) { // thrown through the air
      f.vy -= 18 * dt;
      d.x += f.vx * dt; d.z += f.vz * dt; d.y += f.vy * dt;
      for (const [k, v, lim] of [['x', 'vx', CHAMBER.x - 0.5], ['z', 'vz', CHAMBER.z - 0.5]]) if (Math.abs(d[k]) > lim) { d[k] = Math.sign(d[k]) * lim; f[v] *= -0.25; }
      for (const [bx, bz, hx, hz] of d.world.boxes) { const px = hx + 0.35 - Math.abs(d.x - bx), pz = hz + 0.35 - Math.abs(d.z - bz); if (px > 0 && pz > 0) { if (px < pz) { d.x += Math.sign(d.x - bx || 1) * px; f.vx *= -0.2; } else { d.z += Math.sign(d.z - bz || 1) * pz; f.vz *= -0.2; } } }
      const at = this.floor(d);
      d.lean = Math.min(1, d.t / f.air) * (PI / 2 + kind.fling[2] * PI * 2);
      if (f.vy < 0 && at !== null && d.y <= at) { d.y = at; this.land(d); } else if (d.y < -16) d.landed = true;
      return;
    }
    if (!f && !d.landed) { // knees go, then the rest
      const k = Math.max(0, d.t - (kind.held || 0)) / 0.62;
      d.lean = Math.min(1, k * k) * (PI / 2);
      if (k >= 1) this.land(d);
      return;
    }
    d.lean = PI / 2 + (d.t - d.down < 0.18 ? -Math.sin(((d.t - d.down) / 0.18) * PI) * 0.09 : 0);
    const at = this.floor(d); // the floor may go after them
    if (at === null || at < d.y - 0.05) { d.vy -= 18 * dt; d.y += d.vy * dt; if (d.y < -30) d.vy = 0; } else d.vy = 0;
  }
  land(d) {
    Object.assign(d, { landed: true, down: d.t, lean: PI / 2, turn: 0 });
    this.cue('land', d);
    if (d.kind.blood) this.pool(d.x + d.dx * 1.35, d.y, d.z + d.dz * 1.35, 0.5 + d.kind.blood * 0.008);
  }

  liquid(dt) {
    this.blood.begin();
    for (const p of this.drops) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (!p.down) { p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02 && p.y > -0.5 && p.vy < 0) { p.y = 0.02; p.down = true; } }
      const s = p.s * Math.min(1, p.life * 3);
      this.blood.add(p.x, p.y, p.z, p.down ? { sx: s * 1.4, sy: s * 0.2, sz: s * 1.4 } : { s });
    }
    this.blood.end();
    for (const m of this.stains) if (m.visible && m.userData.k < 1) { m.userData.k = Math.min(1, m.userData.k + dt * 0.55); m.scale.setScalar(m.userData.size * (0.15 + 0.85 * (1 - (1 - m.userData.k) ** 2))); }
  }

  // Your own last moments, through your own eyes. look: { yaw, pitch }. Returns the colour and darkness over the picture.
  camera(d, cam, look, motion, now) {
    const { kind, t } = d, turn = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
    if (d.gun && t < 0.1) { // you cannot look away from it
      const g = d.gun.tip, dx = g.x - d.x, dz = g.z - d.z, yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(g.y - d.y - 1.62, Math.hypot(dx, dz)), k = 0.16;
      look.yaw += Math.atan2(Math.sin(yaw - look.yaw), Math.cos(yaw - look.yaw)) * k;
      look.pitch += (pitch - look.pitch) * k;
    }
    if (d.how === 'fall') look.pitch += (-1.2 - look.pitch) * 0.08;
    turn.setFromEuler(e.set(look.pitch, look.yaw, 0));
    const shiver = motion ? (d.struck ? (kind.held && t < kind.held) || kind.sink ? 0.022 : Math.max(0, 0.03 - t * 0.05) : 0.006) : 0, tall = Math.max(0.12, (d.tall ?? 1.62) * d.scale);
    if (motion) { cam.position.set(0, tall, 0).applyQuaternion(d.q); cam.quaternion.copy(d.q).multiply(turn); } else { cam.position.set(0, tall * (1 - ease(d.lean / (PI / 2)) * 0.6), 0); cam.quaternion.copy(turn); }
    cam.position.x += d.x + d.ox + Math.sin(now * 0.061) * shiver; cam.position.y += d.y + Math.cos(now * 0.077) * shiver; cam.position.z += d.z + d.oz;
    if (d.y > -0.4 && !kind.sink) cam.position.y = Math.max(cam.position.y, d.y + 0.16);
    for (const [k, lim] of [['x', CHAMBER.x], ['z', CHAMBER.z]]) cam.position[k] = Math.max(0.15 - lim, Math.min(lim - 0.15, cam.position[k]));
    const near = kind.dark - 0.55;
    return { stain: kind.stain || '#ff2410', wash: d.struck ? Math.min(0.75, t * 1.4) : 0, black: d.dark ? 1 : d.how === 'crush' ? ease(t / kind.dark) : ease((t - near) / 0.55), flash: this.flash * (motion ? 0.8 : 0.25) };
  }
}
const unit = (x, z) => { const r = Math.hypot(x, z) || 1; return [x / r, z / r]; };

// The gun: a telescopic arm through the ceiling, a cradle that finds you, and a red eye.
const lit = (m, glows) => Object.assign(m.clone(), { emissive: new THREE.Color(glows), emissiveIntensity: 0.55, userData: m.userData }); // readable against a dark ceiling
function sentry(parent) {
  const root = joint(parent), arm = joint(root), low = 2.3, high = 7.7;
  root.visible = false;
  put(arm, tube(0.075, 0.075, 2.4, 14), M.steel, 0, 1.45, 0);
  put(arm, tube(0.12, 0.12, 2.6, 14), M.rust, 0, 3.4, 0);
  for (const y of [2.2, 2.7]) put(arm, tube(0.16, 0.16, 0.08, 14), M.ochre, 0, y, 0);
  put(arm, tube(0.17, 0.2, 0.16, 18), M.black, 0, 0.27, 0);
  bake(arm);
  const cradle = joint(arm), head = joint(cradle);
  for (const s of [-1, 1]) put(cradle, block(0.05, 0.4, 0.16, 0.015), M.ochre, s * 0.2, 0.05, 0);
  put(cradle, block(0.45, 0.06, 0.18, 0.015), M.ochre, 0, 0.23, 0);
  bake(cradle);
  put(head, block(0.28, 0.26, 0.62, 0.03), lit(M.ochre, '#7a4f1a'), 0, 0, 0.05);
  put(head, block(0.2, 0.1, 0.4, 0.02), M.black, 0, 0.17, 0.05);
  put(head, tube(0.13, 0.13, 0.2, 18), M.steel, 0, -0.18, 0.12, 0, 0, PI / 2);
  put(head, tube(0.045, 0.055, 0.7, 14), lit(M.steel, '#4a4540'), 0, 0, -0.55, PI / 2);
  for (let i = 0; i < 3; i++) put(head, hoop(0.062, 0.014, 16), M.steel, 0, 0, -0.38 - i * 0.14);
  bake(head);
  const eye = put(head, new THREE.SphereGeometry(0.05, 12, 10), glow('#ff3a1c'), 0, 0.17, -0.17), ring = put(head, hoop(0.075, 0.012, 24), glow('#ff5a2a'), 0, 0, -0.9), beam = put(root, new THREE.CylinderGeometry(0.004, 0.004, 1, 5).rotateX(PI / 2), haze('#ff2a12', 0.7)), fire = put(head, new THREE.SphereGeometry(0.2, 10, 8), haze('#ffd27a', 1), 0, 0, -1.05);
  for (const m of [eye, ring, beam, fire]) m.castShadow = m.receiveShadow = false;
  const tip = new THREE.Vector3(), aim = new THREE.Vector3(), flat = new THREE.Vector3();
  let kick = 0;
  const gun = {
    root, tip, busy: false,
    update(dt, d) {
      root.visible = !!d && d.t > -LEAD && d.t < 1.7;
      if (!root.visible) { kick = 0; return; }
      if (d.fired) { d.fired = 0; kick = 1; }
      kick = Math.max(0, kick - dt * 5);
      const down = d.t < 0.9 ? ease((d.t + LEAD) / 0.5) : 1 - ease((d.t - 0.9) / 0.7);
      root.position.set(d.gx, 0, d.gz);
      arm.position.y = high + (low + d.base - high) * down;
      aim.set(d.x, d.base + (d.mine ? 1.4 : 1.7), d.z); // in your own view the beam meets your chest, not your eye
      flat.set(d.x - d.gx, 0, d.z - d.gz);
      cradle.rotation.y = Math.atan2(-flat.x, -flat.z) + (1 - ease((d.t + LEAD) / 0.75)) * 2.4;
      head.rotation.x = Math.atan2(aim.y - arm.position.y, flat.length()) + kick * 0.16;
      head.position.z = kick * 0.12;
      root.updateMatrixWorld(true);
      tip.set(0, 0, -0.95).applyMatrix4(head.matrixWorld);
      const lit = d.t > -0.66 && d.t < 0;
      beam.visible = lit;
      if (lit) { beam.position.set((tip.x + aim.x) / 2 - d.gx, (tip.y + aim.y) / 2, (tip.z + aim.z) / 2 - d.gz); beam.scale.set(1, 1, tip.distanceTo(aim)); beam.lookAt(aim); }
      fire.visible = kick > 0.45;
      fire.scale.setScalar(0.6 + Math.random() * 0.9);
      ring.material.color.set(d.t < -0.66 ? '#ffb03a' : '#ff2a12').multiplyScalar(1.6);
      eye.visible = d.t < 0 ? Math.sin(d.t * 40) > -0.4 : true;
    },
  };
  return gun;
}
