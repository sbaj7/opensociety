// Bakes public/union-square-data.js: the surveyed plan of Union Square Park and
// the sculpture meshes. Run: node runtime/union-square.mjs
// Plan: NYC Planimetric Database, Open Space y6ja-fw4f, Sidewalk 52n9-sdep and
// Elevation Points 9uxf-ng6q (data.cityofnewyork.us). Sculpture is modelled here
// from published dimensions as blended solids, then meshed.
import { readFile, readdir, writeFile } from "node:fs/promises";
const BOX = "-73.9925 40.7335,-73.9875 40.7335,-73.9875 40.7375,-73.9925 40.7375,-73.9925 40.7335";
const metres = ([lon, lat]) => [(lon + 73.99) * 84460, (40.741 - lat) * 111054];
async function survey(id) {
  const where = encodeURIComponent(`intersects(the_geom,'POLYGON((${BOX}))')`),
    r = await fetch(`https://data.cityofnewyork.us/resource/${id}.geojson?$limit=5000&$where=${where}`);
  if (!r.ok) throw Error(`${id} ${r.status}`);
  return (await r.json()).features.map(({ properties, geometry: g }) => ({
    properties,
    rings: g.type === "Point" ? metres(g.coordinates) : (g.type === "MultiPolygon" ? g.coordinates[0] : g.coordinates).map((ring) => ring.map(metres)),
  }));
}

// The town draws roads as straight ribbons that are a little wider than the
// real carriageway in places. Paving is moved back so it never covers them.
const roads = [];
const read = async (file) => { for (const r of JSON.parse(await readFile(file)).roads) roads.push(r); };
await read("public/city.json");
for (const ix of [-1, 0]) for (const iz of [1, 2]) await read(`public/tiles/${ix}/${iz}.json`);
function clear([x, z], gap = 0.25) {
  for (let pass = 0; pass < 6; pass++) {
    let push = null, most = 1e-3;
    for (const [, path, width] of roads)
      for (let i = 1; i < path.length; i++) {
        const [a, b] = path[i - 1], [c, d] = path[i], len = Math.hypot(c - a, d - b);
        if (len < 0.05) continue;
        const u = (c - a) / len, v = (d - b) / len, s = (x - a) * u + (z - b) * v,
          l = (x - a) * v - (z - b) * u, over = width / 2 + gap - Math.abs(l);
        if (s < -3 || s > len + 3 || over < most) continue;
        most = over;
        push = [v * Math.sign(l) * over, -u * Math.sign(l) * over];
      }
    if (!push) break;
    x += push[0];
    z += push[1];
  }
  return [x, z];
}
function dense(ring, step) {
  const out = [];
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1], [c, d] = ring[i], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / step));
    for (let k = 0; k < n; k++) out.push([a + ((c - a) * k) / n, b + ((d - b) * k) / n]);
  }
  return out;
}
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  const [a, b] = points[0], [c, d] = points.at(-1), len = Math.hypot(c - a, d - b) || 1e-9;
  let far = 0, at = 0;
  points.forEach(([x, z], i) => {
    const off = len < 1e-6 ? Math.hypot(x - a, z - b) : Math.abs((x - a) * (d - b) - (z - b) * (c - a)) / len;
    if (off > far) [far, at] = [off, i];
  });
  if (far < tolerance) return [points[0], points.at(-1)];
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}
const round = (ring, k = 100) => ring.map((p) => p.map((v) => Math.round(v * k) / k));
// Open rings: no repeated last point.
const tidy = (ring, tolerance = 0.06) => {
  const half = ring.length >> 1;
  return round([...simplify(ring.slice(0, half + 1), tolerance).slice(0, -1), ...simplify([...ring.slice(half), ring[0]], tolerance).slice(0, -1)]);
};
const kerb = (ring) => tidy(dense(ring, 1).map((p) => clear(p)));

