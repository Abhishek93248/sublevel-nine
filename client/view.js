// Draws the world: first-person camera, security cameras, workers, dust, and the film look.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GAME_IDS } from '/shared/games/index.js';
import { MOVE } from '/shared/move.js';
import { Deaths } from './deaths.js';
import { damp } from './parts.js';
import { assembly } from './rooms/assembly.js';
import { badbatch } from './rooms/badbatch.js';
import { belts } from './rooms/belts.js';
import { blowoff } from './rooms/blowoff.js';
import { blueprint } from './rooms/blueprint.js';
import { canteen } from './rooms/canteen.js';
import { colourcall } from './rooms/colourcall.js';
import { escalator } from './rooms/escalator.js';
import { freight } from './rooms/freight.js';
import { fuserun } from './rooms/fuserun.js';
import { hotcore } from './rooms/hotcore.js';
import { loading } from './rooms/loading.js';
import { chamber } from './rooms/loadtest.js';
import { lungs } from './rooms/lungs.js';
import { mines } from './rooms/mines.js';
import { powergrid } from './rooms/powergrid.js';
import { readyRoom } from './rooms/ready.js';
import { ricochet } from './rooms/ricochet.js';
import { scrapfall } from './rooms/scrapfall.js';
import { searchlight } from './rooms/searchlight.js';
import { sorting } from './rooms/sorting.js';
import { sweeper } from './rooms/sweeper.js';
import { turret } from './rooms/turret.js';
import { weightlimit } from './rooms/weightlimit.js';
import { Worker, hands } from './worker.js';

const ROOMS = { ready: readyRoom, loadtest: chamber, blowoff, sweeper, fuserun, hotcore, belts, searchlight, weightlimit, powergrid, colourcall, freight, mines, ricochet, scrapfall, badbatch, loading, turret, assembly, escalator, sorting, canteen, lungs, blueprint };
// What each detail level draws. `every` is how many frames share one shadow update;
// `fill` is extra soft light that stands in for the small lamps a level leaves out.
export const TIERS = {
  low: { cap: 1, ratio: 0.8, samples: 0, ao: false, bloom: false, shadow: 512, soft: THREE.BasicShadowMap, every: 3, lamps: 0, pool: 2, fill: 2.6 },
  medium: { cap: 1, ratio: 1, samples: 2, ao: false, bloom: true, shadow: 1024, soft: THREE.PCFShadowMap, every: 2, lamps: 3, pool: 3, fill: 1 },
  high: { cap: 1.5, ratio: 1, samples: 4, ao: true, bloom: true, shadow: 2048, soft: THREE.PCFSoftShadowMap, every: 1, lamps: 3, pool: 6, fill: 1 },
};
const halfSize = (pass) => { const set = pass.setSize.bind(pass); pass.setSize = (w, h) => set(Math.ceil(w / 2), Math.ceil(h / 2)); return pass; };
const ease = (k) => k * k * (3 - 2 * k);

