import * as T from "./three.module.min.js";
import { SIGN_A, SIGN_B, animate, clear, odometer, person } from "./crew.js?v=1";
// Vans, box trucks, city buses and every ambient vehicle's brake lamps, in
// metres with +z forward and the driver at +x. Cars come from fleet.js. Each
// kind is a painted body, clear glass, vertex-coloured details (cab, saloon,
// wheels, trim, lamps) and a glow drawn only while braking.
const GLASS = 0x10161c, RUBBER = 0x131416, TRIM = 0x17181b, CHROME = 0xa9adb0,
  HEAD = 0xfff4d8, TAIL = 0x7a0d12, WHITE = 0xffffff, PLATE = 0xe8c23a, SEAM = 0x0b0c0f;
const UP = new T.Vector3(0, 1, 0);

const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
// A straight round bar between two points: poles, wipers, mirror arms.
function bar(a, b, r, sides = 6) {
  const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A);
  return new T.CylinderGeometry(r, r, d.length(), sides)
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize()))
    .translate(...A.addScaledVector(d, 0.5).toArray());
}
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const mix = (a, b, t) => a + (b - a) * t;
// Straight interpolation through rows of [at, ...values].
function along(rows, at) {
  let i = 1;
  while (i < rows.length - 1 && at > rows[i][0]) i++;
  const a = rows[i - 1], b = rows[i], t = Math.min(1, Math.max(0, (at - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, k) => mix(v, b[k + 1], t));
}
// A quad grid through point(i, j); keep(i, j) drops cells for openings.
function sheet(n, m, point, flip = false, keep = null) {
  const pos = [], index = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      pos.push(...point(i, j));
      if (!i || !j || (keep && !keep(i - 1, j - 1))) continue;
      const d = i * m + j, c = d - 1, b = d - m, a = b - 1;
      index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
// Flat polygon facing `side` along x, given as [z, y] points.
function panel(points, x, side) {
  const g = new T.ShapeGeometry(new T.Shape(points.map(([z, y]) => new T.Vector2(-side * z, y))));
  return g.rotateY((side * Math.PI) / 2).translate(x, 0, 0);
}
function kit() {
  const layers = { brake: [], paint: [], glass: [], detail: [] };
  const add = (layer, g, color = WHITE, hub = [0, 0, 0, 0]) => layers[layer].push([g, color, hub]);
  return {
    layers,
    paint: (g, color) => add("paint", g, color),
    glass: (g, color = GLASS) => add("glass", g, color),
    trim: (g, color = TRIM, lit = 0) => add("detail", g, color, [0, 0, 0, lit]),
    brake: (g) => add("brake", g),
    crew: (g, color, role, lit = 0) => add("detail", g, color, [0, 0, role, lit]),
    turn: (g, color, z, r) => add("detail", g, color, [z, r, 0, 0]),
  };
}
function merge(parts) {
  const data = { position: [], normal: [], color: [], hub: [] }, index = [], c = new T.Color();
  for (const [g, tone, hub] of parts) {
    const n = g.attributes.position.count, start = data.position.length / 3;
    for (const name of ["position", "normal"]) for (const v of g.attributes[name].array) data[name].push(v);
    c.set(tone);
    for (let i = 0; i < n; i++) data.color.push(c.r, c.g, c.b), data.hub.push(...hub);
    if (g.index) for (const i of g.index.array) index.push(start + i);
    else for (let i = 0; i < n; i++) index.push(start + i);
  }
  const out = new T.BufferGeometry();
  for (const [name, values] of Object.entries(data))
    if (name !== "hub" || values.some(Boolean))
      out.setAttribute(name, new T.Float32BufferAttribute(values, name === "hub" ? 4 : 3));
  out.setIndex(index);
  return out;
}
// Tyre, rim and pressed disc. `face` is the outer face of the tyre; `dish` is
// how far the disc sits inside it (deep on a bus's twin rear wheels).
function wheel(k, side, z, { r, rim, wide, face, dish, holes, metal, well, arch }) {
  const lathe = (rows, n = 28) => new T.LatheGeometry(rows.map(([a, b]) => new T.Vector2(a, b)).reverse(), n);
  const turn = (g, color) => k.turn(g.rotateZ((-side * Math.PI) / 2).translate(side * face, r, z), color, z, r);
  const side0 = r - rim;
  turn(lathe([[rim, -0.02], [rim + side0 * 0.12, -0.004], [rim + side0 * 0.55, 0], [r - 0.03, -0.012], [r - 0.006, -0.03], [r, -0.055], [r, -wide]]), RUBBER);
  // Raised lettering band catches the light and makes the roll readable.
  turn(new T.RingGeometry(rim + side0 * 0.36, rim + side0 * 0.42, 26, 1, 0.3, 1.1).rotateX(-Math.PI / 2).translate(0, 0.003, 0), 0x2c2e31);
  turn(new T.RingGeometry(rim + side0 * 0.36, rim + side0 * 0.42, 26, 1, 3.4, 0.8).rotateX(-Math.PI / 2).translate(0, 0.003, 0), 0x2c2e31);
  turn(lathe([[rim * 0.8, -dish], [rim * 0.9, -dish * 0.8], [rim * 0.93, -0.03], [rim * 0.99, -0.004], [rim + 0.006, -0.014]]), metal);
  turn(lathe([[0, -dish + 0.05], [rim * 0.3, -dish + 0.05], [rim * 0.36, -dish + 0.02], [rim * 0.6, -dish + 0.025], [rim * 0.82, -dish]]), metal);
  for (let i = 0; i < holes; i++) {
    const a = (i * Math.PI * 2) / holes, at = (g, q, b = a) => g.translate(Math.sin(b) * q, 0, Math.cos(b) * q);
    turn(at(new T.CircleGeometry(rim * 0.085, 9).rotateX(-Math.PI / 2).translate(0, -dish + 0.028, 0), rim * 0.65), 0x08090a);
    turn(at(new T.CylinderGeometry(rim * 0.032, rim * 0.036, 0.03, 6).translate(0, -dish + 0.04, 0), rim * 0.46, a + Math.PI / holes), 0x6f7478);
  }
  turn(new T.CylinderGeometry(rim * 0.2, rim * 0.23, 0.05, 14).translate(0, -dish + 0.07, 0), 0x74797d);
  k.trim(new T.CylinderGeometry(arch - 0.004, arch - 0.004, 0.62, 24).rotateZ(Math.PI / 2), 0x050506);
  const drum = k.layers.detail.at(-1)[0].translate(side * (well - 0.31), r, z).attributes.position;
  // A liner joins the well to the opening in the body.
  const lip = [side * (well - 0.02), side * (face + 0.02)], low = Math.asin(Math.max(-1, (0.33 - r) / arch));
  k.trim(sheet(15, 2, (i, j) => {
    const a = mix(low, Math.PI - low, i / 14);
    return [lip[j], r + (arch + 0.004) * Math.sin(a), z + (arch + 0.004) * Math.cos(a)];
  }, side > 0), 0x070708);
  // Stop the well at the sill, so no black disc shows below the body.
  for (let i = 0; i < drum.count; i++) drum.setY(i, Math.max(0.33, drum.getY(i)));
}
// 5 x 7 dot-matrix lettering, one quad for each run of lit lamps.
const FONT = {
  A: "0e11111f111111", C: "0e11101010110e", E: "1f10101e10101f", H: "1111111f111111", I: "0e04040404040e",
  L: "1010101010101f", M: "111b1515111111", P: "1e11111e101010", R: "1e11111e141211", S: "0f10100e01011e",
  T: "1f040404040404", V: "11111111110a04", 0: "0e11131519110e", 2: "0e11010204081f", 3: "1f02040201110e",
  "-": "0000001f000000", " ": "00000000000000",
};
function lamps(text, pitch) {
  const pos = [], index = [], width = text.length * 6 - 1;
  [...text].forEach((ch, n) => {
    for (let row = 0; row < 7; row++) {
      const bits = parseInt(FONT[ch].slice(row * 2, row * 2 + 2), 16);
      for (let a = 0; a < 5; a++) {
        if (!((bits >> (4 - a)) & 1)) continue;
        let b = a;
        while (b < 4 && (bits >> (3 - b)) & 1) b++;
        const x0 = (n * 6 + a - width / 2) * pitch, x1 = (n * 6 + b + 0.86 - width / 2) * pitch,
          y1 = (3.5 - row) * pitch, y0 = y1 - pitch * 0.86, k = pos.length / 3;
        pos.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0);
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
        a = b;
      }
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- vans
const VAN = { r: 0.35, arch: 0.42, axles: [-1.77, 1.98], tail: -2.92 };
// The windshield plane, shared with its pillars, wipers and seal.
const screen = (y) => 2.04 - ((y - 1.3) * 0.67) / 1.02;
function cabover(k, boxy) {
  const { r, arch, axles } = VAN, tail = boxy ? 0.42 : VAN.tail;
  const FLANK = [[0, 0.93, 0], [0.1, 0.985, 0.06], [0.3, 1, 0.3], [0.48, 1, 0.55], [0.6, 0.992, 0.75],
    [0.72, 0.968, 0.9], [0.84, 0.86, 0.985], [1, 0, 1.0]];
  const shell = [[tail, 1.0, 0.36, 1.32], [1.55, 1.0, 0.36, 1.32], [2.02, 0.99, 0.35, 1.3], [2.4, 0.965, 0.33, 1.22],
    [2.7, 0.93, 0.31, 1.15], [2.86, 0.87, 0.3, 1.08], [2.95, 0.77, 0.32, 1.0], [2.975, 0.68, 0.36, 0.95]];
  const flank = (z, side, s, out = 0) => {
    const [w, low, high] = along(shell, z), [x, t] = along(FLANK, s);
    let y = mix(low, high, t);
    for (const c of axles) {
      const d = Math.abs(z - c);
      if (d < arch) y = Math.max(y, r + Math.sqrt(arch * arch - d * d));
    }
    return [side * (x * w + out), y, z];
  };
  const HOUSE = [[0, 1, 0], [0.3, 0.99, 0.35], [0.6, 0.972, 0.68], [0.72, 0.95, 0.85], [0.8, 0.9, 0.94], [0.88, 0.74, 0.985], [1, 0, 1]];
  const roof = [[-2.92, 0.985, 2.44], [-2.84, 1, 2.5], [-0.8, 1, 2.56], [0.7, 0.985, 2.53], [1.1, 0.965, 2.45], [1.36, 0.94, 2.33]];
  const house = (z, side, s, out = 0) => {
    const [w, high] = along(roof, z), [x, t] = along(HOUSE, s), y = mix(1.29, high, t);
    return [side * (x * w * (1 - 0.055 * (y - 1.3)) + out), y, z];
  };
  const skin = (layer, point, zs, ss, color, out) => {
    for (const side of [-1, 1])
      k[layer](sheet(zs.length, ss.length, (i, j) => point(zs[i], side, ss[j], out), side < 0), color);
  };
  const RISE = [0, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.66, 0.72, 0.78, 0.84, 1];
  const ring = axles.flatMap((c) => span(0, Math.PI, 12).map((a) => c - arch * 1.0001 * Math.cos(a))).filter((z) => z > tail);
  const long = [...new Set([...span(tail, 2.02, boxy ? 7 : 16), ...span(2.02, 2.975, 9), ...ring])].sort((a, b) => a - b);
  skin("paint", flank, long, RISE);
  const TOP = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.66, 0.72, 0.76, 0.8, 0.84, 0.88, 1];
  if (!boxy) skin("paint", house, [-2.92, -2.88, -2.84, ...span(-2.7, 0.56, 10)], TOP);
  skin("paint", house, span(boxy ? 0.42 : 0.56, 1.36, 6), [0.56, 0.6, 0.66, 0.72, 0.76, 0.8, 0.84, 0.88, 1]);
  if (boxy) skin("paint", house, [0.42, 0.56], [0, 0.3, 0.62]);
  // Noses and tails are single flat pressings.
  const cap = (at, ss, z, face) => {
    const points = [1, -1].map((side) => ss.map((s) => at(z, side, s)));
    const rim = [...points[0], ...points[1].reverse()].map(([x, y]) => new T.Vector2(x, y));
    const g = new T.ShapeGeometry(new T.Shape(rim));
    if (face < 0) g.rotateY(Math.PI).scale(-1, 1, 1);
    if (face < 0) for (let i = 0, a = g.index.array; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]];
    if (face < 0) for (let i = 0; i < g.attributes.normal.count; i++) g.attributes.normal.setXYZ(i, 0, 0, -1);
    k.paint(g.translate(0, 0, z));
  };
  cap(flank, RISE, 2.975, 1);
  if (!boxy) {
    cap(flank, RISE, tail, -1);
    cap(house, TOP, tail, -1);
  }
  // Windshield, bowed 40 mm, inside painted pillars and a black seal.
  const wide = (y) => 0.945 - (y - 1.3) * 0.07;
  k.glass(sheet(9, 5, (i, j) => {
    const y = mix(1.33, 2.34, j / 4), u = i / 4 - 1;
    return [-u * wide(y), y, screen(y) + 0.045 * (1 - u * u)];
  }));
  const cowl = (y, u) => [u * wide(y), y, screen(y) + 0.05 * (1 - u * u) + 0.012];
  for (let i = 0; i < 6; i++) {
    const u = i / 3 - 1;
    k.trim(bar(cowl(1.335, u), cowl(1.335, u + 1 / 3), 0.02), RUBBER);
    k.trim(bar(cowl(2.33, u), cowl(2.33, u + 1 / 3), 0.016), RUBBER);
  }
  for (const [x, u] of [[-0.5, 0.06], [0.28, 0.84]]) {
    k.trim(bar([x, 1.34, screen(1.34) + 0.07], cowl(1.375, u - 0.42), 0.009), SEAM);
    k.trim(bar(cowl(1.36, u - 0.62), cowl(1.42, u + 0.02), 0.011), SEAM);
  }
  for (const s of [-1, 1]) {
    const x = (y) => house(1, s, 0)[0] * (1 - 0.055 * (y - 1.3));
    k.paint(bar([s * 0.95, 1.2, screen(1.3) - 0.03], [s * 0.885, 2.31, screen(2.31) - 0.02], 0.042, 8));
    // Door glass drops toward the mirror, as on most full-size vans.
    const pane = [[0.6, 1.36], [1.32, 1.36], [1.45, 1.3], [1.95, 1.3], [1.5, 2.06], [0.6, 2.06]];
    const g = panel(pane, 0, s), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, x(p.getY(i)) - s * 0.012);
    k.glass(g);
    for (let i = 0; i < pane.length; i++) {
      const [a, b] = [pane[i], pane[(i + 1) % pane.length]];
      k.trim(bar([x(a[1]), a[1], a[0]], [x(b[1]), b[1], b[0]], 0.014, 5), RUBBER);
    }
    // Shut lines pressed into the flank: cab door, and a slider on the kerb.
    const seam = (z, ss = [0.12, 0.3, 0.5, 0.62, 0.72], at = flank) => {
      for (let i = 1; i < ss.length; i++) k.trim(bar(at(z, s, ss[i - 1], 0.001), at(z, s, ss[i], 0.001), 0.0065, 4), SEAM);
    };
    const sill = (z0, z1, q) => {
      const zs = span(z0, z1, 6);
      for (let i = 1; i < zs.length; i++) k.trim(bar(flank(zs[i - 1], s, q, 0.001), flank(zs[i], s, q, 0.001), 0.0065, 4), SEAM);
    };
    seam(0.52); seam(1.5, [0.12, 0.3, 0.5, 0.62, 0.7]);
    sill(0.52, 1.5, 0.12);
    seam(0.5, [0, 0.3, 0.6, 0.68], house);
    if (!boxy) {
      const slide = [0, 0.3, 0.6, 0.7];
      if (s < 0) {
        seam(-0.95); seam(-0.95, slide, house); sill(-0.95, 0.5, 0.12);
        k.trim(box(0.03, 0.035, 1.6, s * 1.0, 1.42, -1.75), 0x26282b);
        k.trim(box(0.03, 0.05, 0.2, s * 1.012, 1.2, -0.78), 0x26282b);
      } else {
        const z = -2.35;
        k.trim(box(0.01, 0.2, 0.2, s * 1.0, 1.02, z), 0x8b8e90);
      }
      // Pressed panel swages along the load bay.
      for (const y of [1.55, 2.12])
        k.trim(box(0.008, 0.012, 1.55, s * (0.998 * (1 - 0.055 * (y - 1.3)) - 0.004), y, -1.95), 0x3b3e42);
    }
    k.trim(box(0.035, 0.045, 0.2, s * 1.008, 1.17, 0.68), 0x26282b);
    // Rubbing strip, broken by the wheel arches.
    for (const [a, b] of boxy ? [[0.45, 1.5]] : [[-2.86, -2.24], [-1.3, 0.46], [0.58, 1.5]])
      k.trim(box(0.03, 0.12, b - a, s * 1.0, 0.72, (a + b) / 2), 0x222427);
    k.trim(box(0.05, 0.1, (boxy ? 1.1 : 2.8), s * 0.94, 0.38, boxy ? 0.98 : 0.1), 0x1a1b1d);
    // Mirrors on stub arms ahead of the door glass.
    k.trim(bar([s * 0.97, 1.42, 1.72], [s * 1.13, 1.5, 1.74], 0.03), RUBBER);
    k.trim(new T.CapsuleGeometry(0.095, 0.15, 4, 10).scale(1, 1, 0.6).translate(s * 1.18, 1.6, 1.74), 0x1e2023);
    k.trim(new T.PlaneGeometry(0.15, 0.22).rotateY(Math.PI).translate(s * 1.18, 1.61, 1.68), 0x59636e);
    // Headlamps wrap the corner of the nose.
    const lampAt = (t, y, out = 0) => {
      const path = [[0, 0.46, 2.978], [0.42, 0.68, 2.978], [0.56, 0.775, 2.952], [0.75, 0.872, 2.862], [1, 0.932, 2.7]];
      const [x, z] = along(path, t);
      return [s * (x + out * Math.min(1, t * 1.4)), y, z + out * (1.2 - t)];
    };
    const lens = (t0, t1, y0, y1, out, color, lit) => {
      const g = sheet(9, 2, (i, j) => lampAt(mix(t0, t1, i / 8), j ? y1 : y0, out), s > 0);
      k.trim(g, color, lit);
    };
    lens(0, 0.98, 0.72, 0.925, 0.012, 0x24272a, 0);
    lens(0.1, 0.4, 0.755, 0.865, 0.02, HEAD, 1.1);
    lens(0.06, 0.8, 0.888, 0.905, 0.02, 0xe3f3ff, 1.2);
    lens(0.7, 0.92, 0.755, 0.865, 0.02, 0xffa42a, 0.5);
    k.trim(box(0.2, 0.07, 0.02, s * 0.7, 0.45, 2.985), 0x4a4d50);
    for (const z of axles)
      if (z > tail)
        wheel(k, s, z, { r, rim: 0.225, wide: 0.225, face: 0.955, dish: 0.045, holes: 8, metal: 0x9ba0a4, well: 0.74, arch });
  }
  // Grille, bumper and plate.
  k.trim(box(0.9, 0.2, 0.05, 0, 0.79, 2.965), 0x0b0c0e);
  for (let i = 0; i < 4; i++) k.trim(box(0.88, 0.018, 0.03, 0, 0.72 + i * 0.048, 2.985), 0x3a3e43);
  // Moulded bumper, following the plan of the nose round to the arches.
  const plan = [2.42, 2.55, 2.7, 2.8, 2.86, 2.91, 2.95, 2.975].map((z) => [along(shell, z)[0] * 0.995, z]),
    round = [...plan.map(([x, z]) => [-x, z]), [0, 2.99], ...[...plan].reverse()];
  const bumper = (y0, y1, out0, out1, color) =>
    k.trim(sheet(round.length, 2, (i, j) => {
      const [x, z] = round[i], out = j ? out1 : out0;
      return [x * (1 + out * 0.8), j ? y1 : y0, z + out];
    }, true), color);
  bumper(0.3, 0.6, 0.02, 0.028, 0x1c1e20);
  bumper(0.6, 0.63, 0.028, -0.01, 0x2a2c2f);
  k.trim(box(1.1, 0.09, 0.02, 0, 0.42, 3.008), 0x0a0b0c);
  k.trim(box(0.31, 0.155, 0.015, 0, 0.53, 3.022), PLATE);
  // A cab you can see into: bulkhead, dash, two seats and a driver.
  k.trim(box(1.74, 1.02, 0.03, 0, 1.84, boxy ? 0.5 : 0.58), 0x3a3c3f);
  k.trim(box(1.72, 0.03, 0.8, 0, 2.3, 0.94), 0x8f8f8b);
  for (const s of [-1, 1]) k.trim(box(0.3, 0.02, 0.13, s * 0.45, 2.27, 1.3), 0x7b7b78);
  k.trim(box(1.8, 0.03, 1.5, 0, 1.335, 1.25), 0x08090a);
  k.trim(box(1.76, 0.12, 0.34, 0, 1.37, 1.72), 0x141517);
  for (const s of [-1, 1]) {
    k.trim(new T.CapsuleGeometry(0.2, 0.22, 3, 8).scale(1, 1, 0.4).translate(s * 0.45, 1.5, 0.75), 0x26282c);
    k.trim(new T.CapsuleGeometry(0.1, 0.06, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.9, 0.6).translate(s * 0.45, 1.86, 0.72), 0x1d1f22);
  }
  person(k.crew, 0, [0.45, 1.8, 0.96], { legs: false, hands: [[-0.14, -0.26, 0.42], [0.14, -0.26, 0.42]] });
  person(k.crew, 1, [-0.45, 1.79, 0.94], { legs: false });
  k.trim(new T.TorusGeometry(0.2, 0.017, 6, 20).rotateX(-0.75).translate(0.45, 1.53, 1.4), 0x111214);
  k.trim(box(1.7, 0.1, 5, 0, 0.36, 0.2), 0x08080a);
}
function van() {
  const k = kit();
  cabover(k, false);
  // Cargo doors, recessed glazing and vertical rear light stacks.
  for (const sign of [-1, 1]) {
    const x = sign * 0.88;
    k.trim(box(0.74, 0.71, 0.025, sign * 0.405, 1.74, -2.93));
    k.trim(box(0.67, 0.64, 0.018, sign * 0.405, 1.74, -2.95), GLASS);
    k.trim(box(0.16, 0.68, 0.05, x, 1.23, -2.928));
    k.trim(box(0.13, 0.33, 0.025, x, 1.31, -2.958), TAIL, 0.5);
    k.trim(box(0.13, 0.09, 0.025, x, 1.075, -2.958), CHROME);
    k.trim(box(0.13, 0.06, 0.025, x, 0.98, -2.958), TAIL);
    k.trim(box(0.18, 0.06, 0.025, sign * 0.77, 0.39, -2.98), TAIL);
    for (const y of [0.62, 1.5, 2.2]) k.trim(box(0.05, 0.1, 0.03, sign * 0.975, y, -2.925), 0x2a2c2f);
    k.brake(box(0.11, 0.29, 0.015, x, 1.31, -2.982));
  }
  k.trim(box(0.018, 1.8, 0.025, 0, 1.4, -2.93));
  k.trim(box(0.22, 0.065, 0.05, 0.16, 1.19, -2.94));
  k.trim(box(0.36, 0.2, 0.03, -0.37, 0.88, -2.93));
  k.trim(box(0.31, 0.155, 0.02, -0.37, 0.88, -2.95), PLATE);
  k.trim(box(1.95, 0.18, 0.16, 0, 0.39, -2.89), RUBBER);
  k.trim(box(0.42, 0.075, 0.04, 0, 2.25, -2.94), TAIL, 0.3);
  k.brake(box(0.38, 0.055, 0.018, 0, 2.25, -2.971));
  return k.layers;
}
// The same cab carrying a 12 ft dry-freight body.
function truck() {
  const k = kit(), { axles, r } = VAN, back = -3.05, front = 0.46, w = 1.12, base = 0.86, top = 3.02;
  cabover(k, true);
  const mid = (back + front) / 2, deep = front - back, high = top - base;
  k.paint(box(w * 2 - 0.05, high - 0.05, deep - 0.05, 0, (base + top) / 2, mid), 0xf4f4f2);
  for (const s of [-1, 1]) {
    // Aluminium rails and corner posts around riveted panels.
    k.trim(box(0.05, 0.13, deep, s * (w - 0.025), base + 0.05, mid), CHROME);
    k.trim(box(0.06, 0.09, deep, s * (w - 0.03), top - 0.045, mid), CHROME);
    for (const z of [back + 0.04, front - 0.04]) k.trim(box(0.07, high, 0.08, s * (w - 0.034), (base + top) / 2, z), CHROME);
    for (let z = back + 0.45; z < front - 0.2; z += 0.41) k.trim(box(0.006, high - 0.24, 0.02, s * (w - 0.024), (base + top) / 2, z), 0xb9bbba);
    for (const z of [back + 0.1, mid, front - 0.1]) k.trim(box(0.02, 0.05, 0.1, s * w, base + 0.05, z), z < mid ? TAIL : 0xb0641a, 0.7);
    // Chassis rail, side guard and mudflap.
    k.trim(box(0.09, 0.2, deep + 0.6, s * 0.42, 0.68, mid + 0.2), 0x0d0e0f);
    for (const y of [0.48, 0.68]) k.trim(box(0.03, 0.07, 1.25, s * 0.98, y, -0.42), 0x3a3d40);
    k.trim(box(0.24, 0.46, 0.02, s * 0.87, 0.45, axles[0] - 0.52), 0x0a0a0b);
    wheel(k, s, axles[0], { r, rim: 0.225, wide: 0.42, face: 1.02, dish: 0.12, holes: 8, metal: 0x9ba0a4, well: 0.5, arch: 0.36 });
    // Lamp cluster on the rear sill, with the stop lamp in the middle.
    k.trim(box(0.42, 0.13, 0.05, s * 0.86, base - 0.08, back + 0.02), 0x1a1b1d);
    k.trim(box(0.16, 0.09, 0.02, s * 0.93, base - 0.08, back - 0.015), TAIL, 0.5);
    k.trim(box(0.1, 0.09, 0.02, s * 0.76, base - 0.08, back - 0.015), 0xd8d8d4);
    k.brake(box(0.14, 0.075, 0.012, s * 0.93, base - 0.08, back - 0.032));
  }
  k.trim(box(w * 2, 0.13, 0.06, 0, base + 0.05, back + 0.03), CHROME);
  k.trim(box(w * 2, 0.12, 0.06, 0, top - 0.06, back + 0.03), CHROME);
  // Roll-up door: seven slats, a strap and a latch.
  for (let i = 0; i < 7; i++) k.trim(box(w * 2 - 0.18, 0.262, 0.03, 0, base + 0.26 + i * 0.274, back + 0.012), 0xd9dad7);
  k.trim(box(0.12, 0.1, 0.03, 0, base + 0.2, back - 0.012), 0x3b3e41);
  for (const x of [-0.12, 0, 0.12]) k.trim(box(0.07, 0.03, 0.02, x, top - 0.06, back - 0.008), TAIL, 0.8);
  for (const x of [-0.6, -0.12, 0.12, 0.6]) k.trim(box(0.07, 0.03, 0.02, x, top - 0.06, front + 0.012), 0xc06a1c, 0.8);
  k.trim(box(1.9, 0.1, 0.12, 0, 0.5, back + 0.08), 0x222427);
  for (const x of [-0.6, 0.6]) k.trim(box(0.08, 0.36, 0.08, x, 0.68, back + 0.08), 0x222427);
  k.trim(box(0.31, 0.155, 0.02, -0.3, 0.66, back - 0.01), PLATE);
  k.brake(box(0.3, 0.03, 0.012, 0, top - 0.02, back - 0.012));
  return k.layers;
}

// ---------------------------------------------------------------- city bus
// A New Flyer-size 40 ft low-floor bus. Published figures: 12.50 m over the
// bumpers and 12.24 m over the body, 102 in wide, 283.75 in wheelbase, 14 in
// step, 95 in headroom, 305/70R22.5 tyres and a 32 in front-door ramp.
const BUS = { half: 1.295, front: 6.12, back: -6.12, r: 0.499, arch: 0.585, axles: [-3.16, 4.05],
  floor: 0.356, sill: 1.27, head: 2.5, roof: 3.0 };
const BLUE = 0x123a7c, LIGHT = 0x5aa7d8, GOLD = 0xe9ae2a;
function bus() {
  const k = kit(), { half, front, back, r, arch, axles, floor, sill, head, roof } = BUS;
  // Doors on the kerb side (-x); everything else is a window band.
  const DOORS = [[4.78, 5.72], [-2.32, -1.18]];
  const panes = {
    1: [[4.72, 5.66], [3.1, 4.62], [1.5, 3.0], [-0.1, 1.4], [-1.7, -0.2], [-3.3, -1.8], [-4.8, -3.4]],
    "-1": [[3.1, 4.66], [1.62, 3.0], [0.14, 1.52], [-1.1, 0.04], [-3.6, -2.42], [-4.8, -3.7]],
  };
  // Walk once round the plan, starting at the middle of the nose, as
  // [x, z, normal x, normal z]. Flats are split wherever something changes.
  const plan = [], R0 = 0.42, R1 = 0.2;
  const sideCuts = (s) => [...new Set([5.7, ...span(-5.92, 5.7, 14), ...panes[s].flat(), ...(s < 0 ? DOORS.flat() : []),
    ...axles.flatMap((c) => span(0, Math.PI, 14).map((a) => +(c - arch * 1.0001 * Math.cos(a)).toFixed(5)))])].sort((a, b) => b - a);
  const corner = (s, cz, rad, a0, a1) => {
    for (const a of span(a0, a1, 6)) plan.push([s * (half - rad + rad * Math.sin(a)), cz + rad * Math.cos(a), s * Math.sin(a), Math.cos(a)]);
  };
  for (const x of [0, 0.45, 0.8]) plan.push([-x, front, 0, 1]);
  corner(-1, front - R0, R0, 0, Math.PI / 2);
  for (const z of sideCuts(-1).slice(1, -1)) plan.push([-half, z, -1, 0]);
  corner(-1, back + R1, R1, Math.PI / 2, Math.PI);
  for (const x of [-0.9, -0.5, 0, 0.5, 0.9]) plan.push([x, back, 0, -1]);
  const turnBack = plan.length;
  corner(1, back + R1, R1, Math.PI / 2, Math.PI);
  plan.push(...plan.splice(turnBack).reverse());
  for (const z of sideCuts(1).slice(1, -1).reverse()) plan.push([half, z, 1, 0]);
  const turnFront = plan.length;
  corner(1, front - R0, R0, 0, Math.PI / 2);
  plan.push(...plan.splice(turnFront).reverse());
  for (const x of [0.8, 0.45, 0]) plan.push([x, front, 0, 1]);
  // Heights, with a rounded cove into the roof and a nose that leans back.
  const lean = (nz, y) => (nz > 0 ? nz * (Math.max(0, y - 1.05) * 0.115 + Math.max(0, y - 2.3) * 0.1) : 0);
  const cove = (y) => {
    const t = Math.max(0, Math.min(1, (y - 2.7) / (roof - 2.7)));
    return [0.3 * (1 - Math.sqrt(Math.max(0, 1 - t * t))), Math.asin(t)];
  };
  const shell = (i, y, out = 0) => {
    const [x, z, nx, nz] = plan[i], [inset, tilt] = cove(y);
    let up = y;
    if (nx * nx > 0.99)
      for (const c of axles) {
        const d = Math.abs(z - c);
        if (d < arch) up = Math.max(up, r + Math.sqrt(arch * arch - d * d));
      }
    const push = out * Math.cos(tilt) - inset;
    return [x + nx * push, up + out * Math.sin(tilt), z + nz * push - lean(nz, y)];
  };
  const HIGH = [0.3, 0.36, 0.55, 0.75, 0.92, 1.06, sill, 1.34, 1.9, 2.42, head, 2.62, 2.7, 2.78, 2.86, 2.93, 2.975, roof];
  // What each cell of that wall is made of.
  const material = (i, j) => {
    const a = plan[i], b = plan[i + 1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, nz = (a[3] + b[3]) / 2, y = (HIGH[j] + HIGH[j + 1]) / 2;
    if (nz > 0.05) {
      if (y > 1.06 && y < 2.42) return "glass";
      return y > 2.42 && y < 2.78 && Math.abs(x) < 1.2 ? "mask" : "paint";
    }
    if (nz < -0.05) return y > 1.9 && y < 2.7 && nz < -0.9 ? "mask" : "paint";
    if (x < 0 && DOORS.some(([p, q]) => z > p && z < q)) return y > floor && y < 2.42 ? "door" : "paint";
    if (y > sill && y < head) {
      if (panes[Math.sign(x)].some(([p, q]) => z > p && z < q)) return "glass";
      if (z > -4.9) return "mask";
    }
    return "paint";
  };
  const wall = (kinds, out, flip = false) =>
    sheet(plan.length, HIGH.length, (i, j) => shell(i, HIGH[j], out), flip, (i, j) => kinds.includes(material(i, j)));
  // The walk runs clockwise seen from above, so the outside is the flipped face.
  k.paint(wall(["paint"], 0));
  k.trim(wall(["mask"], 0.001), 0x0c0e11);
  k.glass(wall(["glass"], -0.012));
  k.trim(wall(["paint", "mask"], -0.05, true), 0xb9bdbc, 0.32);
  // Roof skin and the lit ceiling below it.
  const lid = (y, inset, up) => {
    const rim = plan.slice(0, -1).map((_, i) => shell(i, y, -inset)), pos = [0, y + (up ? 0.03 : 0), 0, ...rim.flat()], index = [], n = rim.length;
    for (let i = 0; i < n; i++) index.push(0, ...(up ? [((i + 1) % n) + 1, i + 1] : [i + 1, ((i + 1) % n) + 1]));
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  k.paint(lid(roof, 0, true));
  k.trim(lid(2.69, 0.06, false), 0xd5d6d2, 0.42);

  // ------------------------------------------------------------- outside
  const flankSeams = (s) => {
    const x = s * (half + 0.002);
    const clearOfWheels = (a, b) => axles.every((c) => b < c - arch || a > c + arch);
    for (const z of [5.0, 3.38, 2.2, 0.9, -0.4, -1.1, -2.45, -3.85, -4.6, -5.4])
      if (clearOfWheels(z, z) && !(s < 0 && DOORS.some(([p, q]) => z > p - 0.02 && z < q + 0.02)))
        k.trim(box(0.006, 0.9, 0.009, x, 0.77, z), SEAM);
    // Skirt line and the sweep of colour, both stopped at arches and doors.
    const stops = [[-5.9, axles[0] - arch], [axles[0] + arch, s < 0 ? DOORS[1][0] : axles[1] - arch],
      ...(s < 0 ? [[DOORS[1][1], axles[1] - arch], [axles[1] + arch, DOORS[0][0]]] : [[axles[1] + arch, 5.65]])];
    for (const [a, b] of stops) {
      if (b - a < 0.05) continue;
      k.trim(box(0.006, 0.009, b - a, x, 0.56, (a + b) / 2), SEAM);
    }
    const sweep = (low, high, out, color) => {
      const runs = s < 0 ? [[-5.9, DOORS[1][0] - 0.03], [DOORS[1][1] + 0.03, 2.6]] : [[-5.9, 2.6]];
      for (const [a, b] of runs) {
        const zs = [...new Set([...span(a, b, 30), ...axles.flatMap((c) => span(c - arch - 0.02, c + arch + 0.02, 16))])].filter((z) => z >= a && z <= b).sort((p, q) => p - q);
        const floorAt = (z) => Math.max(0.31, ...axles.map((c) => {
          const d = Math.abs(z - c), q = arch + 0.012;
          return d < q ? r + Math.sqrt(q * q - d * d) : 0;
        }));
        k.trim(sheet(zs.length, 2, (i, j) => {
          const z = zs[i], y = Math.max(floorAt(z), (j ? high : low)(z));
          return [s * (half + out), y, z];
        }, s < 0), color);
      }
    };
    const rise = (z) => { const t = Math.min(1, Math.max(0, (2.6 - z) / 8.5)); return 0.31 + 0.95 * t * t; };
    sweep(() => 0.31, rise, 0.003, LIGHT);
    sweep(rise, (z) => rise(z) + 0.045 * Math.min(1, (2.6 - z) / 1.5), 0.0035, GOLD);
    // Amber and red side markers.
    for (const [z, c] of [[5.3, 0xd77a18], [0.6, 0xd77a18], [-5.6, 0x9c1218]]) if (s > 0 || z < 5) k.trim(box(0.012, 0.05, 0.12, x, 1.16, z), c, 0.8);
    // Window frames: a rubber bead, and a slim bar for the opening quarter.
    for (const [p, q] of panes[s]) {
      const X = s * (half - 0.002), high = head;
      for (const y of [sill, high]) k.trim(box(0.02, 0.022, q - p, X, y, (p + q) / 2), RUBBER);
      for (const z of [p, q]) k.trim(box(0.02, high - sill, 0.022, X, (sill + high) / 2, z), RUBBER);
      if (q < 4.7) k.trim(box(0.018, 0.02, q - p, X, 2.2, (p + q) / 2), RUBBER);
      else k.trim(box(0.018, high - sill, 0.02, X, (sill + high) / 2, (p + q) / 2), RUBBER);
    }
  };
  flankSeams(1);
  flankSeams(-1);
  // Doors: two glazed leaves in black frames, a header and a lit threshold.
  for (const [n, [p, q]] of DOORS.entries()) {
    const X = -half + 0.02, mid = (p + q) / 2, top = 2.42;
    for (const [a, b] of [[p, mid], [mid, q]]) {
      k.glass(box(0.006, top - floor - 0.12, b - a - 0.1, X, (top + floor) / 2, (a + b) / 2));
      for (const z of [a + 0.03, b - 0.03]) k.trim(box(0.035, top - floor, 0.055, X, (top + floor) / 2, z), 0x101215);
      for (const y of [floor + 0.04, top - 0.04]) k.trim(box(0.035, 0.08, b - a, X, y, (a + b) / 2), 0x101215);
      k.trim(bar([X + 0.06, 1.0, mid + (a === p ? -0.09 : 0.09)], [X + 0.06, 1.75, mid + (a === p ? -0.09 : 0.09)], 0.014), GOLD, 0.2);
    }
    k.trim(box(0.03, 0.035, q - p, X - 0.012, floor - 0.015, mid), GOLD, 0.15);
    k.trim(box(0.05, 0.03, 0.5, X + 0.1, 2.44, mid), 0xfff1d8, 1.1);
    // Fold-out ramp: 32 in plate in the front step, with its hinge.
    if (!n) {
      for (const z of [mid - 0.4065, mid + 0.4065]) k.trim(box(0.01, 0.012, 0.012, -half - 0.003, 0.338, z), CHROME);
      k.trim(box(0.008, 0.01, 0.813, -half - 0.003, 0.326, mid), CHROME);
      k.trim(box(0.75, 0.006, 0.813, -half + 0.42, floor + 0.012, mid), 0x4b4e50, 0.12);
      for (const z of [mid - 0.39, mid + 0.39]) k.trim(box(0.75, 0.007, 0.03, -half + 0.42, floor + 0.015, z), GOLD, 0.2);
    }
  }
  // Nose: deep bumper, lamp pods, wipers and plate.
  const nose = (y, u, out) => {
    const x = u * half, a = Math.min(1, Math.max(0, (Math.abs(x) - (half - R0)) / R0));
    return [x, y, front - R0 + R0 * Math.sqrt(Math.max(0, 1 - a * a)) - lean(1, y) + out];
  };
  const band = (y0, y1, u0, u1, out, color, lit = 0, n = 14) =>
    k.trim(sheet(n + 1, 2, (i, j) => nose(j ? y1 : y0, mix(u0, u1, i / n), out), true), color, lit);
  band(0.28, 0.62, -0.985, 0.985, 0.1, 0x17191b, 0, 24);
  k.trim(sheet(25, 2, (i, j) => nose(0.62, mix(-0.985, 0.985, i / 24), j ? 0 : 0.1), true), 0x1d1f22);
  band(0.4, 0.42, -0.95, 0.95, 0.104, 0x2f3235, 0, 24);
  band(0.98, 1.06, -0.97, 0.97, 0.006, 0x0c0e11, 0, 24);
  for (const s of [-1, 1]) {
    const pod = (y0, y1, u0, u1, out, c, lit) => band(y0, y1, s > 0 ? u0 : -u1, s > 0 ? u1 : -u0, out, c, lit, 8);
    pod(0.68, 0.94, 0.5, 0.95, 0.008, 0x111316);
    pod(0.9, 0.915, 0.52, 0.93, 0.014, 0xe3f3ff, 1.3);
    for (const u of [0.575, 0.69]) {
      const [x, y, z] = nose(0.79, s * u, 0.018);
      k.trim(new T.CircleGeometry(0.062, 16).rotateY(s * 0.12).translate(x, y, z), HEAD, 1.25);
      k.trim(new T.TorusGeometry(0.068, 0.008, 5, 18).rotateY(s * 0.12).translate(x, y, z), CHROME);
    }
    pod(0.74, 0.85, 0.78, 0.9, 0.016, 0xffa42a, 0.7);
    pod(0.46, 0.52, 0.62, 0.72, 0.106, 0x8d9296, 0.4);
    // Wipers parked upright against the centre post.
    const wiper = (y, x) => [x, y, front - lean(1, y) + 0.02];
    k.trim(bar(wiper(1.07, s * 0.62), wiper(1.62, s * 0.2), 0.011), SEAM);
    k.trim(bar(wiper(1.16, s * 0.18), wiper(2.02, s * 0.22), 0.013), SEAM);
    // Mirrors hang ahead of the corners on curved arms.
    const X = s * 1.45;
    k.trim(bar([s * 1.08, 2.56, 5.78], [s * 1.3, 2.62, 6.2], 0.022), 0x141518);
    k.trim(bar([s * 1.3, 2.62, 6.2], [X, 2.46, 6.3], 0.022), 0x141518);
    k.trim(new T.CapsuleGeometry(0.115, 0.27, 4, 10).scale(1, 1, 0.55).translate(X, 2.2, 6.3), 0x15171a);
    k.trim(new T.PlaneGeometry(0.18, 0.24).rotateY(Math.PI).translate(X, 2.25, 6.23), 0x66727d);
    k.trim(new T.CircleGeometry(0.075, 12).rotateY(Math.PI).translate(X, 2.05, 6.232), 0x66727d);
  }
  k.trim(box(0.05, 1.34, 0.02, 0, 1.74, front - lean(1, 1.74) + 0.004), 0x0c0e11);
  const post = k.layers.detail.at(-1)[0].attributes.position;
  for (let i = 0; i < post.count; i++) post.setZ(i, front - lean(1, post.getY(i)) + (post.getZ(i) > front - lean(1, 1.74) ? 0.008 : -0.03));
  k.trim(box(0.31, 0.155, 0.012, 0, 0.5, front + 0.105), PLATE);
  for (const x of [-0.75, -0.18, 0, 0.18, 0.75]) k.trim(box(0.09, 0.035, 0.04, x, 2.87, front - 0.43), 0xe08a1c, 1.1);

  // Destination signs. The two crosstown directions share one bus, so both
  // texts are baked and the instance shows the one for its heading.
  const AMBER = 0xffa21f, SIGNS = [[SIGN_A, "CHELSEA PIERS"], [SIGN_B, "AV C-E 20 ST"]];
  const letter = (text, pitch, role, place) => k.crew(place(lamps(text, pitch)), AMBER, role, 1.5);
  const pitch = 0.0165;
  for (const [role, place] of SIGNS) {
    const onNose = (x, y) => (g) => g.rotateX(-0.21).translate(x, y, front - lean(1, y) + 0.014);
    letter("M23", 0.034, role, onNose(-0.78, 2.6));
    letter(place, pitch, role, onNose(0.27, 2.665));
    letter("VIA 23 ST", pitch, role, onNose(0.27, 2.52));
    // Kerbside sign in the first window, and the route number at the back.
    letter("M23", 0.021, role, (g) => g.rotateY(-Math.PI / 2).translate(-half - 0.008, 2.33, 3.42));
    letter(place, 0.0125, role, (g) => g.rotateY(-Math.PI / 2).translate(-half - 0.008, 2.33, 4.12));
    letter("M23", 0.034, role, (g) => g.rotateY(Math.PI).translate(0, 2.52, back - 0.014));
  }
  k.trim(box(0.02, 0.22, 1.5, -half + 0.006, 2.34, 3.88), 0x08090b);

  // Tail: engine door with louvres, lamp stacks, exhaust-side grille.
  const rear = back - 0.004;
  k.trim(box(2.3, 0.3, 0.13, 0, 0.45, back - 0.06), 0x17191b);
  k.trim(box(1.72, 0.02, 0.01, 0, 1.78, rear), SEAM);
  k.trim(box(1.72, 0.012, 0.01, 0, 0.66, rear), SEAM);
  for (const s of [-1, 1]) {
    k.trim(box(0.012, 1.12, 0.01, s * 0.86, 1.22, rear), SEAM);
    k.trim(box(0.17, 1.02, 0.02, s * 1.02, 1.3, rear), 0x0f1114);
    const lamp = (y, color, lit) => k.trim(new T.CylinderGeometry(0.066, 0.066, 0.02, 16).rotateX(Math.PI / 2).translate(s * 1.02, y, rear - 0.014), color, lit);
    lamp(1.72, TAIL, 0.6); lamp(1.55, TAIL, 0.6); lamp(1.38, 0xb0641a, 0.4); lamp(1.21, 0xd8d8d4, 0.1); lamp(1.04, TAIL, 0.4);
    for (const y of [1.55, 1.72]) k.brake(new T.CylinderGeometry(0.058, 0.058, 0.01, 16).rotateX(Math.PI / 2).translate(s * 1.02, y, rear - 0.032));
    k.trim(box(0.2, 0.045, 0.02, s * 0.62, 0.45, back - 0.13), TAIL, 0.3);
  }
  for (let i = 0; i < 9; i++) k.trim(box(1.3, 0.03, 0.025, 0, 1.0 + i * 0.075, rear - 0.004), 0x0d0f12);
  k.trim(box(0.09, 0.05, 0.05, 0.5, 0.82, rear - 0.01), CHROME);
  k.trim(box(0.31, 0.155, 0.012, -0.55, 0.8, rear - 0.006), PLATE);
  k.trim(box(0.42, 0.05, 0.02, 0, 2.77, back - 0.012), TAIL, 0.4);
  k.brake(box(0.38, 0.035, 0.012, 0, 2.77, back - 0.03));
  for (const x of [-0.75, -0.18, 0, 0.18, 0.75]) k.trim(box(0.09, 0.035, 0.04, x, 2.9, back + 0.1), 0xb0151c, 1.0);
  for (const y of [1.02, 1.13]) k.trim(box(0.02, 0.05, 0.7, half + 0.004, y, -5.3), 0x0d0f12);

  // Roof: rear air conditioning with twin fans, a front unit, hatch, aerial.
  const unit = (w, h, z0, z1, color) => {
    const g = sheet(2, 6, (i, j) => {
      const [x, y] = [[-1, 0], [-1, 0.55], [-0.82, 1], [0.82, 1], [1, 0.55], [1, 0]][j];
      return [(x * w) / 2, 2.985 + y * h, i ? z1 : z0];
    }, true);
    k.paint(g, color);
    for (const [z, f] of [[z0, -1], [z1, 1]]) {
      const end = new T.ShapeGeometry(new T.Shape([[-1, 0], [1, 0], [1, 0.55], [0.82, 1], [-0.82, 1], [-1, 0.55]].map(([x, y]) => new T.Vector2((x * w) / 2, 2.985 + y * h))));
      k.paint(f > 0 ? end.translate(0, 0, z) : end.rotateY(Math.PI).translate(0, 0, z), color);
    }
  };
  unit(1.9, 0.215, -5.5, -2.7, 0xe4e6e6);
  unit(1.7, 0.17, 0.6, 3.1, 0xe4e6e6);
  for (const z of [-4.75, -3.45]) {
    k.trim(new T.CylinderGeometry(0.36, 0.38, 0.03, 22).translate(0, 3.205, z), 0x24272a);
    for (let i = 0; i < 4; i++) k.trim(new T.TorusGeometry(0.08 + i * 0.085, 0.006, 4, 18).rotateX(Math.PI / 2).translate(0, 3.224, z), 0x666b6e);
  }
  for (let i = 0; i < 6; i++) k.trim(box(1.2, 0.012, 0.05, 0, 3.158, 1.2 + i * 0.2), 0x2a2d30);
  for (const z of [-1.3, 4.2]) k.trim(box(0.68, 0.05, 0.68, 0, 3.04, z), 0xc9ccce);
  k.trim(new T.CylinderGeometry(0.09, 0.11, 0.07, 12).translate(0.4, 3.06, 5.0), 0x1a1c1e);

  // ------------------------------------------------------------- inside
  const LIT = 0.3, STEEL = 0xc3c7c8, YELLOW = 0xe3b41f, SEAT = 0x1e4f94, high = 0.74, step = -2.45;
  // The floor narrows between the wheels, which stand in open arches.
  for (const [z0, z1, w, top] of [[4.65, 5.72, 2.46, floor], [3.45, 4.65, 1.2, floor], [step, 3.45, 2.46, floor],
    [-2.57, step, 2.46, high], [-3.75, -2.57, 1.16, high], [-5.6, -3.75, 2.46, high]])
    k.trim(box(w, top - 0.34, z1 - z0, 0, (top + 0.34) / 2, (z0 + z1) / 2), 0x3e4246, LIT);
  k.trim(box(0.9, 0.012, 0.05, 0, high + 0.018, step - 0.03), YELLOW, LIT);
  // The engine wall closes the saloon behind the last row.
  k.trim(box(2.44, 2.0, 0.05, 0, 1.7, -4.98), 0x9da2a2, LIT);
  for (const s of [-1, 1]) {
    // Two continuous light strips and the advertising cove beneath them.
    k.trim(box(0.17, 0.03, 9.6, s * 0.66, 2.665, -0.1), 0xfff3dc, 1.5);
    k.trim(box(0.02, 0.2, 9.4, s * 1.18, 2.58, -0.1), 0xdadbd6, 0.5);
    for (const z of axles) {
      const f = z < step ? high : floor;
      const inner = f === high ? 0.58 : 0.62;
      k.trim(box(1.24 - inner, 0.03, arch * 2 + 0.1, s * (1.24 + inner) / 2, 1.11, z), 0x6f7577, LIT);
      k.trim(box(0.03, 1.12 - f, arch * 2 + 0.1, s * inner, (1.12 + f) / 2, z), 0x6f7577, LIT);
      for (const e of [-1, 1]) k.trim(box(1.24 - inner, 1.12 - f, 0.02, s * (1.24 + inner) / 2, (1.12 + f) / 2, z + e * (arch + 0.04)), 0x6f7577, LIT);
    }
    // Ceiling rails over the aisle, then stanchions at the seats.
    k.trim(bar([s * 0.42, 2.28, -4.9], [s * 0.42, 2.28, 4.3], 0.017), STEEL, LIT);
    for (const z of [3.2, 1.9, 0.6, -0.6, -2.4, -3.9]) {
      if (s < 0 && z === -2.4) continue;
      const f = z < step ? high : floor;
      k.trim(bar([s * 0.42, f, z], [s * 0.42, 2.67, z], 0.018, 8), z < step ? STEEL : YELLOW, LIT);
    }
    for (let z = -4.4; z < 4; z += 0.55) {
      k.trim(new T.TorusGeometry(0.05, 0.008, 4, 9).rotateY(Math.PI / 2).translate(s * 0.42, 2.12, z), 0x202225, 0.1);
      k.trim(box(0.02, 0.1, 0.03, s * 0.42, 2.22, z), 0x202225, 0.1);
    }
  }
  for (const z of [-1.1, 4.74]) k.trim(bar([-0.98, floor, z], [-0.98, 2.5, z], 0.018, 8), YELLOW, LIT);
  // One moulded seat facing `turn`, its cushion 0.45 m above the floor.
  const seat = (x, z, f, turn) => {
    const at = (g, c) => k.trim(g.rotateY(turn).translate(x, f, z), c, LIT);
    at(new T.BoxGeometry(0.43, 0.06, 0.42).translate(0, 0.44, 0.02), SEAT);
    at(new T.BoxGeometry(0.42, 0.58, 0.05).rotateX(-0.14).translate(0, 0.76, -0.22), SEAT);
    at(new T.BoxGeometry(0.4, 0.05, 0.05).translate(0, 1.07, -0.26), YELLOW);
    at(new T.BoxGeometry(0.06, 0.42, 0.3).translate(0, 0.21, 0), 0x55595c);
  };
  const riders = [];
  const row = (z, f, xs, seated) => {
    for (const x of xs) seat(x, z, f, 0);
    for (const x of seated) riders.push([[x, f + 1.17, z - 0.06], {}]);
  };
  // Benches face the aisle over the front wheels and by the wheelchair bay.
  for (const [s, z, taken] of [[1, 2.95, 1], [1, 2.45, 0], [-1, 2.95, 0], [-1, 2.45, 1]]) {
    const turn = (-s * Math.PI) / 2;
    seat(s * 0.97, z, floor, turn);
    if (taken) riders.push([[s * 1.0, floor + 1.17, z], { turn }]);
  }
  for (const [i, z] of [1.5, 0.75, 0.0, -0.75].entries()) row(z, floor, i < 3 ? [0.52, 0.96, -0.52, -0.96] : [0.52, 0.96], [[0.96, -0.96], [0.52], [-0.96, 0.96], []][i]);
  row(-1.6, floor, [0.52, 0.96], [0.96]);
  for (const [i, z] of [-2.85, -3.65, -4.45].entries()) row(z, z > step ? floor : high, [0.52, 0.96, -0.52, -0.96], [[-0.96, 0.52], [0.96], [-0.52, 0.96]][i]);
  riders.push([[-0.28, floor + 1.6, 1.95], { pose: "stand", turn: 1.2, hands: [[-0.2, -0.75, 0.05], [0.3, 0.2, 0.18]] }]);
  riders.push([[0.2, floor + 1.55, -1.3], { pose: "stand", turn: -1.4, hands: [[-0.24, 0.24, 0.16], [0.2, -0.75, 0.05]] }]);
  riders.push([[-0.15, floor + 1.63, 3.75], { pose: "stand", turn: 0.3 }]);
  riders.forEach(([at, how], i) => person(k.crew, i + 2, at, { ...how, lit: 0.22 }));
  // Driver's platform, dash, fare box and the shield behind the seat.
  k.trim(box(1.15, 0.24, 1.2, 0.66, floor + 0.12, 4.95), 0x2c2f32, LIT * 0.5);
  k.trim(box(2.2, 0.32, 0.36, 0, 0.98, 5.7), 0x15171a);
  k.trim(box(0.9, 0.2, 0.4, 0.62, 1.12, 5.58), 0x1a1c20);
  k.trim(box(0.34, 0.1, 0.01, 0.62, 1.24, 5.4), 0x2b8fb0, 0.7);
  k.trim(new T.TorusGeometry(0.23, 0.017, 6, 22).rotateX(-0.95).translate(0.62, 1.32, 5.3), 0x0e0f11);
  k.trim(box(0.5, 0.08, 0.46, 0.62, 1.03, 4.82), 0x1c1f24);
  k.trim(box(0.48, 0.74, 0.09, 0.62, 1.42, 4.56), 0x1c1f24);
  k.trim(box(1.2, 1.1, 0.03, 0.66, 1.0, 4.38), 0x4a4f53, LIT);
  k.glass(box(1.15, 0.95, 0.008, 0.66, 2.05, 4.38));
  k.trim(box(0.24, 0.95, 0.26, -0.18, floor + 0.47, 5.28), 0x3a5f86, LIT);
  person(k.crew, 0, [0.62, 1.83, 4.8], { lit: 0.12, legs: false, hands: [[-0.17, -0.42, 0.46], [0.17, -0.42, 0.46]] });
  for (const s of [-1, 1])
    for (const z of axles)
      wheel(k, s, z, { r, rim: 0.286, wide: z < 0 ? 0.62 : 0.305, face: 1.262, dish: z < 0 ? 0.15 : 0.035, holes: 10, metal: 0xb4b9bc, well: z < 0 ? 0.62 : 0.92, arch });
  k.trim(box(1.9, 0.16, 11.2, 0, 0.3, 0), 0x070708);
  return k.layers;
}
const KINDS = {
  van: [van(), 48, VAN.r], truck: [truck(), 24, VAN.r], bus: [bus(), 16, BUS.r],
};
// Lamp clusters of the cars in fleet.js.
const LAMPS = {
  car: [0.72, box(0.33, 0.039, 0.01, 0, 1.06, -1.614)],
  suv: [0.9, box(0.41, 0.036, 0.01, 0, 1.637, -1.994)],
};
const VANS = [0xe6e6e2, 0xd8d9d6, 0x2e3a4d, 0xb9bcbd];

// One translucent batch grounds the entire fleet even in building shade.
// Each ring fades toward the perimeter. The last ring has zero opacity.
function contactShadows(scene) {
  const positions = [], colors = [], indices = [];
  const corners = [[1, .76], [.84, .94], [.63, 1], [-.63, 1], [-.84, .94], [-1, .76],
    [-1, -.76], [-.84, -.94], [-.63, -1], [.63, -1], [.84, -.94], [1, -.76]];
  const n = corners.length;
  for (const [width, length, alpha] of [[.59, .70, .56], [.78, .86, .36], [1, 1, 0]]) {
    const base = positions.length / 3;
    for (const [i, [x, z]] of corners.entries()) {
      positions.push(x * width, 0, z * length);
      colors.push(0, 0, 0, alpha);
      if (base) {
        const a = base + i, b = base + (i + 1) % n;
        indices.push(a - n, b, a, a - n, b - n, b);
      } else if (i >= 2) indices.push(0, i, i - 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  const material = new T.MeshBasicMaterial({
    transparent: true, vertexColors: true, depthWrite: false, fog: false,
  });
  const patches = new T.InstancedMesh(geometry, material, 384);
  patches.instanceMatrix.setUsage(T.DynamicDrawUsage);
  patches.frustumCulled = false;
  patches.count = 0;
  scene.add(patches);
  return patches;
}
const sizes = {
  car: new T.Vector3(1.28, 1, 2.53),
  suv: new T.Vector3(1.32, 1, 2.58),
  van: new T.Vector3(1.37, 1, 3.14),
  truck: new T.Vector3(1.45, 1, 3.24),
  bus: new T.Vector3(1.64, 1, 6.37),
};

export function heavy(scene) {
  const patches = contactShadows(scene), patch = new T.Matrix4();
  const o = new T.Object3D(), c = new T.Color(), pools = {},
    glow = new T.MeshBasicMaterial({ color: new T.Color(3.2, 0.12, 0.1) });
  const miles = odometer(), radius = {};
  const mesh = (list, material, max, solid = false) => {
    const m = new T.InstancedMesh(merge(list), material, max);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = solid;
    m.receiveShadow = material !== glow;
    m.count = 0;
    if (m.geometry.attributes.hub)
      m.geometry.setAttribute("ride", new T.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage));
    scene.add(m);
    return m;
  };
  for (const [kind, [parts, max, r]] of Object.entries(KINDS)) {
    radius[kind] = r;
    pools[kind] = [
      mesh(parts.brake, glow, max),
      mesh(parts.paint, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2 }), max, true),
      mesh(parts.detail, animate(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 })), max, true),
      mesh(parts.glass, clear(new T.MeshStandardMaterial({
        vertexColors: true, roughness: 0.06, metalness: 0.2,
        transparent: true, depthWrite: false, opacity: kind === "bus" ? 0.33 : 0.38, envMapIntensity: 1.4,
      })), max),
    ];
  }
  for (const [kind, [y, center]] of Object.entries(LAMPS)) {
    const lamps = [-1, 1].map((s) => [box(0.42, 0.12, 0.03, s * 0.62, y, -2.33), WHITE, [0, 0, 0, 0]]);
    lamps.push([center, WHITE, [0, 0, 0, 0]]);
    pools[kind] = [mesh(lamps, glow, 160)];
  }
  return {
    begin() {
      patches.count = 0;
      miles.begin();
      for (const p of Object.values(pools)) for (const m of p) m.count = 0;
    },
    // `who` is a whole number that stays with one vehicle, as in fleet.js.
    add(kind, x, y, z, angle, tint = 0, braking = false, who) {
      // Every third van is a box truck.
      if (kind === "van" && tint % 3 === 1) kind = "truck";
      const [brake, paint, detail, glass] = pools[kind];
      o.position.set(x, y, z);
      o.rotation.y = angle;
      o.updateMatrix();
      if (patches.count < patches.instanceMatrix.count) {
        patch.copy(o.matrix).scale(sizes[kind]).setPosition(x, y + 0.039, z);
        patches.setMatrixAt(patches.count++, patch);
      }
      if (braking && brake.count < brake.instanceMatrix.count)
        brake.setMatrixAt(brake.count++, o.matrix);
      if (!paint || paint.count >= paint.instanceMatrix.count) return;
      paint.setColorAt(paint.count, c.set(kind === "bus" ? BLUE : VANS[tint % 4]));
      // Eastbound crosstown buses are bound for Avenue C.
      detail.geometry.attributes.ride.setXYZ(detail.count, miles.roll(who, x, z, angle, radius[kind]), who ?? tint, Math.sin(angle) > 0 ? 1 : 0);
      paint.setMatrixAt(paint.count++, o.matrix);
      detail.setMatrixAt(detail.count++, o.matrix);
      glass.setMatrixAt(glass.count++, o.matrix);
    },
    finish() {
      if (patches.count) patches.instanceMatrix.needsUpdate = true;
      for (const p of Object.values(pools))
        for (const m of p) {
          if (!m.count) continue;
          m.instanceMatrix.needsUpdate = true;
          if (m.geometry.attributes.ride) m.geometry.attributes.ride.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
    },
  };
}
