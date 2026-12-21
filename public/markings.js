import * as T from "./three.module.min.js";
// Street markings of the spawn block, measured from 2026 aerial imagery.
// All positions are world metres. Directions: A along 5 Ave (southbound),
// S along the numbered streets (eastbound), B along Broadway (southbound).
const A = [-0.49, 0.872],
  S = [0.872, 0.49],
  B = [-0.2, 0.98];
// Ladder crossings: [from, to, bar length, bar direction]
const crossings = [
  [[42, -64.3], [37.5, -50.4], 4.4, S],
  [[64.2, -53.9], [60.5, -38.6], 4.2, S],
  [[24.5, -75], [17.5, -60], 6, S],
  [[32.4, -74.9], [41.9, -69.9], 4.6, A],
  [[14.5, -55.5], [28.5, -49], 5, A],
  [[31.9, -51.4], [34.5, -50.5], 3, A],
  [[68.7, -56.3], [77.2, -52], 5.5, B],
  [[79.1, -45.9], [71.5, -31.7], 5, S],
  [[62.1, -29.4], [66.6, -27.1], 6.3, B],
  [[-13.4, 2.7], [-4, 7.5], 3.6, A],
  [[-18.4, 2.6], [-24, 11.4], 5, S],
  [[-20.5, 15.6], [-10.1, 20.4], 3.8, A],
  [[1.5, 14.6], [-2.4, 20.4], 5.5, S],
  [[35.1, 32], [34.8, 41.1], 8, S],
  [[42.9, 33.4], [46.8, 35.3], 5, B],
  [[54.5, 43], [51, 50], 8, S],
  [[38.7, 47.6], [42.9, 48.3], 4, B],
  [[60.6, -152], [55.6, -138.5], 17, S],
  [[70.7, -143.9], [87, -138.2], 5, A],
  [[78.7, -126.3], [87, -129.9], 5.5, [0.22, 0.975]],
  [[63.5, -131], [72.4, -126.3], 3.2, A],
  [[101.3, -199.2], [113, -193], 4.5, A],
  [[100, -211.4], [97.7, -205.2], 4.5, S],
  [[48.4, -103.9], [57.8, -98.7], 4, A],
  [[76.2, -89.8], [83.7, -86.5], 5, B],
];
const stops = [
  [[50.7, -108.6], [58.7, -103.9]],
  [[78.6, -94.7], [83.3, -92.4]],
  [[73, -149.2], [81.7, -146]],
  [[36, -78.9], [43, -75.8]],
  [[47.5, -61.9], [45.6, -56.5]],
  [[57.6, -49.9], [55.3, -40.9]],
  [[71.6, -62.1], [77.9, -57.7]],
  [[-11.4, -2.2], [-1.7, 4]],
  [[28.3, 30.8], [27.7, 37.9]],
  [[43.4, 30.2], [48.4, 31.1]],
];
// Green bike lanes: centre line, width.
const bikes = [
  [[[118.4, -209.5], [108.5, -191.8], [81.7, -144.8], [76.5, -136], [71.7, -125.6], [46, -79.4], [42.5, -72.9]], 2],
  [[[33.6, -47.4], [2.6, 8.3]], 1.8],
  [[[-5.6, 20.4], [-30.5, 64]], 1.8],
  [[[80, -137], [79.9, -121], [78.5, -105], [75.2, -88], [73, -76.5], [69.2, -60.5]], 1.9],
  [[[62.8, -34.2], [60.4, -22.4], [58.6, -12], [54.8, 4], [46.3, 15.3], [42.5, 30.8], [40.9, 37]], 1.9],
  [[[38.7, 45.7], [36.4, 64]], 1.9],
];
// Solid white edges and lane lines; the third value dashes a line.
const lines = [
  [[65.4, -20.3], [59.5, 5]],
  [[70, -128], [44, -81.5], 1],
  [[66.9, -129.6], [40.9, -83.1], 1],
  [[111.6, -204], [82.4, -152], 1],
  [[108.5, -205.5], [79.3, -153.6], 1],
  [[23, -47], [-5, 2.5], 1],
  [[19.7, -48.6], [-8.3, 1], 1],
  [[27.9, -46], [-0.5, 4.6]],
  [[-14.5, 22], [-38, 64], 1],
  [[-18, 20.5], [-42.4, 64], 1],
  [[84.6, -114], [80.6, -97], 1],
  [[42.6, -53.8], [56, -46.4], 1],
  [[80.5, -34.6], [126, -9.6], 1],
  [[85, -39.8], [126, -17.3], 1],
  [[14, -68.4], [-46, -102.1], 1],
  [[11, -78.4], [-46, -110.4], 1],
];
const yellow = [
  [[42.6, -57.9], [60.7, -48.5]],
  [[79.5, -38.5], [127, -12]],
  [[17, -70.9], [-47, -106.5]],
];
// 23 St bus lanes hug both curbs: [from, to, width].
const buses = [
  [[47.6, -60.5], [62.6, -53.1], 3.1],
  [[40.4, -49.9], [54.9, -42.4], 3.1],
  [[76.3, -32.4], [126, -5.4], 3.1],
  [[83.4, -45.9], [126, -22.1], 3.1],
  [[20.4, -76.7], [-47, -114.6], 3.1],
  [[12.4, -61.8], [-47, -95.1], 3.1],
];
const words = [
  [[52, -58.3], [-S[0], -S[1]], "BUS ONLY"],
  [[48.2, -45.9], S, "BUS ONLY"],
  [[84, -28.2], S, "BUS ONLY"],
  [[94, -40], [-S[0], -S[1]], "BUS ONLY"],
];
const arrows = [
  [[61.7, -110], A], [[86.7, -106.5], B], [[78.9, -92], B],
  [[51.5, -99], A], [[93, -177], A], [[97, -176], A],
  [[21, -36.5], A], [[12.5, -30], A], [[-26, 36], A], [[-22.5, 38], A],
  [[46.3, 25.8], B], [[23.2, 29.4], S], [[52.7, -158], S],
];