const [open, walks, heights] = await Promise.all(["y6ja-fw4f", "52n9-sdep", "9uxf-ng6q"].map(survey)),
  area = (f) => +f.properties.shape_area,
  near = (list, a) => list.reduce((best, f) => (Math.abs(area(f) - a) < Math.abs(area(best) - a) ? f : best)),
  paths = near(walks, 40456).rings,
  steps = near(walks, 4965).rings[0].slice(0, -1),
  island = near(open, 20268).rings[0],
  garden = near(walks, 9546).rings[1],
  loop = near(walks, 1506).rings,
  cross = near(walks, 649).rings[0];
const close = (ring, [x, z]) => ring.reduce((b, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(ring[b][0] - x, ring[b][1] - z) ? i : b), 0);
// The band of steps runs between a lower and an upper curve.
const turn = (ring, from, to) => { const a = close(ring, from), b = close(ring, to), out = []; for (let i = a; ; i = (i + 1) % ring.length) { out.push(ring[i]); if (i === b) return out; } };
const upper = turn(steps, [-93.17, 626.14], [-41.69, 655.13]),
  lower = turn(steps, [-38.28, 660.54], [-96.85, 623.89]).reverse();
const data = {
  PARK: kerb(near(open, 260865).rings[0]),
  ISLAND: kerb(island),
  WALKS: kerb(paths[0]),
  BEDS: paths.slice(1).filter((r) => r.length > 20).map((r) => tidy(r.slice(0, -1))),
  STEPS: [round(lower), round(upper)],
  GARDEN: tidy(garden.slice(0, -1)),
  LOOP: loop.map((r) => tidy(r.slice(0, -1))),
  CROSS: tidy(cross.slice(0, -1)),
  // Surveyed heights inside the park, metres above the sidewalk (43.0 ft).
  HEIGHTS: heights.map((f) => [...f.rings, (f.properties.elevation - 43) * 0.3048])
    .filter(([x, z, y]) => x > -97 && x < 30 && z > 505 && z < 654 && y > -0.3 && y < 3)
    .map((p) => p.map((v) => Math.round(v * 100) / 100)),
};

// --- Sculpture: smooth union of tapered capsules and ellipsoids ---
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const limb = (a, b, r, s = r, k = 0.05) => {
  const ab = sub(b, a), l = dot(ab, ab) || 1e-9;
  return [k, (p) => { const ap = sub(p, a), t = Math.max(0, Math.min(1, dot(ap, ab) / l)); return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) - r - (s - r) * t; }];
};
const chain = (points, k) => points.slice(1).map((q, i) => limb(points[i].slice(0, 3), q.slice(0, 3), points[i][3], q[3], k));
const egg = ([x, y, z], [a, b, c], k = 0.06) => [k, (p) => { const d = Math.hypot((p[0] - x) / a, (p[1] - y) / b, (p[2] - z) / c); return (d - 1) * Math.min(a, b, c); }];
const slab = ([x, y, z], [a, b, c], r = 0.02, k = 0.01) => [k, (p) => {
  const q = [Math.abs(p[0] - x) - a + r, Math.abs(p[1] - y) - b + r, Math.abs(p[2] - z) - c + r];
  return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - r;
}];
const field = (parts) => (p) => {
  let d = 9;
  for (const [k, f] of parts) {
    const e = f(p), h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
};
// Surface nets.
function mesh(f, lo, hi, step) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / step) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k),
    v = new Float32Array(n[0] * n[1] * n[2]), ids = new Int32Array(v.length).fill(-1), points = [], quads = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f([lo[0] + i * step, lo[1] + j * step, lo[2] + k * step]);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const s = [0, 0, 0];
    let c = 0;
    for (let e = 0; e < 12; e++) {
      const axis = e >> 2, u = e & 1, w = (e >> 1) & 1, a = [0, 0, 0];
      a[(axis + 1) % 3] = u;
      a[(axis + 2) % 3] = w;
      const b = [...a];
      b[axis] = 1;
      const p = v[at(i + a[0], j + a[1], k + a[2])], q = v[at(i + b[0], j + b[1], k + b[2])];
      if (p < 0 === q < 0) continue;
      a[axis] = p / (p - q);
      s[0] += a[0]; s[1] += a[1]; s[2] += a[2];
      c++;
    }
    if (!c) continue;
    ids[at(i, j, k)] = points.length;
    points.push([lo[0] + (i + s[0] / c) * step, lo[1] + (j + s[1] / c) * step, lo[2] + (k + s[2] / c) * step]);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++)
    for (let axis = 0; axis < 3; axis++) {
      const g = [i, j, k], h = [...g];
      h[axis]++;
      const p = v[at(...g)] < 0, q = v[at(...h)] < 0;
      if (p === q) continue;
      const u = (axis + 1) % 3, w = (axis + 2) % 3, id = (a, b) => { const c = [...g]; c[u] -= a; c[w] -= b; return ids[at(...c)]; },
        quad = [id(0, 0), id(1, 0), id(1, 1), id(0, 1)];
      quads.push(...(p ? quad : quad.reverse()));
    }
  return { points, quads };
}
// Stored as [vertices, quads, lowest xyz, step] then 16-bit positions and indices.
function pack({ points, quads }) {
  const lo = [0, 1, 2].map((a) => Math.min(...points.map((p) => p[a]))), hi = [0, 1, 2].map((a) => Math.max(...points.map((p) => p[a]))),
    step = Math.max(...hi.map((v, a) => v - lo[a])) / 65000,
    raw = new Uint16Array(points.length * 3 + quads.length);
  points.forEach((p, i) => p.forEach((v, a) => (raw[i * 3 + a] = Math.round((v - lo[a]) / step))));
  raw.set(quads, points.length * 3);
  return { count: points.length, lo: lo.map((v) => +v.toFixed(4)), step, raw: Buffer.from(raw.buffer).toString("base64") };
}

