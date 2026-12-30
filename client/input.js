// Mouse look and keys, gamepad, or touch. read() returns the controls for one step.
import { BTN } from '/shared/move.js';

const keys = new Set(), $ = (id) => document.getElementById(id);
const stick = { id: null, ox: 0, oy: 0, f: 0, s: 0 }, drag = { id: null, x: 0, y: 0 };
let look, settings, active, jumpT = 0, actT = 0, touchJump = false, mouse = false, finger = false;
const on = (...codes) => codes.some((c) => keys.has(c));
const turn = (dx, dy, k) => { look.yaw -= dx * k; look.pitch = Math.max(-1.45, Math.min(1.45, look.pitch - dy * k)); };

export function startInput(o) {
  ({ look, settings, active } = o);
  const view = $('view');
  addEventListener('keydown', (e) => {
    if (!active() || e.target instanceof HTMLInputElement) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Space') jumpT = 8;
    if (e.code === 'KeyE' || e.code === 'KeyF') actT = 4;
    if (e.code === 'Escape' && !document.pointerLockElement) { e.preventDefault(); o.menu(); }
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouse = finger = false; });
  addEventListener('mouseup', () => { mouse = false; });
  addEventListener('mousemove', (e) => { if (document.pointerLockElement === view && active()) turn(e.movementX, e.movementY, 0.0008 + settings.mouse * 0.00005); });
  view.addEventListener('mousedown', (e) => {
    if (!active() || document.body.classList.contains('touch')) return;
    if (document.pointerLockElement !== view) lock(); else if (e.button === 0) { actT = 4; mouse = true; }
  });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && active()) o.menu(); });

  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    document.body.classList.add('touch');
    if (!active() || e.target !== view) return;
    if (e.clientX < innerWidth * 0.45 && stick.id === null) {
      Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, f: 0, s: 0 });
      Object.assign($('stick').style, { display: 'block', left: `${e.clientX}px`, top: `${e.clientY}px` });
      $('stick').firstElementChild.style.transform = '';
    } else if (drag.id === null) Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY });
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy), k = d > 48 ? 48 / d : 1;
      stick.s = (dx * k) / 48; stick.f = (-dy * k) / 48;
      $('stick').firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    } else if (e.pointerId === drag.id) { turn(e.clientX - drag.x, e.clientY - drag.y, 0.0025 + settings.mouse * 0.00007); drag.x = e.clientX; drag.y = e.clientY; }
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
    if (e.pointerId === stick.id) { Object.assign(stick, { id: null, f: 0, s: 0 }); $('stick').style.display = 'none'; }
    if (e.pointerId === drag.id) drag.id = null;
    if (e.pointerId === finger) finger = false;
  });
  $('tJump').addEventListener('pointerdown', () => { jumpT = 8; touchJump = true; });
  $('tAct').addEventListener('pointerdown', (e) => { actT = 4; finger = e.pointerId; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
}

export function lock() {
  if (document.body.classList.contains('touch')) return;
  try { $('view').requestPointerLock?.()?.catch?.(() => {}); } catch { /* the browser will allow it on the next click */ }
}

let before = {};
export function read() {
  if (!active()) { jumpT = actT = 0; return { f: 0, s: 0, yaw: look.yaw, pitch: look.pitch, b: 0 }; }
  let hold = mouse || finger !== false || on('KeyE', 'KeyF');
  let f = stick.f + on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), s = stick.s + on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
  const p = [...(navigator.getGamepads?.() || [])].find(Boolean);
  if (p) {
    const dead = (v) => (Math.abs(v || 0) < 0.16 ? 0 : v), down = (i) => !!p.buttons[i]?.pressed, now = { j: down(0), a: down(2) || down(7) };
    s += dead(p.axes[0]); f -= dead(p.axes[1]);
    turn(dead(p.axes[2]) * 14, dead(p.axes[3]) * 11, 0.0012 + settings.mouse * 0.00005);
    if (now.j && !before.j) jumpT = 8;
    if (now.a && !before.a) actT = 4;
    before = now;
    hold ||= now.a;
  }
  const b = (jumpT-- > 0 ? BTN.jump : 0) | (actT-- > 0 ? BTN.act : 0) | (hold ? BTN.hold : 0), r = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100;
  return { f: r(f), s: r(s), yaw: look.yaw, pitch: look.pitch, b };
}
export const clearJump = () => { jumpT = 0; };
