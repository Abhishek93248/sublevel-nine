// Sizes and collision of each room, shared by the rules and the graphics.
export const FLOOR = { cols: 6, rows: 8, size: 1.9, count: 48 };
export const tilePos = (i) => [((i % 6) - 2.5) * FLOOR.size, (Math.floor(i / 6) - 3.5) * FLOOR.size];
export function tileAt(x, z) {
  const c = Math.floor(x / FLOOR.size + 3), r = Math.floor(z / FLOOR.size + 4);
  return c < 0 || r < 0 || c > 5 || r > 7 ? -1 : r * 6 + c;
}
export const CHAMBER = { x: 7.6, z: 9.6, height: 6.6 };
export const READY = { x: 4.4, z: 5.2, height: 3.5 };
// Each worker's ready lever, two on each side wall.
export const LEVERS = [[-4.4, -1.8], [4.4, -1.8], [-4.4, 1.3], [4.4, 1.3]];

export const readyWorld = { x: READY.x, z: READY.z, boxes: [[0, 0.2, 0.75, 1.1]], floor: () => 0 };
export function chamberWorld(isUp) {
  return {
    x: CHAMBER.x, z: CHAMBER.z, boxes: [],
    floor(x, z) {
      // A little of the body overhanging a tile's edge still counts as standing on it.
      for (const [ox, oz] of [[0, 0], [0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14]]) {
        const i = tileAt(x + ox, z + oz);
        if (i >= 0 && isUp(i)) return 0;
      }
      return null;
    },
  };
}
