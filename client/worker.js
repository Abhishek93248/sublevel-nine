// The workers: overalls, gloves, boots, and a caged lamp for a head.
import * as THREE from 'three';
import { LAMPS, SUITS } from '/shared/looks.js';
import { M, decal, tinted } from './materials.js';
import { bake, block, damp, group, hoop, joint, put, tube } from './parts.js';

const { PI } = Math;
const sack = (points, seg = 18) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg);

export class Worker {
  constructor(look, { self = false } = {}) {
    const suit = tinted(M.cloth, SUITS[look[1]][1]), dark = tinted(M.cloth, '#3a3a36'), color = LAMPS[look[0]][1];
    this.root = new THREE.Group();
    this.hips = joint(this.root, 0, 0.92, 0);

    // torso: baggy overalls, belt, collar, straps
    this.torso = joint(this.hips);
    const t = this.torso;
    put(t, sack([[0.001, -0.1], [0.17, -0.09], [0.2, 0.0], [0.185, 0.09], [0.205, 0.2], [0.225, 0.34], [0.2, 0.44], [0.12, 0.51], [0.075, 0.54]]), suit).scale.set(1.08, 1, 0.78);
    put(t, hoop(0.187, 0.024, 26), M.leather, 0, 0.075, 0, PI / 2).scale.set(1.08, 0.8, 1);
    put(t, block(0.075, 0.06, 0.02, 0.01), M.steel, 0, 0.075, -0.16);
    for (const s of [-1, 1]) {
      put(t, block(0.045, 0.42, 0.014, 0.006), dark, s * 0.095, 0.3, -0.168, -0.1);
      put(t, block(0.05, 0.42, 0.014, 0.006), dark, s * 0.095, 0.3, 0.166, 0.1);
      put(t, block(0.085, 0.1, 0.05, 0.015), M.leather, s * 0.17, 0.03, -0.1, 0, s * 0.7);
      put(t, new THREE.SphereGeometry(0.088, 14, 10), suit, s * 0.215, 0.41, 0).scale.set(1, 0.95, 0.95);
    }
    put(t, block(0.17, 0.12, 0.018, 0.008), dark, 0, 0.27, -0.178, -0.07);
    put(t, tube(0.085, 0.11, 0.09, 20), M.leather, 0, 0.53, 0);
    // battery pack that feeds the lamp
    put(t, block(0.24, 0.27, 0.1, 0.02), M.green, 0, 0.29, 0.21);
    put(t, block(0.2, 0.05, 0.03, 0.008), M.steel, 0, 0.39, 0.265);
    put(t, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.08, 0.41, 0.22], [0.15, 0.5, 0.22], [0.12, 0.6, 0.12], [0.03, 0.6, 0.05]].map((q) => new THREE.Vector3(...q))), 14, 0.014, 6), M.rubber);
    const tag = decal(String(look[3]).padStart(2, '0'), { w: 128, h: 128, size: 92 });
    for (const [z, r, y, w] of [[0.263, 0, 0.27, 0.17], [-0.192, PI, 0.27, 0.13]]) { const m = put(t, new THREE.PlaneGeometry(w, w), tag, 0, y, z, 0, r); m.userData.live = true; m.castShadow = false; }
    bake(t);

    // head
    this.head = joint(t, 0, 0.58, 0);
    this.color = color;
    this.glow = 0; // brightness of the light this lamp casts; the view owns the lights
    if (self) { // seen only as a shadow: the camera sits inside it, so nothing blocks the view
      put(this.head, new THREE.SphereGeometry(0.19, 16, 12), M.steel, 0, 0.14, 0).scale.y = 1.2;
    } else {
      const h = this.head;
      put(h, tube(0.125, 0.105, 0.06, 24), M.steel, 0, 0.02, 0);
      put(h, tube(0.145, 0.145, 0.03, 24), M.ochre, 0, 0.055, 0);
      for (let i = 0; i < 6; i++) put(h, tube(0.011, 0.011, 0.016, 6), M.steel, Math.sin(i * 1.047) * 0.13, 0.078, Math.cos(i * 1.047) * 0.13);
      this.glass = new THREE.MeshStandardMaterial({ color: '#2a241c', emissive: color, emissiveIntensity: 1.1, roughness: 0.2 });
      const dome = put(h, new THREE.CapsuleGeometry(0.1, 0.09, 8, 20), this.glass, 0, 0.17, 0);
      dome.userData.live = true;
      dome.castShadow = false;
      const hot = put(h, new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.4) }), 0, 0.17, -0.062);
      hot.userData.live = true;
      this.hot = hot;
      hot.castShadow = false;
      const bars = look[2] === 1 ? 6 : 3;
      for (let i = 0; i < bars; i++) { const a = put(h, hoop(0.132, 0.009, 18, PI), M.steel, 0, 0.17, 0, 0, (i / bars) * PI + 0.26, 0); a.scale.y = 1.25; for (const s of [-1, 1]) put(h, tube(0.009, 0.009, 0.1, 6), M.steel, Math.cos((i / bars) * PI + 0.26) * 0.132 * s, 0.12, -Math.sin((i / bars) * PI + 0.26) * 0.132 * s); }
      for (const y of look[2] === 1 ? [0.11, 0.155, 0.2, 0.25] : [0.11, 0.21]) put(h, hoop(y > 0.22 ? 0.12 : 0.133, 0.009, 26), M.steel, 0, y, 0, PI / 2);
      if (look[2] === 2) {
        put(h, new THREE.SphereGeometry(0.155, 24, 10, 0, PI * 2, 0, 1.25), Object.assign(M.ochre.clone(), { side: THREE.DoubleSide, userData: M.ochre.userData }), 0, 0.2, 0);
        put(h, block(0.24, 0.02, 0.11, 0.01), M.ochre, 0, 0.235, -0.18, 0.25);
      }
      bake(h);
    }

    this.legs = [-1, 1].map((s) => {
      const hip = joint(this.hips, s * 0.1, -0.02, 0);
      put(hip, sack([[0.001, -0.44], [0.076, -0.43], [0.082, -0.3], [0.1, -0.08], [0.102, 0.05], [0.001, 0.09]], 14), suit);
      bake(hip);
      const knee = joint(hip, 0, -0.42, 0);
      put(knee, sack([[0.09, -0.33], [0.1, -0.31], [0.082, -0.24], [0.078, -0.1], [0.08, 0.02], [0.001, 0.07]], 14), suit);
      put(knee, block(0.1, 0.12, 0.03, 0.012), M.leather, 0, -0.02, -0.075);
      put(knee, tube(0.065, 0.075, 0.18, 14), M.leather, 0, -0.35, 0);
      put(knee, block(0.115, 0.08, 0.24, 0.035), M.leather, 0, -0.42, -0.045);
      put(knee, block(0.122, 0.035, 0.265, 0.012), M.rubber, 0, -0.462, -0.045);
      bake(knee);
      return { hip, knee };
    });
    this.arms = [-1, 1].map((s) => {
      const shoulder = joint(t, s * 0.25, 0.42, 0);
      put(shoulder, sack([[0.001, -0.29], [0.058, -0.28], [0.062, -0.15], [0.075, -0.02], [0.06, 0.06], [0.001, 0.08]], 14), suit);
      bake(shoulder);
      const elbow = joint(shoulder, 0, -0.27, 0);
      forearm(elbow, suit, s);
      return { shoulder, elbow };
    });
    this.t = Math.random() * 9;
    this.phase = 0;
    this.k = { run: 0, air: 0, shove: 0, crouch: 0 };
  }

  shove() { this.k.shove = 1; }

  revive() { this.dead = 0; if (this.hot) this.hot.visible = true; }
  // The last moments. t: seconds since the blow (below zero: waiting for it); limp: past holding themselves up;
  // front: going down on their face. The view tips the whole body over; this moves the joints.
  die(dt, how, t, limp, front) {
    this.t += dt;
    const w = this.t, late = t < 0 || how === 'fall' || how === 'grind', gasp = how === 'poison' || how === 'choke', shake = Math.sin(w * 31) * 0.05;
    const pose = (i) => { // [hip, knee, shoulder forward, shoulder out, elbow]
      const s = i ? 1 : -1, flail = Math.sin(w * 17 + i * 2.4);
      if (limp && !late) return front ? [i ? 0.05 : 0.25, i ? -0.1 : -0.75, i ? 2.2 : 0.3, s * (i ? 0.7 : 0.35), i ? 0.7 : 0.2] : [i ? 0.55 : 0.12, i ? -1 : -0.15, i ? -0.1 : 0.3, s * (i ? 1.35 : 0.9), i ? 0.25 : 0.9];
      if (t < 0) return [0.05, -0.12, 2.55 + shake, s * 0.42, 0.75 + shake]; // hands up
      if (late) return [flail * 0.6, -0.6 + flail * 0.4, 2.6 + flail * 0.7, s * 0.6, 0.4];
      if (gasp) return [t > 0.7 ? 1.15 : 0.4, t > 0.7 ? -1.75 : -0.6, 1.75 + shake, -s * 0.25, 1.95];
      if (how === 'burn') return [flail * 0.35, -0.4 - flail * 0.3, 1.7 + flail * 1.1, s * (0.7 + flail * 0.4), 0.8];
      return [0.3, -0.7, 0.6, s * 1.2, 0.4];
    };
    const rate = limp ? 11 : 16;
    this.legs.forEach(({ hip, knee }, i) => { const p = pose(i); hip.rotation.x = damp(hip.rotation.x, p[0], rate, dt); knee.rotation.x = damp(knee.rotation.x, p[1], rate, dt); hip.rotation.z = damp(hip.rotation.z, (i ? 1 : -1) * (limp ? 0.2 : 0.04), rate, dt); });
    this.arms.forEach(({ shoulder, elbow }, i) => { const p = pose(i); shoulder.rotation.x = damp(shoulder.rotation.x, p[2], rate, dt); shoulder.rotation.z = damp(shoulder.rotation.z, p[3], rate, dt); elbow.rotation.x = damp(elbow.rotation.x, p[4], rate, dt); });
    this.hips.position.y = damp(this.hips.position.y, gasp && !limp && t > 0.7 ? 0.52 : 0.92, 8, dt);
    this.torso.rotation.x = damp(this.torso.rotation.x, limp ? (front ? -0.08 : 0.1) : gasp && t > 0 ? -0.55 : 0, 9, dt);
    this.torso.rotation.y = damp(this.torso.rotation.y, how === 'burn' && !limp ? Math.sin(w * 11) * 0.7 : limp ? 0.18 : 0, 9, dt);
    this.torso.rotation.z = damp(this.torso.rotation.z, 0, 9, dt);
    this.head.rotation.x = damp(this.head.rotation.x, limp ? (front ? -0.2 : 0.35) : t < 0 ? 0.3 : gasp ? 0.5 : 0, 10, dt);
    this.head.rotation.z = damp(this.head.rotation.z, limp ? 0.55 : 0, 10, dt);
    if (this.glass) { // the lamp goes out: at once when shot, slowly otherwise
      const life = t < 0 ? 1 : how === 'shot' || how === 'gunned' ? 0 : Math.max(0, 1 - t / 1.9), f = life && Math.sin(w * 53) * Math.sin(w * 17) > 0.3 - life * 0.3 ? 0.25 : 1;
      this.glass.emissiveIntensity = 1.1 * life * f;
      this.hot.visible = life * f > 0.3;
      this.glow = 0;
    }
  }

  // s: { forward, side, speed, ground, vy, pitch, mode: 'play' | 'cheer' | 'slump' }
  update(dt, s) {
    this.t += dt;
    const { k, t } = this, run = Math.min(1, s.speed / 4.5), falling = !s.ground && s.y < -0.4;
    k.run = damp(k.run, s.ground ? run : 0, 12, dt);
    k.air = damp(k.air, s.ground ? 0 : 1, 14, dt);
    k.shove = Math.max(0, k.shove - dt * 2.6);
    const back = s.forward < -0.1 ? -1 : 1;
    this.phase += dt * (3 + s.speed * 1.75) * back;
    const c = Math.sin(this.phase), push = Math.sin(Math.min(1, (1 - k.shove) * 3.2) * PI) * (k.shove > 0 ? 1 : 0);
    this.legs.forEach(({ hip, knee }, i) => {
      const a = i ? c : -c, lift = i ? Math.cos(this.phase) : -Math.cos(this.phase);
      hip.rotation.x = -a * 0.72 * k.run + (falling ? Math.sin(t * 13 + i * 3) * 0.7 : k.air * (i ? 0.55 : -0.2));
      knee.rotation.x = -Math.max(0, -lift * 0.95 * back) * k.run - k.air * (falling ? 0.7 : i ? 0.95 : 0.35) - 0.04;
      hip.rotation.z = (i ? 1 : -1) * 0.035;
    });
    this.arms.forEach(({ shoulder, elbow }, i) => {
      const a = i ? c : -c, side = i ? 1 : -1;
      let x = a * 0.62 * k.run + Math.sin(t * 1.3 + i) * 0.025, z = side * (0.09 + k.run * 0.05), e = 0.22 + k.run * 0.55;
      if (falling) { x = 2.6 + Math.sin(t * 15 + i * 2) * 0.7; z = side * 0.6; e = 0.4; } else if (!s.ground) { x = 0.5; z = side * 0.55; e = 0.6; }
      if (s.mode === 'cheer') { x = 2.75 + Math.sin(t * 7 + i) * 0.2; z = side * 0.25; e = 0.25 + Math.sin(t * 7) * 0.2; }
      if (push > 0) { x = x * (1 - push) + 1.5 * push; z *= 1 - push; e = e * (1 - push) + 0.08 * push; }
      shoulder.rotation.set(damp(shoulder.rotation.x, x, 22, dt), 0, damp(shoulder.rotation.z, z, 16, dt));
      elbow.rotation.x = damp(elbow.rotation.x, e, 18, dt);
    });
    this.hips.position.y = 0.92 + Math.abs(Math.cos(this.phase)) * 0.045 * k.run - 0.02 * k.run + Math.sin(t * 1.6) * 0.004 + (s.mode === 'cheer' ? Math.abs(Math.sin(t * 3.5)) * 0.06 : 0);
    this.torso.rotation.set(-0.05 - k.run * 0.14 * back - push * 0.32, c * 0.09 * k.run, Math.sin(this.phase) * 0.03 * k.run);
    this.head.rotation.x = Math.max(-0.9, Math.min(0.9, s.pitch || 0)) * 0.8 - this.torso.rotation.x;
    this.head.rotation.z = Math.sin(t * 0.7) * 0.03;
    if (this.glass) { const f = Math.sin(t * 47) * Math.sin(t * 13.7) > 0.93 ? 0.45 : 1; this.glass.emissiveIntensity = 1.1 * f; this.glow = 1.5 * f; }
  }
}

