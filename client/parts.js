// Machine parts that rooms are assembled from, and the tool that merges them for speed.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, decal } from './materials.js';

const { PI } = Math;
export function put(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const block = (w, h, d, bevel = 0.015) => new RoundedBoxGeometry(w, h, d, 1, Math.min(bevel, w / 2.1, h / 2.1, d / 2.1));
export const tube = (a, b, h, seg = 20, open = false) => new THREE.CylinderGeometry(a, b, h, seg, 1, open);
export const hoop = (r, t, seg = 28, arc = PI * 2) => new THREE.TorusGeometry(r, t, 8, seg, arc);
export function joint(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.live = true; parent.add(g); return g; }
export function group(parent, x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; }

export const bolt = (p, x, y, z, rx = 0, rz = 0, r = 0.035) => put(p, tube(r, r * 1.1, r * 0.9, 6), M.steel, x, y, z, rx, 0, rz);

// I-beam along its own Y axis.
export function beam(p, length, size, m, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = group(p, x, y, z);
  g.rotation.set(rx, ry, rz);
  const t = size * 0.13;
  put(g, block(size, length, t), m, 0, 0, size / 2);
  put(g, block(size, length, t), m, 0, 0, -size / 2);
  put(g, block(t, length, size), m);
  return g;
}

// Pipe through a list of points, with elbows, flanges and bolts.
export function pipe(p, points, r, m, flangeEvery = 2.2) {
  const v = points.map((q) => new THREE.Vector3(...q));
  for (let i = 0; i < v.length - 1; i++) {
    const a = v[i], b = v[i + 1], dir = b.clone().sub(a), len = dir.length(), mid = a.clone().addScaledVector(dir, 0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const g = group(p, mid.x, mid.y, mid.z);
    g.quaternion.copy(q);
    put(g, tube(r, r, len, 18), m);
    const n = Math.max(1, Math.round(len / flangeEvery));
    for (let k = 0; k <= n; k++) {
      const y = -len / 2 + (k / n) * len * 0.96 + len * 0.02;
      put(g, tube(r * 1.45, r * 1.45, r * 0.32, 18), m, 0, y, 0);
      if (r > 0.08) for (let s = 0; s < 6; s++) bolt(g, Math.sin(s * 1.047) * r * 1.25, y + r * 0.2, Math.cos(s * 1.047) * r * 1.25, 0, 0, r * 0.12);
    }
    if (i) put(p, new THREE.SphereGeometry(r * 1.12, 16, 12), m, a.x, a.y, a.z);
  }
}
export function cable(p, a, b, sag, r = 0.018) {
  const mid = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2);
  put(p, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), mid, new THREE.Vector3(...b)), 16, r, 6), M.rubber);
}

export function gauge(p, x, y, z, ry, r = 0.14, turn = 0.6) {
  const g = group(p, x, y, z, ry);
  put(g, tube(r * 1.15, r * 1.15, 0.07, 24), M.steel, 0, 0, 0, PI / 2);
  put(g, tube(r, r, 0.075, 24), M.enamel, 0, 0, 0.002, PI / 2);
  for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55; put(g, block(0.008, r * 0.2, 0.004, 0.001), M.black, Math.sin(a) * r * 0.8, Math.cos(a) * r * 0.8, 0.042, 0, 0, -a); }
  put(g, block(0.012, r * 0.75, 0.006, 0.001), M.red, Math.sin(turn) * r * 0.3, Math.cos(turn) * r * 0.3, 0.046, 0, 0, -turn);
}
export function valve(p, x, y, z, ry, r = 0.2) {
  const g = group(p, x, y, z, ry);
  put(g, hoop(r, r * 0.11), M.red, 0, 0, 0.16);
  for (let i = 0; i < 3; i++) put(g, tube(r * 0.07, r * 0.07, r * 2, 8), M.red, 0, 0, 0.16, 0, 0, (i * PI) / 3);
  put(g, tube(r * 0.18, r * 0.18, 0.3, 10), M.steel, 0, 0, 0.06, PI / 2);
}
export function sign(p, material, w, h, x, y, z, ry = 0, rx = 0) {
  const s = put(p, new THREE.PlaneGeometry(w, h), material, x, y, z, rx, ry);
  s.castShadow = false;
  s.userData.live = true;
  return s;
}

// Caged ceiling or wall lamp. Returns the glowing part so rooms can dim it.
export function lamp(p, x, y, z, color, { wide = 0.3 } = {}) {
  const g = group(p, x, y, z);
  put(g, tube(wide * 0.45, wide * 1.25, wide * 0.75, 24, true), Object.assign(M.green.clone(), { side: THREE.DoubleSide, userData: M.green.userData }), 0, wide * 0.3, 0);
  put(g, tube(wide * 0.5, wide * 0.5, wide * 0.5, 16), M.steel, 0, wide * 0.85, 0);
  const glow = put(g, new THREE.SphereGeometry(wide * 0.62, 18, 12), new THREE.MeshStandardMaterial({ color: '#221c12', emissive: color, emissiveIntensity: 3 }), 0, 0.02, 0);
  glow.castShadow = false;
  glow.userData.live = true;
  for (let i = 0; i < 4; i++) put(g, hoop(wide * 0.72, 0.012, 14, PI), M.steel, 0, 0.02, 0, PI, (i * PI) / 4, 0);
  return glow;
}