export function markings(group, material) {
  const layers = { paint: [], white: [] };
  function quad(layer, corners, color) {
    layers[layer].push([corners, color]);
  }
  // A strip of the given width centred on a segment.
  function strip(layer, a, b, width, color) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      nx = ((b[1] - a[1]) / len) * width * 0.5,
      nz = (-(b[0] - a[0]) / len) * width * 0.5;
    quad(
      layer,
      [
        [a[0] + nx, a[1] + nz],
        [b[0] + nx, b[1] + nz],
        [b[0] - nx, b[1] - nz],
        [a[0] - nx, a[1] - nz],
      ],
      color,
    );
  }
  const WHITE = [5.2, 5.1, 4.8],
    YELLOW = [4.6, 2.8, 0.4],
    GREEN = [0.75, 1.35, 1.02],
    RED = [1.75, 0.6, 0.6];
  // A mitred ribbon along a polyline.
  function ribbon(layer, pts, width, color, offset = 0) {
    const sides = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)],
        b = pts[Math.min(pts.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        nx = (b[1] - a[1]) / l,
        nz = -(b[0] - a[0]) / l,
        at = (o) => [p[0] + nx * o, p[1] + nz * o];
      return [at(offset + width / 2), at(offset - width / 2)];
    });
    for (let i = 1; i < sides.length; i++)
      quad(
        layer,
        [sides[i - 1][0], sides[i][0], sides[i][1], sides[i - 1][1]],
        color,
      );
  }
  for (const [pts, w] of bikes) {
    ribbon("paint", pts, w, GREEN);
    ribbon("white", pts, 0.12, WHITE, w / 2);
    ribbon("white", pts, 0.12, WHITE, -w / 2);
  }
  for (const [a, b, w] of buses) strip("paint", a, b, w, RED);
  for (const [a, b, len, d] of crossings) {
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(2, Math.round(span / 0.98)),
      // Keep bars 40 cm wide when the crossing is skewed to the traffic.
      half = [(d[0] * len) / 2, (d[1] * len) / 2];
    for (let i = 0; i <= n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n,
        z = a[1] + ((b[1] - a[1]) * i) / n;
      strip(
        "white",
        [x - half[0], z - half[1]],
        [x + half[0], z + half[1]],
        0.4,
        WHITE,
      );
    }
  }
  for (const [a, b] of stops) strip("white", a, b, 0.45, WHITE);
  for (const [a, b, dashed] of lines) {
    if (!dashed) {
      strip("white", a, b, 0.12, WHITE);
      continue;
    }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      at = (s) => [
        a[0] + ((b[0] - a[0]) * s) / len,
        a[1] + ((b[1] - a[1]) * s) / len,
      ];
    for (let s = 1; s < len - 3; s += 12.19)
      strip("white", at(s), at(s + 3.05), 0.12, WHITE);
  }
  for (const [a, b] of yellow)
    for (const o of [-0.13, 0.13]) ribbon("white", [a, b], 0.1, YELLOW, o);
  for (const [[x, z], [dx, dz]] of arrows) {
    const at = (f, s) => [x + dx * f - dz * s, z + dz * f + dx * s];
    strip("white", at(-1.6, 0), at(0.7, 0), 0.16, WHITE);
    quad("white", [at(1.7, 0), at(0.6, 0.42), at(0.6, -0.42), at(1.7, 0)], WHITE);
  }

  let rank = 3;
  for (const [name, quads] of Object.entries(layers)) {
    const pos = [],
      col = [],
      uv = [];
    for (const [c, color] of quads)
      for (const t of [
        [0, 1, 2],
        [0, 2, 3],
      ]) {
        const [p, q, r] = t.map((i) => c[i]),
          up =
            (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
        for (const v of up ? [p, q, r] : [p, r, q]) {
          pos.push(v[0], 0, v[1]);
          uv.push(v[0] / 12, v[1] / 12);
          col.push(...color);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setAttribute(
      "normal",
      new T.Float32BufferAttribute(
        pos.map((_, i) => +(i % 3 === 1)),
        3,
      ),
    );
    const m = new T.Mesh(g, material(rank, true));
    m.position.y = 0.03 + rank * 0.0015;
    m.receiveShadow = true;
    group.add(m);
    rank++;
  }
  const board = document.createElement("canvas");
  board.width = 256;
  board.height = 512;
  const c = board.getContext("2d");
  c.fillStyle = "#d9d6cc";
  c.textAlign = "center";
  c.font = "bold 150px Arial Narrow, Arial, sans-serif";
  c.setTransform(0.72, 0, 0, 1.55, 128, 0);
  // The first word is the first one a driver reaches.
  c.fillText("ONLY", 0, 140, 340);
  c.fillText("BUS", 0, 305, 340);
  const map = new T.CanvasTexture(board);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const letters = material(5, false, map);
  for (const [[x, z], [dx, dz]] of words) {
    const m = new T.Mesh(new T.PlaneGeometry(2.4, 5.6), letters);
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz));
    m.position.set(x, 0.04, z);
    m.receiveShadow = true;
    group.add(m);
  }
}
