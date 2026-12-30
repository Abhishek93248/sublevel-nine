// First-person movement. The server and every browser run this same function:
// the browser to respond instantly, the server to decide what really happened.
export const STEP = 1 / 60;
export const MOVE = { walk: 4.7, jump: 6.3, gravity: 18, radius: 0.36, eye: 1.62, shoveReach: 1.75, shoveForce: 9.5, shoveWait: 0.9 };
export const BTN = { jump: 1, act: 2, hold: 4 }; // act: one press; hold: down for as long as the button is
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// world: { x, z } half size of the walls, boxes: [x, z, halfX, halfZ], floor(x, z) -> height or null,
// and optionally push(x) -> speed of the belt underfoot along z, pace(p) -> how much faster than usual p walks,
// grip: how quickly feet follow the controls, drive: steer like a truck, fixed(p) -> p is strapped in and cannot walk
// i: { f, s, yaw, pitch, b } forward, sideways, look direction, buttons
export function movePlayer(p, i, world) {
  if (world.fixed?.(p)) { p.vx = p.vy = p.vz = p.kx = p.kz = 0; p.ground = true; return; }
  if (world.drive) i = { ...i, s: 0, f: Math.max(-0.5, i.f), b: 0 };
  const dt = STEP, sin = Math.sin(i.yaw), cos = Math.cos(i.yaw);
  const n = Math.max(1, Math.hypot(i.f, i.s)) / (world.pace?.(p) ?? 1);
  const wx = ((-sin * i.f + cos * i.s) / n) * MOVE.walk, wz = ((-cos * i.f - sin * i.s) / n) * MOVE.walk;
  const ease = 1 - Math.exp(-(p.ground ? world.grip ?? 13 : 3.2) * dt);
  p.vx += (wx - p.vx) * ease;
  p.vz += (wz - p.vz) * ease;
  if (i.b & BTN.jump && p.ground) { p.vy = MOVE.jump; p.ground = false; }
  p.vy -= MOVE.gravity * dt;
  p.x += (p.vx + p.kx) * dt;
  p.z += (p.vz + p.kz + (p.y > -0.3 && world.push ? world.push(p.x) : 0)) * dt;
  const oldY = p.y;
  p.y += p.vy * dt;
  const fade = Math.exp(-(p.ground ? 6.5 : 1.6) * dt);
  p.kx *= fade;
  p.kz *= fade;

  p.x = clamp(p.x, -world.x + MOVE.radius, world.x - MOVE.radius);
  p.z = clamp(p.z, -world.z + MOVE.radius, world.z - MOVE.radius);
  for (const [bx, bz, hx, hz] of world.boxes) {
    const dx = p.x - bx, dz = p.z - bz, ox = hx + MOVE.radius - Math.abs(dx), oz = hz + MOVE.radius - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz;
  }

  const floor = world.floor(p.x, p.z);
  if (floor !== null && p.vy <= 0 && p.y <= floor && oldY >= floor - 0.3) {
    p.y = floor;
    p.vy = 0;
    p.ground = true;
  } else p.ground = false;
}
