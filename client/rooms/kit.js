// Small helpers shared by the game rooms: many copies of one part, glowing paint, tracers, and things people carry.
import * as THREE from 'three';
import { LAMPS } from '/shared/looks.js';

const o = new THREE.Object3D(), c = new THREE.Color();
export const glow = (color = '#ffffff', more = {}) => new THREE.MeshBasicMaterial({ color, ...more });
export const haze = (color, opacity) => glow(color, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

// n copies of one part drawn in a single call. Each frame: begin(), add() for each one shown, end().
export function many(root, geometry, material, n, { shadow = true, tinted = false } = {}) {
  const m = new THREE.InstancedMesh(geometry, material, n);
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = shadow;
  if (tinted) m.setColorAt(0, c.set('#ffffff'));
  m.count = 0;
  root.add(m);
  return {
    mesh: m,
    begin() { m.count = 0; },
    add(x, y, z, { ry = 0, rx = 0, rz = 0, s = 1, sx = s, sy = s, sz = s, color, k = 1 } = {}) {
      if (m.count >= n) return;
      o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix();
      m.setMatrixAt(m.count, o.matrix);
      if (tinted) m.setColorAt(m.count, c.set(color || '#ffffff').multiplyScalar(k));
      m.count++;
    },
    end() { m.instanceMatrix.needsUpdate = true; if (tinted) m.instanceColor.needsUpdate = true; m.visible = m.count > 0; },
  };
}

// Time left in a stage, running smoothly between server updates.
export function ticker() {
  let last = null, t = 0;
  return (s, dt) => { if (s !== last) { last = s; t = s?.t ?? 0; } else t = Math.max(0, t - dt); return t; };
}
export const colorOf = (info, slot) => LAMPS[info.players?.find((p) => p.slot === slot)?.look[0] ?? 4][1];
export const nameIn = (info, id) => (info.players?.find((p) => p.id === id)?.name || '').toUpperCase();

// Puts something in a worker's hands, or in the corner of your own view.
export function carry(obj, info, id, { out = 0.45, up = 1.15, side = 0, scale = 1, self = {} } = {}) {
  const a = info.people?.get(id);
  obj.visible = !!a?.alive;
  if (!obj.visible) return null;
  const me = id === info.me, d = me ? self.out ?? 0.75 : out, w = me ? self.side ?? 0.25 : side, y = me ? self.up ?? 1.2 : up;
  obj.position.set(a.x - Math.sin(a.yaw) * d + Math.cos(a.yaw) * w, a.y + y, a.z - Math.cos(a.yaw) * d - Math.sin(a.yaw) * w);
  obj.rotation.set(0, a.yaw, 0);
  obj.scale.setScalar(scale * (me ? self.scale ?? 0.6 : 1));
  return a;
}

// Streaks left by a shot.
export function tracers(root, color = '#ffe2a0') {
  const list = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6).rotateX(Math.PI / 2), haze(color, 1)); m.visible = false; root.add(m); return { m, k: 0 }; });
  let n = 0;
  return {
    fire([ax, ay, az, bx, by, bz]) { const t = list[n++ % list.length]; t.k = 1; t.m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); t.m.lookAt(bx, by, bz); t.m.scale.set(1, 1, Math.hypot(bx - ax, by - ay, bz - az)); },
    update(dt) { for (const t of list) { t.k = Math.max(0, t.k - dt * 5); t.m.visible = t.k > 0; t.m.material.opacity = t.k; } },
  };
}
export function burst(puff, x, y, z, n, speed, colors, span = 0.8, k = 0.9) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * speed; puff(x, y, z, Math.cos(a) * u, (Math.random() - 0.15) * speed, Math.sin(a) * u, span * (0.5 + Math.random()), colors[i % colors.length], k); }
}