// Tone mapping, colour space and the film look in a single pass.
const FILM = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, cctv: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, hurt: { value: 0 }, wash: { value: new THREE.Vector4() }, veil: { value: new THREE.Vector2() } }, // wash: a colour and how much of it; veil: black, white
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, cctv, hurt; uniform vec2 size, veil; uniform vec4 wash; varying vec2 u;
    float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    void main(){
      vec2 c = u - .5; float r = dot(c,c); vec2 q = u;
      if (cctv > .5) { q = .5 + c*(1. + r*.16)*.96; q.x += (hash(vec2(floor(q.y*140.), floor(time*18.))) - .5)*.0022; }
      vec2 ab = c*r*(.012 + cctv*.012 + hurt*.03);
      vec3 col = vec3(texture2D(tDiffuse,q+ab).r, texture2D(tDiffuse,q).g, texture2D(tDiffuse,q-ab).b);
      #ifdef TONE_MAPPING
        col = toneMapping(col);
      #endif
      col = linearToOutputTexel(vec4(col,1.)).rgb;
      float l = dot(col, vec3(.3,.59,.11));
      col = mix(vec3(l), col, .86);
      col = mix(col, col*vec3(.93,1.03,.94), .7);
      if (cctv > .5) { col = pow(col, vec3(.72))*1.35; col = mix(col, vec3(l)*vec3(.78,1.02,.84), .72); col *= .9 + .1*sin(q.y*size.y*1.5); col += .035*smoothstep(.96,1.,sin(q.y*3. - time*1.7)); }
      float g = hash(floor(u*size/1.5) + fract(time*7.)*91.7) - .5;
      col += g*(.06 + cctv*.06)*(1. - l*.6);
      col *= 1. - r*(1.15 + cctv*.5);
      col = mix(col, wash.rgb*(l*1.1 + r*.5), wash.a);
      col = mix(col*(1. - veil.x), vec3(1.,.95,.85), veil.y);
      gl_FragColor = vec4(col,1.);
    }`,
};

export class View {
  constructor(canvas, settings) {
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#000000', 5, 30);
    this.scene.environment = this.reflections();
    this.scene.environmentIntensity = 0.5;
    this.camera = new THREE.PerspectiveCamera(76, 1, 0.06, 90);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.people = new Map();
    this.rooms = new Map();
    this.scale = 1;
    this.count = 0;
    // The workers' head lamps. Always the same number of lights: adding or hiding one makes the browser rebuild every shader.
    this.lamps = Array.from({ length: 3 }, () => { const l = new THREE.PointLight('#ffffff', 0, 5, 1.8); this.scene.add(l); return l; });
    this.frames = [];
    this.info = { phase: 'menu', players: [] };
    this.mode = 'menu'; // menu, first, cctv
    this.look = { yaw: 0, pitch: 0 };
    this.bob = 0;
    this.dip = 0;
    this.shake = 0;
    this.roll = 0;
    this.dust = this.makeDust();
    this.scene.add(this.dust);
    this.deaths = new Deaths(this.scene, (name, d) => this.cue?.(name, d));
    this.setQuality();
    this.setRoom('ready');
    addEventListener('resize', () => this.resize());
  }

  // A tiny dark room with a few glowing panels, so metal has something to reflect.
  reflections() {
    const s = new THREE.Scene(), box = (w, h, d, x, y, z, color, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    box(20, 10, 20, 0, 0, 0, '#23261f', 0.5);
    box(4, 0.1, 1, -3, 4.6, -2, '#ffc27a', 9);
    box(4, 0.1, 1, 3, 4.6, 3, '#ffc27a', 7);
    box(0.1, 3, 2, -9, 1, 2, '#6f8f80', 3);
    box(0.1, 2, 3, 9, 0, -3, '#8a6a3a', 3);
    const p = new THREE.PMREMGenerator(this.renderer), t = p.fromScene(s, 0.03).texture;
    p.dispose();
    return t;
  }

  makeDust() {
    const n = 420, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 16, Math.random() * 7 - 1, (Math.random() - 0.5) * 20], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: '#c9b68e', size: 0.014, transparent: true, opacity: 0.2, depthWrite: false }));
    p.frustumCulled = false;
    return p;
  }

  setQuality() {
    const q = this.settings.quality, tier = this.tier = TIERS[q];
    if (this.composer) { for (const p of this.composer.passes) p.dispose(); this.composer.dispose(); }
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: tier.samples });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (tier.ao) {
      const ao = halfSize(new GTAOPass(this.scene, this.camera, 4, 4));
      ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.3, thickness: 1, scale: 1.35, samples: 12 });
      this.composer.addPass(ao);
    }
    if (tier.bloom) this.composer.addPass(halfSize(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.82)));
    this.film = new ShaderPass(FILM);
    this.composer.addPass(this.film);
    this.applyLight();
    this.dust.material.opacity = q === 'low' ? 0.1 : 0.2;
    this.lamps.forEach((l, i) => { l.visible = i < tier.lamps; });
    for (const room of this.rooms.values()) room.tune(tier);
    if (this.renderer.shadowMap.type !== tier.soft) {
      this.renderer.shadowMap.type = tier.soft;
      for (const g of [this.scene, ...[...this.rooms.values()].map((r) => r.group)]) g.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    }
    this.count = 0;
    this.compiled = new Set([this.roomId]);
    this.resize();
  }
  applyLight() { this.renderer.toneMappingExposure = 0.65 + this.settings.brightness * 0.0125; }

  resize() {
    const ratio = Math.min(devicePixelRatio, this.tier.cap) * this.tier.ratio * this.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(innerWidth, innerHeight);
    this.film.uniforms.size.value.set(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  setRoom(id) {
    if (this.roomId === id) return;
    if (this.room) this.scene.remove(this.room.group);
    this.roomId = id;
    if (!this.rooms.has(id)) { const room = ROOMS[id](); room.tune(this.tier); this.rooms.set(id, room); } // built once, then kept
    this.room = this.rooms.get(id);
    this.room.enter?.();
    this.count = 0;
    this.scene.add(this.room.group);
    this.scene.background = new THREE.Color(this.room.background);
    this.scene.fog.color.set(this.room.background);
    [this.scene.fog.near, this.scene.fog.far] = this.room.fog;
    this.frames = [];
  }

  // Builds every room and its shaders up front, so nothing stalls once you are playing.
  async warm(ids = ['ready', ...GAME_IDS]) {
    const back = this.roomId, { frames } = this;
    for (const id of [...ids.filter((r) => r !== back), back]) {
      this.setRoom(id);
      this.renderer.setRenderTarget(this.composer.readBuffer); // shaders differ for the screen and for a buffer
      const ready = this.renderer.compileAsync(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      await ready;
      this.compiled.add(id);
      this.frame(performance.now(), 0.016, null, null);
      await new Promise((r) => setTimeout(r));
    }
    this.frames = frames;
  }
  // Moves to a room, holding the picture until its shaders are built if they are not yet.
  async prepare(id) {
    this.setRoom(id);
    if (this.compiled.has(id)) return;
    this.hold = id;
    this.renderer.setRenderTarget(this.composer.readBuffer);
    const built = this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    await Promise.race([built.catch(() => {}), new Promise((r) => setTimeout(r, 4500))]);
    this.compiled.add(id);
    if (this.hold === id) this.hold = null;
  }
  // Typical milliseconds to draw one frame of the heaviest room.
  async measure() {
    const back = this.roomId, { frames } = this, gl = this.renderer.getContext(), px = new Uint8Array(4), times = [];
    this.setRoom('loadtest');
    for (let i = 0; i < 8; i++) {
      const t = performance.now();
      this.frame(t, 0.016, null, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits for the graphics card
      if (i > 1) times.push(performance.now() - t);
      await new Promise((r) => setTimeout(r));
    }
    this.setRoom(back);
    this.frames = frames;
    return times.sort((a, b) => a - b)[times.length >> 1];
  }

  setPlayers(players, me) {
    this.me = me;
    const keep = new Set(players.map((p) => p.id));
    for (const [id, a] of this.people) if (!keep.has(id)) this.drop(id, a);
    for (const p of players) {
      const self = p.id === me && !this.outside, key = p.look.join() + self; // seen from outside, you need your whole head
      let a = this.people.get(p.id);
      if (a?.key === key) { a.name = p.name; continue; }
      if (a) this.drop(p.id, a);
      a = { key, name: p.name, body: new Worker(p.look, { self }), x: 0, y: 0, z: 0, yaw: 0, speed: 0, alive: true, stride: 0 };
      this.scene.add(a.body.root);
      this.people.set(p.id, a);
      if (p.id === me) {
        if (this.hands) this.camera.remove(this.hands);
        this.hands = hands(p.look);
        this.camera.add(this.hands);
      }
    }
  }
  drop(id, a) {
    this.scene.remove(a.body.root);
    a.body.root.traverse((o) => { o.geometry?.dispose(); if (o.isLight) o.dispose?.(); });
    this.people.delete(id);
  }

  push(s) {
    const at = s.n / 60, lag = performance.now() / 1000 - at;
    if (this.offset === undefined || Math.abs(lag - this.offset) > 1) { this.offset = lag; this.frames = []; }
    this.offset = lag < this.offset ? lag : this.offset + 0.0002;
    this.late = Math.max((this.late || 0) * 0.99, lag - this.offset);
    const gap = at - (this.frames.at(-1)?.at ?? at);
    if (gap > 0 && gap < 0.3) this.gap = (this.gap ?? gap) * 0.9 + gap * 0.1;
    this.frames.push({ at, p: s.p });
    if (this.frames.length > 40) this.frames.shift();
  }

  event(e) { this.room.event?.(e); }
  // Someone loses. Their body is acted out from here on, until living() clears the room.
  kill(e, world) {
    const mine = e.id === this.me;
    this.deaths.start(e, this.people.get(e.id), mine, world);
    if (mine) { this.alive = false; this.fly = null; }
  }
  living() { this.deaths.clear(this.people); this.outside = false; }
  shove() { this.thrust = 1; this.people.get(this.me)?.body.shove(); }

  // pilot: your predicted body, or null in the menu
  frame(now, dt, pilot, state) {
    if (this.hold) { this.steps = []; if (this.hold === this.roomId) return; this.hold = null; }
    const { info } = this, eye = pilot?.ready ? pilot.eye : null;
    this.others(now, dt, pilot);
    this.deaths.update(dt, this.people, this.room.puff);
    const c = Math.cos(this.look.pitch), out = this.room.update(state, now, dt, { ...info, people: this.people, me: this.me, eye: eye || this.camera.position, look: this.look, first: this.mode === 'first', alive: this.mode === 'first' && this.alive !== false, dir: [-Math.sin(this.look.yaw) * c, Math.sin(this.look.pitch), -Math.cos(this.look.yaw) * c] });
    this.hud = this.mode === 'first' && !this.fly ? out?.hud || null : null;
    if (out?.shake) this.shake = Math.max(this.shake, out.shake);
    this.placeCamera(now, dt, pilot, eye);
    this.dust.rotation.y = Math.sin(now * 0.00003) * 0.6;
    this.dust.position.y = Math.sin(now * 0.00021) * 0.3;
    const u = this.film.uniforms;
    u.time.value = (now / 1000) % 100;
    u.cctv.value = this.mode === 'cctv' ? 1 : 0;
    this.pain = damp(this.pain || 0, 0, 3, dt);
    u.hurt.value = this.pain;
    const v = this.vision;
    u.wash.value.set(...(v ? new THREE.Color(v.stain).toArray() : [0, 0, 0]), v?.wash || 0);
    u.veil.value.set(v?.black || 0, v?.flash || 0);
    if (this.count++ % this.tier.every === 0) this.renderer.shadowMap.needsUpdate = true;
    const bright = this.renderer.toneMappingExposure;
    this.renderer.toneMappingExposure = bright * (1 + this.deaths.light * 1.6);
    this.composer.render(dt);
    this.renderer.toneMappingExposure = bright;
  }

  others(now, dt, pilot) {
    const f = this.frames, at = now / 1000 - (this.offset ?? 0) - Math.min(0.25, (this.gap || 0.034) * 1.3 + (this.late || 0));
    while (f.length > 2 && f[1].at <= at) f.shift();
    const a = f[0], b = f[1] || a, k = a && b.at > a.at ? Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at))) : 1;
    const { phase, results, positions } = this.info, winner = results?.filter((r) => r.place === 1).map((r) => r.id) || [];
    this.steps = [];
    let lamp = 0;
    for (const l of this.lamps) l.intensity = 0;
    for (const [id, m] of this.people) {
      const self = id === this.me, gone = this.deaths.get(id);
      if (gone) { // see deaths.js
        Object.assign(m, { x: gone.x, y: gone.y, z: gone.z, speed: 0, alive: false });
        m.body.root.visible = gone.y > -18 && !(self && this.mode === 'first');
        continue;
      }
      let x, y, z, yaw, pitch = 0, flags = 3;
      if (self && pilot?.ready) { ({ x, y, z } = pilot.eye); yaw = this.look.yaw; flags = (this.alive ? 1 : 0) | (pilot.body.ground ? 2 : 0); } else if (a) {
        const p = a.p.find((r) => r[0] === id), q = b.p.find((r) => r[0] === id);
        if (!p || !q) { m.body.root.visible = false; continue; }
        const jump = Math.hypot(q[1] - p[1], q[3] - p[3]) > 2.5 || q[2] - p[2] > 2;
        const mix = (i) => (jump ? q[i] : p[i] + (q[i] - p[i]) * k);
        x = mix(1); y = mix(2); z = mix(3); pitch = mix(10); flags = q[11];
        yaw = p[9] + Math.atan2(Math.sin(q[9] - p[9]), Math.cos(q[9] - p[9])) * k;
      } else { m.body.root.visible = false; continue; }
      const vx = (x - m.x) / dt, vz = (z - m.z) / dt, leap = Math.hypot(vx, vz) > 30;
      m.speed = damp(m.speed, leap ? 0 : Math.hypot(vx, vz), 14, dt);
      Object.assign(m, { x, y, z, yaw, alive: !!(flags & 1) });
      const fwd = -Math.sin(yaw) * vx - Math.cos(yaw) * vz;
      m.body.root.visible = (m.alive || y > -9) && y > -15 && !(self && (this.mode === 'menu' || this.fly));
      m.body.root.position.set(x, y, z);
      if (self && this.mode === 'first') { m.body.root.position.x += Math.sin(yaw) * 0.13; m.body.root.position.z += Math.cos(yaw) * 0.13; }
      m.body.root.rotation.y = yaw;
      const mode = (phase === 'end' || phase === 'final') && m.alive && winner.includes(id) ? 'cheer' : 'play';
      m.body.update(dt, { forward: fwd, speed: m.speed, ground: !!(flags & 2), y, pitch: self ? this.look.pitch : pitch, mode });
      if (!self && m.body.root.visible && lamp < this.lamps.length) {
        const l = this.lamps[lamp++];
        l.color.set(m.body.color);
        l.intensity = m.body.glow;
        l.position.set(x - Math.sin(yaw) * 0.3, y + 1.7, z - Math.cos(yaw) * 0.3);
      }
      if (flags & 2 && m.speed > 1.2) { m.stride += m.speed * dt; if (m.stride > 1.9) { m.stride = 0; this.steps.push({ id, x, z }); } }
    }
  }

  placeCamera(now, dt, pilot, eye) {
    const cam = this.camera, t = now / 1000;
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const s = this.settings.motion ? this.shake * this.shake * 0.05 : 0, jx = Math.sin(now * 0.057) * s, jy = Math.cos(now * 0.071) * s;
    let fov = innerWidth < innerHeight ? 92 : 76, close = 0;
    if (this.hands) this.hands.visible = this.mode === 'first' && !this.fly;
    const last = this.mode === 'first' && this.deaths.get(this.me);
    this.vision = null;
    if (last) {
      this.vision = this.deaths.camera(last, cam, this.look, this.settings.motion, now);
      this.hands.visible = !last.struck;
      this.hands.arms.forEach((h, i) => { h.position.set((i ? 1 : -1) * 0.34, -0.3 + Math.sin(now * 0.03 + i) * 0.006, -0.2); h.rotation.set(0.75, 0, (i ? 1 : -1) * -0.15); }); // hands up
    } else if (this.mode === 'first' && eye) {
      const body = pilot.body, run = body.ground ? Math.min(1, Math.hypot(body.vx, body.vz) / MOVE.walk) : 0, m = this.settings.motion ? 1 : 0;
      this.amount = damp(this.amount || 0, run, 9, dt);
      this.bob += dt * (4 + run * 6.4);
      if (body.ground && !this.wasGround) this.dip = Math.min(0.16, 0.05 + Math.abs(this.fallV || 0) * 0.013);
      this.wasGround = body.ground;
      this.fallV = body.vy;
      this.dip = damp(this.dip, 0, 9, dt);
      const strafe = body.vx * Math.cos(this.look.yaw) - body.vz * Math.sin(this.look.yaw);
      this.roll = damp(this.roll, -strafe * 0.0035 * m, 8, dt);
      const falling = eye.y < -0.6 ? Math.min(1, -eye.y / 6) : 0;
      cam.position.set(eye.x + Math.cos(this.look.yaw) * Math.sin(this.bob) * 0.026 * this.amount * m + jx, eye.y + MOVE.eye - this.dip - Math.abs(Math.sin(this.bob)) * 0.04 * this.amount * m + Math.sin(t * 1.5) * 0.004 * m + jy, eye.z - Math.sin(this.look.yaw) * Math.sin(this.bob) * 0.026 * this.amount * m);
      cam.rotation.set(this.look.pitch + Math.sin(this.bob * 2) * 0.0025 * this.amount * m, this.look.yaw, this.roll + falling * Math.sin(t * 5) * 0.25 * m);
      fov += falling * 16;
      this.thrust = Math.max(0, (this.thrust || 0) - dt * 2.4);
      const push = Math.sin(Math.min(1, (1 - this.thrust) * 3) * Math.PI) * (this.thrust > 0 ? 1 : 0), air = body.ground ? 0 : 1;
      this.air = damp(this.air || 0, air, 9, dt);
      this.hands.arms.forEach((h, i) => {
        const side = i ? 1 : -1;
        h.position.set(side * (0.27 - push * 0.09), -0.47 + push * 0.24 + this.air * 0.09 + Math.sin(this.bob + i * Math.PI) * 0.03 * this.amount, -0.14 - push * 0.34 + Math.cos(this.bob + i * Math.PI) * 0.03 * this.amount);
        h.rotation.set(push * 0.35 - 0.1, side * (0.12 - push * 0.1), side * (falling ? Math.sin(t * 14 + i) * 0.5 : 0.1));
      });
      if (this.fly) this.flyIn(dt);
    } else {
      const c = this.mode === 'menu' ? this.room.menu || this.room.spectate : this.room.spectate;
      cam.position.set(...c.pos);
      const look = this.target ??= new THREE.Vector3(...c.look);
      let want = new THREE.Vector3(...c.look);
      if (this.mode === 'cctv') { const alive = [...this.people.values()].filter((p) => p.alive && p.y > -1); if (alive.length) want.lerp(new THREE.Vector3(alive.reduce((n, p) => n + p.x, 0) / alive.length, 0.6, alive.reduce((n, p) => n + p.z, 0) / alive.length), 0.55); }
      const body = this.mode === 'cctv' && this.deaths.get(this.me); // first, where you lie
      if (body && body.t < body.kind.dark + 2.6 && body.y > -1) { want.set(body.x, 0.3, body.z); look.lerp(want, 0.2); close = 30; }
      look.lerp(want, 1 - Math.exp(-1.6 * dt));
      cam.lookAt(look);
      if (this.arrive > 0) { // stepping out of the lift
        this.arrive = Math.max(0, this.arrive - dt / 2.4);
        const k = this.arrive ** 3;
        cam.translateZ(k * 1.1);
        cam.position.y -= k * 0.25;
        cam.rotation.x += k * 0.12;
      }
      if (this.mode === 'menu') { const m = this.settings.motion ? 1 : 0; cam.position.x += Math.sin(t * 0.23) * 0.09 * m; cam.position.y += Math.sin(t * 0.31) * 0.03 * m; fov = innerWidth < innerHeight ? 84 : 62; } else fov = close || (innerWidth < innerHeight ? 96 : 68);
    }
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = damp(cam.fov, fov, 8, dt); cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  // Before a round: sweep down from the ceiling, over the plates, into your own eyes.
  startFly() { if (this.settings.motion) this.fly = { t: 0 }; }
  flyIn(dt) {
    const cam = this.camera, f = this.fly, { pos, look } = this.room.spectate;
    f.t += dt;
    const k = ease(Math.max(0, Math.min(1, (f.t - 0.7) / 2.3)));
    if (k >= 1) { this.fly = null; return; }
    const eye = cam.position.clone(), turn = cam.quaternion.clone();
    cam.position.set(...pos);
    cam.lookAt(...look);
    cam.quaternion.slerp(turn, k);
    cam.position.lerp(eye, k);
    cam.position.y += Math.sin(k * Math.PI) * 0.5;
  }
}