function forearm(p, suit, s) {
  put(p, sack([[0.05, -0.2], [0.062, -0.19], [0.056, -0.08], [0.062, 0.02], [0.001, 0.05]], 14), suit);
  put(p, tube(0.056, 0.05, 0.1, 16), M.leather, 0, -0.2, 0);
  put(p, block(0.085, 0.11, 0.045, 0.02), M.leather, 0, -0.29, 0);
  for (let i = 0; i < 4; i++) put(p, new THREE.CapsuleGeometry(0.0125, 0.055, 4, 8), M.leather, -0.032 + i * 0.0215, -0.365, -0.012, 0.3);
  put(p, new THREE.CapsuleGeometry(0.0145, 0.045, 4, 8), M.leather, -s * 0.052, -0.29, -0.022, 0.4, 0, -s * 0.55);
  return bake(p);
}

// Your own hands, held in front of the camera.
export function hands(look) {
  const g = new THREE.Group(), suit = tinted(M.cloth, SUITS[look[1]][1]);
  g.arms = [-1, 1].map((s) => {
    const p = joint(g, s * 0.24, -0.4, -0.1), f = group(p);
    forearm(f, suit, s);
    f.rotation.set(PI / 2 + 0.2, 0, 0);
    p.traverse((o) => { o.castShadow = false; });
    return p;
  });
  return g;
}