// Wall fan: deep housing, twisted blades, guard. Returns the spinning part.
export function fan(p, x, y, z, ry, r, backlight) {
  const g = group(p, x, y, z, ry);
  const frame = r * 1.22;
  for (const s of [-1, 1]) { put(g, block(frame * 2 + 0.2, 0.24, 0.34, 0.03), M.rust, 0, s * frame, 0.05); put(g, block(0.24, frame * 2 + 0.2, 0.34, 0.03), M.rust, s * frame, 0, 0.05); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { bolt(g, a * frame, b * frame, 0.23, PI / 2, 0, 0.06); const c = put(g, block(r * 0.62, r * 0.3, 0.2), M.rust, a * r * 0.94, b * r * 0.94, -0.02, 0, 0, a * b * -0.785); c.receiveShadow = true; }
  put(g, tube(r * 1.02, r * 1.02, 0.34, 40, true), Object.assign(M.rust.clone(), { side: THREE.BackSide, userData: M.rust.userData }), 0, 0, -0.04, PI / 2);
  const back = put(g, new THREE.CircleGeometry(r * 1.02, 40), new THREE.MeshBasicMaterial({ color: backlight }), 0, 0, -0.195);
  back.castShadow = false;
  back.userData.live = true;
  const spin = joint(g, 0, 0, 0.0);
  put(spin, tube(r * 0.2, r * 0.23, 0.26, 20), M.steel, 0, 0, 0, PI / 2);
  for (let i = 0; i < 5; i++) {
    const arm = group(spin);
    arm.rotation.z = (i / 5) * PI * 2;
    const blade = put(arm, new THREE.BoxGeometry(r * 0.46, r * 0.8, 0.03, 3, 5, 1), M.rust, 0, r * 0.55, 0), q = blade.geometry.attributes.position;
    for (let k = 0; k < q.count; k++) { const yy = q.getY(k) / r + 0.4, a = 0.75 - yy * 0.45, xx = q.getX(k) * (0.75 + yy * 0.45); q.setX(k, xx * Math.cos(a) + yy * r * 0.1); q.setZ(k, q.getZ(k) + xx * Math.sin(a)); }
    blade.geometry.computeVertexNormals();
  }
  bake(spin);
  for (const k of [0.36, 0.7, 1]) put(g, hoop(r * k, 0.014, 40), M.steel, 0, 0, 0.16);
  for (let i = 0; i < 4; i++) put(g, tube(0.015, 0.015, r * 2.04, 6), M.steel, 0, 0, 0.16, 0, 0, (i * PI) / 4 + 0.39);
  return { spin, back };
}

export const warning = (() => { let m; return () => (m ??= decal('', { w: 1024, h: 64, back: '#b98a22', stripes: true })); })();

// Give every surface the same texture density, from its position in the model.
function worldUV(g, metres) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const nx = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ny = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), nz = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      uv[k * 2] = (nx > ny && nx > nz ? z : x) / metres;
      uv[k * 2 + 1] = (ny >= nx && ny >= nz ? z : y) / metres;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function bake(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(), sets = new Map(), used = [];
  (function walk(o) {
    for (const c of o.children) {
      if (c.userData.live || c.isInstancedMesh || c.isLight) continue;
      if (c.isMesh) {
        const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, c.matrixWorld));
        if (c.material.userData.metres) worldUV(g, c.material.userData.metres);
        const key = c.material.uuid + c.castShadow;
        if (!sets.has(key)) sets.set(key, { list: [], m: c.material, shadow: c.castShadow });
        sets.get(key).list.push(g);
        used.push(c);
      }
      walk(c);
    }
  }(root));
  for (const c of used) { c.removeFromParent(); c.geometry.dispose(); }
  for (const { list, m, shadow } of sets.values()) put(root, mergeGeometries(list), m).castShadow = shadow;
  return root;
}
// Changes how sharp a light's shadow is.
export function shadowSize(l, size) { l.shadow.mapSize.setScalar(size); l.shadow.map?.dispose(); l.shadow.map = null; }
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

// A display on the wall: draw(g, w, h) paints it whenever `key` changes.
export function screen(parent, w, h, x, y, z, ry, px = 512) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round((px * h) / w);
  const g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = put(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.25, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.5 }), x, y, z, 0, ry);
  m.castShadow = false;
  m.userData.live = true;
  let last = null;
  return { mesh: m, show(key, paint) { if (key === last) return; last = key; g.fillStyle = '#040806'; g.fillRect(0, 0, c.width, c.height); paint(g, c.width, c.height); g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < c.height; i += 4) g.fillRect(0, i, c.width, 1.5); t.needsUpdate = true; } };
}
