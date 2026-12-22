import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";
// Madison Green (1982), lot 367791. The survey traces its balconies, so the
// tower is that outline without them and every stack hangs where it was
// surveyed. Bays, spandrels and railings follow street photographs.
export const LOT = 367791;
const OUTLINE = [
  [83.47, -13.34], [124.76, 9.49], [115.75, 25.81], [96.85, 15.35],
  [89.27, 28.9], [92.56, 30.72], [87.37, 40.11], [72.8, 32.06],
];
// Middle of each balcony stack, with the outline edge it hangs from.
const STACKS = [
  [95.46, -6.7, 0], [107.9, 0.1, 0], [120.3, 7, 0], [110.1, 22.7, 2],
  [82.1, 37.2, 6], [74.08, 26.6, 7], [76.53, 16, 7], [79.8, 2.15, 7],
  [82.2, -8.3, 7],
];
const SHOP = 4.5, FIRST = 7.4, FLOOR = 2.8, FLOORS = 28, ROOF = 87,
  RECESS = 0.24;

export function madisonGreen(renderer) {
  const kit = masonry(renderer, {
      brick: true, shaft: 0xc9ad8b, plain: 0xb3aca1, glass: 0xb9c7d2,
    }),
    { group, mats, put, P, wall, opening, stamp, slab } = kit;
  mats.metal.color.set(0x2b211b); // dark bronze
  mats.metal.metalness = 0.3;
  mats.rail = rail();
  const flat = [[0, 0], [0, 1], [1, 1], [1, 0]],
    top = FIRST + FLOORS * FLOOR,
    edges = OUTLINE.map((p, i) => straight(p, OUTLINE[(i + 1) % OUTLINE.length]));

  for (const f of edges) {
    const count = Math.max(1, Math.round(f.len / 4.25)),
      w = f.len / count;
    for (let i = 0; i < count; i++) {
      const u = i * w,
        a = u + 0.58,
        b = u + w - 0.58,
        c = (a + b) / 2;
      // Brick piers run unbroken from pavement to parapet.
      wall(f, u, a, 0, ROOF, "shaft", 0, 0);
      wall(f, b, u + w, 0, ROOF, "shaft", 0, 0);
      for (const [at, back] of [[a, 0], [b, 1]]) {
        const near = P(f, at, 0, 0), deep = P(f, at, -RECESS, 0),
          [q, r] = back ? [deep, near] : [near, deep],
          up = ([x, , z]) => [x, top, z];
        put("shaft", [q, up(q), up(r), r], [[0, 0], [0, top / 1.6], [0.15, top / 1.6], [0.15, 0]]);
      }
      // Shops, then a brick band with ventilation louvres.
      opening(f, a, b, 0, SHOP, { c, w: b - a - 0.16, sill: 0.35, head: 3.7, mat: "metal", row: 3, off: -RECESS * 3, deep: 0.1 });
      put("metal", [P(f, a, -RECESS * 3, SHOP), P(f, a, 0, SHOP), P(f, b, 0, SHOP), P(f, b, -RECESS * 3, SHOP)], flat);
      wall(f, a, b, SHOP, FIRST, "shaft", -0.06, 0);
      for (let k = 0; k < 5; k++)
        stamp("block", f, c, -0.03, SHOP + 0.65 + k * 0.17, b - a - 0.5, 0.09, 0.12, "metal");
      for (let k = 0; k < FLOORS; k++) {
        const y = FIRST + k * FLOOR;
        opening(f, a, b, y, y + FLOOR, { c, w: b - a - 0.06, sill: y + 0.82, head: y + FLOOR - 0.05, mat: "metal", row: 1, off: -RECESS, deep: 0.07 });
      }
      wall(f, a, b, top, ROOF, "shaft", 0, 0);
      put("shaft", [P(f, a, -RECESS, top), P(f, a, 0, top), P(f, b, 0, top), P(f, b, -RECESS, top)], flat);
    }
    // Recessed joints scored across the piers at every other storey.
    for (let k = 0; k <= FLOORS; k += 2) {
      const y = FIRST + k * FLOOR - 0.03;
      for (let i = 0; i <= count; i++)
        stamp("block", f, Math.min(f.len - 0.3, Math.max(0.3, i * w)), 0.004, y, i % count ? 1.16 : 0.6, 0.035, 0.012, "metal");
    }
    stamp("block", f, f.len / 2, -0.12, ROOF + 0.05, f.len, 0.14, 0.42);
  }

  const DEEP = 1.8, WIDE = 2.75;
  for (const [x, z, e] of STACKS) {
    const f = edges[e],
      [x0, z0] = f.at(0, 0),
      [x1, z1] = f.at(1, 0),
      u = (x - x0) * (x1 - x0) + (z - z0) * (z1 - z0),
      a = u - WIDE / 2,
      b = u + WIDE / 2;
    for (let k = 1; k < FLOORS; k++) {
      const y = FIRST + k * FLOOR;
      stamp("block", f, u, DEEP / 2, y - 0.08, WIDE, 0.17, DEEP);
      const fence = (p, q, len) =>
        put("rail", [[p[0], y, p[2]], [p[0], y + 1.08, p[2]], [q[0], y + 1.08, q[2]], [q[0], y, q[2]]],
          [[0, 0], [0, 1], [len, 1], [len, 0]]);
      const A = P(f, a, 0, y), B = P(f, a, DEEP - 0.05, y),
        C = P(f, b, DEEP - 0.05, y), E = P(f, b, 0, y);
      fence(A, B, DEEP);
      fence(B, C, WIDE);
      fence(C, E, DEEP);
      stamp("block", f, u, DEEP - 0.05, y + 1.08, WIDE, 0.06, 0.07, "metal");
      for (const at of [a, b])
        stamp("block", f, at, DEEP / 2, y + 1.08, 0.07, 0.06, DEEP, "metal");
    }
  }
  slab(OUTLINE, ROOF - 0.7, "roof");
  return kit.finish();

  // One metre of balustrade: slim bars between two rails.
  function rail() {
    const c = document.createElement("canvas"),
      g = c.getContext("2d");
    c.width = c.height = 128;
    g.fillStyle = "#29211c";
    for (let x = 0; x < 128; x += 16) g.fillRect(x + 5, 0, 5, 128);
    g.fillRect(0, 0, 128, 8);
    g.fillRect(0, 112, 128, 8);
    const map = new T.CanvasTexture(c);
    map.wrapS = T.RepeatWrapping;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return new T.MeshLambertMaterial({
      map, transparent: true, alphaTest: 0.12, side: T.DoubleSide,
    });
  }
}
