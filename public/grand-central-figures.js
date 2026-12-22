// Sculpture carved from smoothly blended solids: every limb, wing and fold is
// stamped into a small distance field, and the surface is then drawn over it.
// Each solid only touches the cells around itself, which keeps this quick.
export const cone = (a, b, r, s = r, o) => ({ a, b, r, s, ...o });
export const ball = (c, radii, o) => ({ c, q: radii, ...o });
export const ring = (c, R, r, o) => ({ c, R, r, ...o });
export function sculpt([x0, y0, z0], [x1, y1, z1], h, solids) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1,
    sy = nx, sz = nx * ny, field = new Float32Array(sz * nz).fill(9);
  const clip = (v, o, n) => Math.min(n - 2, Math.max(1, Math.round((v - o) / h)));
  for (const s of solids) {
    const k = s.k ?? 0.2, pad = k + 2 * h + (s.fold ?? 0), lo = [], hi = [];
    for (let i = 0; i < 3; i++)
      if (s.a) {
        lo[i] = Math.min(s.a[i] - s.r, s.b[i] - s.s) - pad;
        hi[i] = Math.max(s.a[i] + s.r, s.b[i] + s.s) + pad;
      } else {
        const e = s.q ? s.q[i] : i === 2 ? s.r : s.R + s.r;
        lo[i] = s.c[i] - e - pad;
        hi[i] = s.c[i] + e + pad;
      }
    const i0 = clip(lo[0], x0, nx), i1 = clip(hi[0], x0, nx), j0 = clip(lo[1], y0, ny), j1 = clip(hi[1], y0, ny),
      k0 = clip(lo[2], z0, nz), k1 = clip(hi[2], z0, nz);
    const { a, b, c, q } = s, dx = a ? b[0] - a[0] : 0, dy = a ? b[1] - a[1] : 0, dz = a ? b[2] - a[2] : 0, dd = dx * dx + dy * dy + dz * dz || 1;
    const least = q ? Math.min(q[0], q[1], q[2]) : 0, turn = s.turn ?? 5, slant = s.slant ?? 0;
    for (let l = k0; l <= k1; l++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + i * h, y = y0 + j * h, z = z0 + l * h;
      let d;
      if (a) {
        const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / dd)),
          u = x - a[0] - dx * t, v = y - a[1] - dy * t, w = (z - a[2] - dz * t) * (s.flat ?? 1);
        d = Math.sqrt(u * u + v * v + w * w) - s.r - (s.s - s.r) * t;
      } else if (q) {
        const u = (x - c[0]) / q[0], v = (y - c[1]) / q[1], w = (z - c[2]) / q[2];
        d = (Math.sqrt(u * u + v * v + w * w) - 1) * least;
      } else {
        const u = Math.hypot(x - c[0], y - c[1]) - s.R;
        d = Math.sqrt(u * u + (z - c[2]) ** 2) - s.r;
      }
      if (s.fold) d += s.fold * Math.sin((x + slant * y) * turn + Math.sin(y * 1.7 + z) * 1.2);
      const at = i + j * sy + l * sz, o = field[at], m = Math.max(k - Math.abs(o - d), 0) / k;
      field[at] = Math.min(o, d) - m * m * k * 0.25;
    }
  }
  // Surface nets: one vertex in each cell the surface crosses.
  const id = new Int32Array(field.length).fill(-1), pos = [], normal = [], index = [], v = new Float32Array(8);
  const quad = (a, b, c, d, flip) => (flip ? index.push(a, c, b, b, c, d) : index.push(a, b, c, b, d, c));
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const at = i + j * sy + l * sz;
    let mask = 0;
    for (let n = 0; n < 8; n++) if ((v[n] = field[at + (n & 1) + ((n >> 1) & 1) * sy + (n >> 2) * sz]) < 0) mask |= 1 << n;
    if (!mask || mask === 255) continue;
    let px = 0, py = 0, pz = 0, count = 0;
    for (let n = 0; n < 8; n++) for (let e = 1; e < 8; e <<= 1) {
      const m = n | e;
      if (m === n || v[n] < 0 === v[m] < 0) continue;
      const t = v[n] / (v[n] - v[m]);
      px += (n & 1) + (e === 1 ? t : 0);
      py += ((n >> 1) & 1) + (e === 2 ? t : 0);
      pz += (n >> 2) + (e === 4 ? t : 0);
      count++;
    }
    id[at] = pos.length / 3;
    pos.push(x0 + (i + px / count) * h, y0 + (j + py / count) * h, z0 + (l + pz / count) * h);
    const gx = v[1] + v[3] + v[5] + v[7] - v[0] - v[2] - v[4] - v[6], gy = v[2] + v[3] + v[6] + v[7] - v[0] - v[1] - v[4] - v[5],
      gz = v[4] + v[5] + v[6] + v[7] - v[0] - v[1] - v[2] - v[3], g = Math.hypot(gx, gy, gz) || 1;
    normal.push(gx / g, gy / g, gz / g);
    if (!i || !j || !l) continue;
    const inside = v[0] < 0;
    if (inside !== v[1] < 0) quad(id[at - sy - sz], id[at - sz], id[at - sy], id[at], !inside);
    if (inside !== v[2] < 0) quad(id[at - 1 - sz], id[at - 1], id[at - sz], id[at], !inside);
    if (inside !== v[4] < 0) quad(id[at - 1 - sy], id[at - sy], id[at - 1], id[at], !inside);
  }
  return { position: new Float32Array(pos), normal: new Float32Array(normal), index: new Uint32Array(index) };
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// A muscled body from its joints. q is one eighth of the standing height.
function body(q, j, { robe = 0 } = {}) {
  const c = (a, b, r, s = r, k = 0.22) => cone(a, b, r * q, s * q, { k: k * q }),
    mid = (a, b) => mix(a, b, 0.5), hip = mid(...j.hips), chest = mid(...j.shoulders);
  const waist = mix(hip, chest, 0.42), rib = mix(hip, chest, 0.72), out = [
    c(j.hips[0], j.hips[1], 0.44, 0.44, 0.3), c(hip, waist, 0.5, 0.44, 0.3), c(waist, rib, 0.44, 0.6, 0.3),
    c(mix(j.shoulders[0], rib, 0.3), mix(j.shoulders[1], rib, 0.3), 0.42), c(...j.shoulders, 0.32),
    c(chest, j.head, 0.24, 0.2, 0.15), ball(j.head, [0.38 * q, 0.5 * q, 0.42 * q], { k: 0.08 * q }),
    ball([j.head[0], j.head[1] - 0.1 * q, j.head[2] + 0.36 * q], [0.1 * q, 0.2 * q, 0.14 * q], { k: 0.1 * q }),
  ];
  for (const i of [0, 1]) {
    out.push(c(j.shoulders[i], j.elbows[i], 0.29, 0.2), c(j.elbows[i], j.hands[i], 0.21, 0.13), ball(j.hands[i], [0.19 * q, 0.19 * q, 0.19 * q], { k: 0.1 * q }));
    out.push(c(j.hips[i], j.knees[i], 0.47, 0.29), c(j.knees[i], mix(j.knees[i], j.feet[i], 0.35), 0.28, 0.27), c(mix(j.knees[i], j.feet[i], 0.35), j.feet[i], 0.27, 0.15));
    const f = j.feet[i];
    out.push(c(f, [f[0] + (j.toe ?? 0) * q, f[1] - 0.12 * q, f[2] + 0.5 * q], 0.17, 0.13, 0.1));
  }
  if (robe) {
    // Cloth over the lap and down to the feet, in deep folds.
    const o = { k: 0.35 * q, fold: 0.12 * q, turn: 7 / q, slant: 0.5 };
    out.push(cone(j.hips[0], j.knees[0], 0.66 * q, 0.56 * q, o), cone(j.hips[1], j.knees[1], 0.66 * q, 0.56 * q, o),
      cone(j.knees[0], j.feet[0], 0.56 * q, 0.62 * q, o), cone(j.knees[1], j.feet[1], 0.56 * q, 0.62 * q, o),
      cone(hip, rib, 0.6 * q, 0.62 * q, { ...o, fold: 0.05 * q }));
  }
  return out;
}
// The crowning group, 14.6 m tall by 20 m wide, in the building's own metres:
// Mercury and his eagle over the clock, Hercules to the left, Minerva right.
export const CLOCK = { x: 0, y: 39.9, z: 1.22, r: 2 };
export function commerce() {
  const s = [], q = 1.03, y = 43.05;
  s.push(...body(q, {
    head: [-0.12, y + 7.42 * q, 0.2], shoulders: [[-0.92, y + 6.5 * q, 0], [0.86, y + 6.35 * q, 0]],
    elbows: [[-2.15, y + 6.75 * q, 0.15], [1.75, y + 5.35 * q, 0.1]], hands: [[-3.25, y + 7.35 * q, 0.35], [2.35, y + 4.35 * q, 0.55]],
    hips: [[-0.34, y + 4 * q, 0], [0.42, y + 4.12 * q, 0]], knees: [[-0.72, y + 2.25 * q, 0.55], [0.5, y + 2.15 * q, 0.1]],
    feet: [[-0.85, y + 0.45 * q, -0.05], [0.5, y + 0.25 * q, 0.05]],
  }));
  const hy = y + 7.42 * q;
  // Winged helmet, caduceus, and the cloak thrown back over his arm.
  s.push(ball([-0.12, hy + 0.32, 0.16], [0.5, 0.3, 0.52], { k: 0.08 }));
  for (const d of [-1, 1]) s.push(cone([-0.12 + d * 0.42, hy + 0.3, 0.1], [-0.12 + d * 0.85, hy + 0.85, -0.1], 0.13, 0.05, { k: 0.06 }));
  s.push(cone([2.25, y + 2.6, 0.62], [2.62, y + 6.9, 0.5], 0.08, 0.08, { k: 0.05 }), ball([2.63, y + 7, 0.5], [0.2, 0.2, 0.2], { k: 0.05 }));
  for (let i = 0; i < 9; i++) for (const d of [-1, 1]) s.push(ball([2.45 + i * 0.022 + d * Math.sin(i * 0.8) * 0.24, y + 4.7 + i * 0.24, 0.52], [0.11, 0.14, 0.11], { k: 0.08 }));
  for (const d of [-1, 1]) s.push(cone([2.6, y + 6.75, 0.5], [2.6 + d * 0.6, y + 7.05, 0.45], 0.1, 0.05, { k: 0.05 }));
  const cloak = { k: 0.3, fold: 0.13, turn: 7, slant: 0.7, flat: 1.5 };
  s.push(cone([-0.9, y + 6.4, -0.35], [-2.3, y + 6.2, -0.35], 0.4, 0.5, cloak), cone([-2.3, y + 6.2, -0.35], [-2.1, y + 3.4, -0.5], 0.5, 0.75, cloak),
    cone([0.9, y + 6.3, -0.45], [0.7, y + 1.4, -0.7], 0.55, 0.95, cloak), cone([-0.3, y + 4.1, 0.35], [0.75, y + 4.3, 0.35], 0.3, 0.36, { ...cloak, fold: 0.07 }));
  // The eagle: spread wings in ranks of feathers, head round his right leg.
  for (const d of [-1, 1]) {
    s.push(cone([d * 0.6, y + 1.9, -0.45], [d * 2.6, y + 3.25, -0.5], 0.5, 0.36, { k: 0.3, flat: 1.4 }), cone([d * 2.6, y + 3.25, -0.5], [d * 4.7, y + 2.95, -0.4], 0.36, 0.2, { k: 0.2, flat: 1.4 }));
    for (let i = 0; i < 9; i++) {
      const t = i / 8, x = d * (1.2 + 3.5 * t), top = y + 2.35 + 0.85 * Math.sin(t * 2.2);
      s.push(cone([x, top, -0.42], [x + d * (0.3 + 0.75 * t), top - 1.75 + 0.75 * t, -0.18 - 0.05 * (i % 2)], 0.24, 0.13, { k: 0.05, flat: 1.6 }));
    }
  }
  s.push(cone([-1, y + 0.9, 0.2], [-1.25, y + 2, 0.5], 0.5, 0.34, { k: 0.25 }), ball([-1.4, y + 2.35, 0.72], [0.32, 0.3, 0.34], { k: 0.15 }), cone([-1.5, y + 2.32, 0.95], [-1.72, y + 2.12, 1.2], 0.14, 0.05, { k: 0.05 }));
  // Hercules, seated and leaning on the clock.
  s.push(...body(0.86, {
    head: [-3.55, 45.75, 0.62], shoulders: [[-4.75, 44.75, 0.3], [-3.3, 44.72, 0.25]], elbows: [[-5.75, 43.7, 0.75], [-2.6, 43.75, 0.7]],
    hands: [[-6.45, 42.75, 1.15], [-2.75, 42.95, 1.25]], hips: [[-5.1, 42.15, 0.25], [-4.3, 42.1, 0.35]], knees: [[-7, 42.35, 0.9], [-5.75, 41.7, 1.25]],
    feet: [[-7.95, 40.35, 0.95], [-7.05, 39.95, 1.3]], toe: -0.4,
  }));
  // Minerva: head on her hand, a scroll across the robe.
  s.push(...body(0.86, {
    head: [3.65, 45.6, 0.62], shoulders: [[3.2, 44.6, 0.25], [4.6, 44.55, 0.25]], elbows: [[2.7, 43.45, 0.8], [5.45, 43.6, 0.75]],
    hands: [[3.15, 44.85, 0.98], [5.6, 42.95, 1.45]], hips: [[4.25, 42.1, 0.3], [5.05, 42.1, 0.2]], knees: [[5.75, 41.85, 1.25], [6.9, 42.3, 0.85]],
    feet: [[7, 39.95, 1.25], [7.9, 40.2, 0.9]], toe: 0.4,
  }, { robe: 1 }));
  s.push(ball([3.72, 46.05, 0.48], [0.46, 0.34, 0.5], { k: 0.1 }), cone([4.9, 42.95, 1.45], [6.3, 42.65, 1.5], 0.17, 0.17, { k: 0.06 }), cone([5, 42.7, 1.55], [5.5, 41.3, 1.75], 0.3, 0.34, { k: 0.05, flat: 3 }));
  // Rock, fruit, anvil, cogwheels, globe and books heaped along the pediment.
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const d of [-1, 1]) for (let i = 0; i < 46; i++) {
    const t = r(), x = 2.7 + t * 6.9, arc = 31.4 + Math.sqrt(Math.max(0, 125.4 - x * x)), e = 0.24 + 0.4 * r() * (1.1 - t * 0.5);
    s.push(ball([d * x, arc + 0.05 + r() * 0.55 * (1.2 - t), -0.35 + r() * 1.35], [e * (0.8 + r() * 0.7), e, e], { k: 0.14, fold: i % 3 ? 0.035 : 0.07, turn: 11 }));
  }
  s.push(ring([-8.35, 39.7, 0.95], 0.55, 0.2, { k: 0.06 }), ring([-8.35, 39.7, 0.95], 0.16, 0.14, { k: 0.05 }));
  for (let i = 0; i < 10; i++) s.push(ball([-8.35 + 0.8 * Math.cos(i * 0.628), 39.7 + 0.8 * Math.sin(i * 0.628), 0.95], [0.13, 0.13, 0.17], { k: 0.04 }));
  s.push(ball([8.4, 39.75, 0.85], [0.72, 0.72, 0.72], { k: 0.06 }), ring([8.4, 39.75, 0.85], 0.76, 0.07, { k: 0.04 }));
  // Clock surround: moulded ring, laurel and cornucopias.
  s.push(cone([0, CLOCK.y, -0.3], [0, CLOCK.y, 0.55], 2.05, 2.05, { k: 0.05 }), ring([0, CLOCK.y, 0.95], 2.28, 0.26, { k: 0.06 }), ring([0, CLOCK.y, 0.75], 2.68, 0.17, { k: 0.05 }));
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * 6.2832;
    s.push(ball([3.02 * Math.cos(a), CLOCK.y + 3.02 * Math.sin(a), 0.75 + 0.08 * (i % 2)], [0.27, 0.27, 0.24], { k: 0.09 }));
  }
  for (const d of [-1, 1]) for (let i = 0; i < 12; i++) {
    const t = i / 11, a = -0.5 + t * 2.4;
    s.push(ball([d * (5.1 + 1.5 * Math.cos(a) * (1 - t * 0.45) + t * 1.4), 38.25 + 0.75 * Math.sin(a), 0.8], [0.34 + 0.2 * t, 0.32, 0.3], { k: 0.16, fold: 0.05, turn: 13 }));
  }
  return sculpt([-10.4, 36.7, -1.75], [10.4, 51.9, 2.3], 0.17, s);
}
// One carved shield with its wreath and ribbons, about four metres across.
export function cartouche() {
  const s = [ball([0, 0, 0.1], [1.05, 1.4, 0.42], { k: 0.1 }), ring([0, 0.05, 0.2], 1.5, 0.2, { k: 0.1 })];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.2832;
    s.push(ball([1.62 * Math.cos(a), 1.72 * Math.sin(a), 0.28], [0.29, 0.29, 0.26], { k: 0.08, fold: 0.03, turn: 14 }));
  }
  for (const d of [-1, 1]) for (let i = 0; i < 9; i++) {
    const a = i * 0.62;
    s.push(ball([d * (1.95 + Math.cos(a) * (0.62 - i * 0.05)), 0.75 - i * 0.24 + Math.sin(a) * 0.3, 0.2], [0.3, 0.27, 0.25], { k: 0.14 }));
  }
  s.push(ball([0, 1.95, 0.35], [0.5, 0.45, 0.45], { k: 0.15 }), ball([0, -1.85, 0.3], [0.6, 0.4, 0.4], { k: 0.15, fold: 0.05, turn: 12 }));
  return sculpt([-2.95, -2.6, -0.4], [2.95, 2.7, 1], 0.16, s);
}
// Commodore Vanderbilt in his fur-lined overcoat, 2.6 m, feet at the origin.
export function commodore() {
  const q = 0.33, y = 0.05, s = body(q, {
    head: [0, y + 7.45 * q, 0.03], shoulders: [[-0.27, y + 6.45 * q, 0], [0.27, y + 6.45 * q, 0]], elbows: [[-0.42, y + 5.1 * q, 0.02], [0.44, y + 5.1 * q, 0]],
    hands: [[-0.2, y + 5.2 * q, 0.27], [0.52, y + 4 * q, 0.17]], hips: [[-0.14, y + 4 * q, 0], [0.14, y + 4 * q, 0]],
    knees: [[-0.16, y + 2.1 * q, 0.04], [0.17, y + 2.1 * q, 0.02]], feet: [[-0.18, y + 0.25 * q, 0], [0.2, y + 0.25 * q, 0.02]],
  });
  const coat = { k: 0.08, fold: 0.018, turn: 26 };
  s.push(cone([-0.12, y + 6.1 * q, -0.05], [-0.3, y + 1.5 * q, -0.07], 0.22, 0.24, coat), cone([0.12, y + 6.1 * q, -0.05], [0.3, y + 1.5 * q, -0.07], 0.22, 0.24, coat));
  s.push(ball([0, -0.02, 0], [0.5, 0.07, 0.42], { k: 0.03 }));
  return sculpt([-0.85, -0.12, -0.55], [0.85, 2.85, 0.6], 0.058, s);
}
// The cast-iron eagle on the terrace corner, saved from the older station.
export function eagle() {
  const s = [ball([0, 0.45, 0], [0.62, 0.5, 0.62], { k: 0.1 }), cone([0, 0.95, 0], [0, 2.1, 0.18], 0.42, 0.46), ball([0, 2.75, 0.42], [0.27, 0.27, 0.3], { k: 0.2 }),
    cone([0, 2.1, 0.18], [0, 2.7, 0.38], 0.36, 0.22), cone([0, 2.72, 0.65], [0, 2.55, 0.88], 0.11, 0.04, { k: 0.05 }), cone([0, 1.2, -0.2], [0, 0.5, -0.65], 0.3, 0.22)];
  for (const d of [-1, 1]) {
    s.push(cone([d * 0.3, 2.05, 0], [d * 1.2, 2.75, -0.1], 0.26, 0.2), cone([d * 1.2, 2.75, -0.1], [d * 1.95, 2.5, -0.1], 0.2, 0.12));
    for (let i = 0; i < 8; i++) s.push(cone([d * (0.4 + i * 0.2), 2.15 + 0.5 * Math.sin(i * 0.33), -0.06], [d * (0.45 + i * 0.27), 0.95 + i * 0.12, -0.12 - 0.04 * (i % 2)], 0.14, 0.07, { k: 0.04 }));
  }
  return sculpt([-2.4, -0.1, -1], [2.4, 3.2, 1.1], 0.12, s);
}
export const carve = () => ({ commerce: commerce(), cartouche: cartouche(), commodore: commodore(), eagle: eagle() });
// Loaded as a worker, it carves away from the frame and hands the stone over.
if (typeof WorkerGlobalScope !== "undefined" && globalThis instanceof WorkerGlobalScope) {
  const stones = carve();
  postMessage(stones, Object.values(stones).flatMap((g) => [g.position.buffer, g.normal.buffer, g.index.buffer]));
}