// Life-size horse and rider, facing +x with the rider's right hand at +z.
const leg = (z, points) => chain(points.map(([x, y, r, dz = 0]) => [x, y, z + dz, r]), 0.035);
const horse = [
  egg([-0.08, 1.22, 0], [0.62, 0.33, 0.3], 0.1), egg([-0.58, 1.3, 0], [0.36, 0.33, 0.29], 0.1), egg([0.4, 1.22, 0], [0.3, 0.35, 0.26], 0.1),
  egg([0.56, 1.14, 0], [0.18, 0.24, 0.2], 0.1),
  // Arched neck, head drawn in towards the chest and turned a little left.
  ...chain([[0.42, 1.42, 0, 0.27], [0.66, 1.68, 0, 0.215], [0.84, 1.93, -0.02, 0.155], [0.98, 2.03, -0.04, 0.115]], 0.1),
  ...chain([[0.98, 2.02, -0.04, 0.115], [1.09, 1.86, -0.06, 0.1], [1.15, 1.64, -0.09, 0.066], [1.16, 1.55, -0.1, 0.066]], 0.04),
  egg([1.0, 1.85, -0.045], [0.1, 0.13, 0.075], 0.04), limb([1.19, 1.53, -0.1], [1.15, 1.5, -0.1], 0.045, 0.04, 0.02),
  ...[-1, 1].flatMap((s) => [limb([0.955, 2.1, -0.04 + s * 0.065], [0.97, 2.245, -0.045 + s * 0.085], 0.034, 0.008, 0.02), egg([1.075, 1.93, -0.055 + s * 0.082], [0.03, 0.022, 0.016], 0.015)]),
  // Mane falls on the right, forelock between the ears.
  ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const t = i / 6, x = 0.46 + t * 0.46, y = 1.72 + t * 0.35; return limb([x - 0.05, y, 0.06], [x + 0.03 - t * 0.06, y - 0.33 + t * 0.08, 0.27 - t * 0.12], 0.05, 0.022, 0.025); }),
  limb([1.0, 2.13, -0.04], [1.1, 1.98, -0.055], 0.035, 0.015, 0.02),
  // Near hind drives back, off hind steps under; left fore lifted.
  ...leg(0.17, [[-0.62, 1.2, 0.23], [-0.6, 0.86, 0.15], [-0.86, 0.56, 0.082], [-0.8, 0.3, 0.05], [-0.8, 0.16, 0.058], [-0.74, 0.06, 0.07]]),
  ...leg(-0.17, [[-0.6, 1.2, 0.23], [-0.42, 0.86, 0.15], [-0.6, 0.53, 0.082], [-0.42, 0.29, 0.05], [-0.39, 0.16, 0.058], [-0.33, 0.06, 0.07]]),
  ...leg(0.155, [[0.42, 1.16, 0.17], [0.46, 0.8, 0.098], [0.47, 0.56, 0.072], [0.46, 0.3, 0.046], [0.46, 0.17, 0.056], [0.51, 0.06, 0.068]]),
  ...leg(-0.155, [[0.44, 1.16, 0.17], [0.7, 0.98, 0.1], [0.9, 0.88, 0.076], [0.86, 0.64, 0.046], [0.84, 0.52, 0.056], [0.77, 0.42, 0.066]]),
  // Tail carried clear, then falling.
  ...chain([[-0.9, 1.44, 0, 0.06], [-1.05, 1.36, 0, 0.085], [-1.15, 1.1, 0.01, 0.1], [-1.16, 0.8, 0.02, 0.085], [-1.1, 0.5, 0.02, 0.03]], 0.05),
  limb([-1.02, 1.3, 0.05], [-1.06, 0.62, 0.07], 0.05, 0.02, 0.03),
  // Saddle cloth, breast strap and girth.
  egg([-0.1, 1.36, 0], [0.33, 0.25, 0.325], 0.012),
  ...[-1, 1].flatMap((s) => [limb([0.12, 1.42, s * 0.3], [0.66, 1.3, s * 0.13], 0.02, 0.02, 0.01), limb([1.12, 1.62, -0.09 + s * 0.075], [0.3, 1.78, s * 0.06], 0.011, 0.011, 0.01)]),
  limb([0.66, 1.3, -0.13], [0.66, 1.3, 0.13], 0.02, 0.02, 0.01),
];
const seat = 1.62;
const rider = [
  egg([-0.12, seat + 0.03, 0], [0.19, 0.15, 0.19], 0.06), ...chain([[-0.1, seat + 0.05, 0, 0.15], [-0.07, 1.86, 0, 0.145], [-0.05, 2.06, 0, 0.16]], 0.06),
  egg([-0.05, 2.06, 0], [0.13, 0.19, 0.2], 0.05), limb([-0.07, 2.18, -0.17], [-0.07, 2.18, 0.17], 0.075, 0.075, 0.05),
  // Collar, stock, head, profile and tied-back hair.
  limb([-0.05, 2.22, 0], [-0.03, 2.36, 0], 0.075, 0.06, 0.03), egg([-0.03, 2.27, 0], [0.095, 0.04, 0.09], 0.015),
  egg([-0.02, 2.47, 0], [0.108, 0.135, 0.087], 0.03), egg([0.03, 2.415, 0], [0.066, 0.07, 0.057], 0.03), limb([0.076, 2.5, 0], [0.108, 2.455, 0], 0.014, 0.02, 0.018), egg([0.062, 2.375, 0], [0.032, 0.025, 0.032], 0.02),
  limb([0.07, 2.515, -0.03], [0.07, 2.515, 0.03], 0.018, 0.018, 0.015),
  ...[-1, 1].map((s) => egg([-0.05, 2.43, s * 0.082], [0.06, 0.055, 0.026], 0.015)), ...chain([[-0.1, 2.5, 0, 0.07], [-0.14, 2.39, 0, 0.045], [-0.17, 2.25, 0, 0.025]], 0.03),
  // Lapels, cuffs of the coat skirts spread over the horse's back.
  ...[-1, 1].flatMap((s) => [
    limb([0.05, 2.18, s * 0.035], [0.075, 1.82, s * 0.085], 0.026, 0.02, 0.012),
    ...chain([[-0.22, 1.74, s * 0.14, 0.09], [-0.42, 1.62, s * 0.24, 0.075], [-0.56, 1.45, s * 0.29, 0.035]], 0.05),
    ...chain([[-0.08, seat, s * 0.13, 0.125], [0.24, 1.5, s * 0.33, 0.1], [0.32, 1.43, s * 0.365, 0.083]], 0.03),
    ...chain([[0.32, 1.43, s * 0.365, 0.08], [0.24, 1.22, s * 0.385, 0.07], [0.19, 0.99, s * 0.4, 0.05]], 0.025),
    limb([0.27, 1.36, s * 0.375], [0.26, 1.32, s * 0.378], 0.09, 0.088, 0.008), limb([0.16, 0.935, s * 0.4], [0.36, 0.935, s * 0.43], 0.045, 0.036, 0.02),
    limb([0.24, 0.885, s * 0.35], [0.24, 0.885, s * 0.47], 0.014, 0.014, 0.008), limb([0.22, 0.89, s * 0.47], [0.1, 1.3, s * 0.36], 0.01, 0.01, 0.008),
    egg([-0.07, 2.235, s * 0.21], [0.075, 0.032, 0.075], 0.012), ...[-0.05, 0, 0.05].map((x) => limb([-0.07 + x, 2.22, s * 0.265], [-0.07 + x, 2.14, s * 0.28], 0.017, 0.017, 0.006)),
  ]),
  // Right arm raised in salute, palm open.
  ...chain([[-0.06, 2.18, 0.2, 0.078], [0.13, 2.25, 0.4, 0.064], [0.34, 2.42, 0.5, 0.046]], 0.03), limb([0.24, 2.34, 0.455], [0.27, 2.365, 0.468], 0.062, 0.062, 0.008),
  egg([0.385, 2.475, 0.52], [0.03, 0.055, 0.045], 0.02),
  ...[-1.5, -0.5, 0.5, 1.5].map((i) => limb([0.4, 2.51, 0.52 + i * 0.022], [0.43 - Math.abs(i) * 0.008, 2.6 - Math.abs(i) * 0.012, 0.52 + i * 0.034], 0.0125, 0.01, 0.006)), limb([0.385, 2.46, 0.485], [0.42, 2.51, 0.445], 0.0135, 0.0105, 0.008),
  // Left arm bent, cocked hat held at the waist.
  ...chain([[-0.07, 2.18, -0.2, 0.078], [-0.16, 1.92, -0.33, 0.066], [0.1, 1.84, -0.26, 0.05]], 0.03), egg([0.15, 1.84, -0.24], [0.055, 0.045, 0.045], 0.02),
  egg([0.13, 1.93, -0.31], [0.09, 0.055, 0.085], 0.02), ...chain([[0.0, 1.905, -0.2, 0.018], [0.02, 1.95, -0.42, 0.018], [0.26, 1.93, -0.36, 0.018], [0.0, 1.905, -0.2, 0.018]], 0.02), egg([0.12, 1.9, -0.31], [0.13, 0.018, 0.12], 0.02),
  // Sword.
  ...chain([[0.02, 1.68, -0.37, 0.02], [-0.03, 1.54, -0.385, 0.022], [-0.24, 0.92, -0.42, 0.014]], 0.01), limb([-0.05, 1.55, -0.39], [0.04, 1.57, -0.39], 0.015, 0.015, 0.008),
];
// A robed walker for the flagstaff frieze, 1 m tall, and Lincoln in a cloak.
const robed = (arm, stride) => [
  egg([0, 0.93, 0], [0.055, 0.075, 0.05], 0.02), limb([0, 0.84, 0], [0, 0.88, 0], 0.035, 0.035, 0.02),
  limb([-0.01, 0.78, -0.09], [-0.01, 0.78, 0.09], 0.055, 0.055, 0.05), ...chain([[0, 0.76, 0, 0.1], [-0.01, 0.55, 0, 0.095], [0, 0.4, 0, 0.115]], 0.05),
  ...[-1, 1].map((s) => limb([0, 0.42, s * 0.03], [s * stride, 0.05, s * 0.05], 0.085, 0.055, 0.03)),
  ...[-0.8, 0, 0.8].map((s) => limb([-0.04, 0.72, s * 0.08], [-0.13 + s * 0.05, 0.06, s * 0.07], 0.03, 0.028, 0.015)),
  ...chain([[0, 0.78, 0.12, 0.036], [0.08 + arm * 0.08, 0.62 + arm * 0.18, 0.15, 0.03], [0.2, 0.62 + arm * 0.36, 0.1, 0.024]], 0.015),
  ...chain([[0, 0.78, -0.12, 0.036], [0.05, 0.6, -0.14, 0.03], [0.15, 0.54, -0.08, 0.024]], 0.015),
];
const lincoln = [
  egg([0, 1.72, 0], [0.095, 0.125, 0.08], 0.03), egg([0.035, 1.645, 0], [0.06, 0.07, 0.055], 0.03), limb([0, 1.5, 0], [0, 1.62, 0], 0.06, 0.055, 0.03), egg([-0.03, 1.77, 0], [0.09, 0.1, 0.088], 0.02),
  limb([-0.01, 1.44, -0.17], [-0.01, 1.44, 0.17], 0.085, 0.085, 0.06), ...chain([[0, 1.36, 0, 0.16], [0, 1.1, 0, 0.14], [-0.01, 0.9, 0, 0.16]], 0.06),
  // Trousers, frock coat, then the cloak drawn across the left shoulder.
  ...chain([[0, 0.9, 0.09, 0.1], [0.03, 0.5, 0.1, 0.072], [0.02, 0.1, 0.11, 0.06]], 0.03), ...chain([[0, 0.9, -0.09, 0.1], [0.12, 0.5, -0.1, 0.072], [0.1, 0.1, -0.11, 0.06]], 0.03),
  limb([0.0, 0.04, 0.11], [0.15, 0.03, 0.13], 0.05, 0.035, 0.02), limb([0.08, 0.04, -0.11], [0.23, 0.03, -0.13], 0.05, 0.035, 0.02),
  ...[-1, 0, 1].map((s) => limb([-0.06, 0.95, s * 0.1], [-0.1, 0.5, s * 0.14], 0.1, 0.06, 0.04)),
  ...[0, 1, 2, 3].map((i) => limb([0.1 - i * 0.07, 1.42, -0.14 - i * 0.02], [0.08 - i * 0.12, 0.42 + i * 0.02, -0.26 - (i % 2) * 0.03], 0.075, 0.04, 0.03)),
  limb([0.1, 1.4, -0.12], [0.1, 1.12, 0.12], 0.06, 0.05, 0.03),
  ...chain([[0, 1.44, 0.2, 0.075], [-0.05, 1.15, 0.28, 0.062], [0.08, 0.9, 0.26, 0.048]], 0.03), limb([0.1, 0.88, 0.26], [0.13, 0.74, 0.27], 0.03, 0.025, 0.02),
  ...chain([[0, 1.44, -0.2, 0.08], [0.02, 1.16, -0.29, 0.07], [0.16, 1.18, -0.1, 0.048]], 0.03),
];
const shapes = {
  HORSE: mesh(field(horse), [-1.35, -0.06, -0.45], [1.35, 2.35, 0.45], 0.041),
  RIDER: mesh(field(rider), [-0.72, 0.8, -0.58], [0.6, 2.7, 0.66], 0.0275),
  FIGURE_A: mesh(field(robed(1, 0.08)), [-0.3, -0.06, -0.26], [0.32, 1.1, 0.26], 0.04),
  FIGURE_B: mesh(field(robed(0.1, 0.15)), [-0.35, -0.06, -0.26], [0.32, 1.1, 0.26], 0.04),
  LINCOLN: mesh(field(lincoln), [-0.45, -0.06, -0.45], [0.4, 1.95, 0.45], 0.045),
};
let out = "// Generated by runtime/union-square.mjs. Metres; x east, z south.\n";
for (const [name, value] of Object.entries(data)) out += `export const ${name} = ${JSON.stringify(value)};\n`;
for (const [name, value] of Object.entries(shapes)) {
  console.log(name, value.points.length, "vertices", value.quads.length / 2, "triangles");
  out += `export const ${name} = ${JSON.stringify(pack(value))};\n`;
}
await writeFile("public/union-square-data.js", out);
console.log(Object.entries(data).map(([k, v]) => k + " " + v.length).join(", "), (out.length / 1024).toFixed(0) + " KB");
