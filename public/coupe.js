import * as T from "./three.module.min.js";

// Metres, nose towards -Z. Each body station defines the shoulder and crown.
const stations = [
  [-2.29, 0.69, 0.46, 0.49],
  [-2.24, 0.81, 0.54, 0.56],
  [-2.08, 0.9, 0.63, 0.62],
  [-1.78, 0.954, 0.765, 0.68],
  [-1.43, 0.97, 0.83, 0.715],
  [-1.09, 0.951, 0.81, 0.76],
  [-0.76, 0.928, 0.79, 0.79],
  [0, 0.921, 0.775, 0.8],
  [0.75, 0.96, 0.83, 0.84],
  [1.4, 1, 0.9, 0.88],
  [1.8, 0.985, 0.86, 0.87],
  [2.15, 0.927, 0.825, 0.842],
  [2.26, 0.81, 0.77, 0.792],
];
function profile(z) {
  const i = Math.max(
      1,
      stations.findIndex((v) => v[0] >= z),
    ),
    a = stations[i - 1],
    b = stations[i];
  return a.map((x, k) => T.MathUtils.lerp(x, b[k], (z - a[0]) / (b[0] - a[0])));
}
function finish(color, roughness = 0.27, metalness = 0.46) {
  return new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: T.DoubleSide,
  });
}
// Bake static panels by material. Keep wheel assemblies independent for animation.
function batch(parent) {
  const layers = new Map();
  function add(mat, geo, x = 0, y = 0, z = 0) {
    if (!layers.has(mat)) layers.set(mat, [[], [], []]);
    const [p, n, idx] = layers.get(mat),
      offset = p.length / 3;
    geo.translate(x, y, z);
    p.push(...geo.attributes.position.array);
    n.push(...geo.attributes.normal.array);
    if (geo.index) {
      for (const k of geo.index.array) idx.push(offset + k);
    } else
      for (let k = 0; k < geo.attributes.position.count; k++)
        idx.push(offset + k);
    geo.dispose();
  }
  function panel(mat, rows) {
    const points = [],
      index = [],
      width = rows[0].length;
    for (const row of rows) for (const p of row) points.push(...p);
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < width - 1; i++) {
        const a = j * width + i,
          b = a + width;
        index.push(a, b, b + 1, a, b + 1, a + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    add(mat, g);
  }
  function bake() {
    for (const [mat, [p, n, idx]] of layers) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
      g.setIndex(idx);
      const mesh = new T.Mesh(g, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.brakeLight = !!mat.userData.brakeLight;
      if (mat.userData.reverseLight) {
        mesh.userData.reverseLight = true;
        mesh.visible = mesh.castShadow = mesh.receiveShadow = false;
      }
      parent.add(mesh);
    }
  }
  return { add, panel, bake };
}
// Occlusion from the undertray and tyres is still visible on shaded roads.
// One feathered patch follows the ground independently of suspension tilt.
function contactPatch() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 ground;
      void main() {
        ground = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 ground;
      void main() {
        vec2 p = abs(ground);
        vec2 d = max(p - vec2(.63, 1.76), 0.);
        float body = .52 * (1. - smoothstep(.06, .71, length(d)));
        vec2 tyre = (p - vec2(.838, 1.41)) / vec2(.31, .38);
        float contact = .74 * (1. - smoothstep(.17, 1., length(tyre)));
        gl_FragColor = vec4(0., 0., 0., body + (1. - body) * contact);
      }`,
  });
  const patch = new T.Mesh(
    new T.PlaneGeometry(2.7, 4.96).rotateX(-Math.PI / 2),
    material,
  );
  patch.userData.contactPatch = true;
  patch.position.y = 0.039;
  return patch;
}

export function coupe(color = 0x0aadb3) {
  const car = new T.Group(),
    { add, panel, bake } = batch(car);
  const paint = finish(color, 0.21, 0.51),
    glass = finish(0x10202c, 0.095, 0.65),
    black = finish(0x11131a, 0.47, 0.15),
    silver = finish(0xbcc5ce, 0.21, 0.74),
    red = finish(0xd31222),
    white = finish(0xfff5d4);
  const reverse = new T.MeshBasicMaterial({ color: 0xf3fbff });
  reverse.userData.reverseLight = true;
  red.userData.brakeLight = true;
  white.emissive.setHex(0xffedcb);
  const zList = stations
    .map((a) => a[0])
    .concat([-1.816, -1.004, 1.004, 1.816]);
  for (const axle of [-1.41, 1.41])
    for (let i = 0; i <= 32; i++)
      zList.push(axle + 0.401 * Math.cos((i * Math.PI) / 32));
  const sections = zList.sort((a, b) => a - b).map(profile);
  for (const s of [-1, 1]) {
    const skin = sections.map(([z, w, h, c]) => {
      const dz = Math.abs(Math.abs(z) - 1.41),
        arch =
          dz <= 0.401
            ? 0.355 + Math.sqrt(Math.max(0, 0.401 ** 2 - dz ** 2))
            : 0.17;
      const base = Math.min(h - 0.015, arch);
      return [
        [s * (w - 0.047), base, z],
        [s * (w - 0.01), base + (h - base) * 0.36, z],
        [s * w, h - 0.026, z],
        [s * (w - 0.025), h + 0.003, z],
        [s * w * 0.84, h + 0.019, z],
        [s * w * 0.61, c + 0.015, z],
        [0, c + 0.027, z],
      ];
    });
    panel(paint, skin);
    panel(
      black,
      skin.map((row) => [row[0], [s * 0.69, row[0][1], row[0][2]]]),
    );
    // Match the two lower edges of the fender exactly. A scaled-down
    // copy of the upper edge leaves daylight at the bumper corners.
    for (const i of [0, skin.length - 1]) {
      const [bottom, belt, ...top] = skin[i];
      const rowAt = ([width, y, z]) =>
        top.map(([x]) => [(x / top[0][0]) * width, y, z]);
      panel(paint, [rowAt(bottom), rowAt(belt), top]);
    }
    // Continuous curved glazing and painted A/C pillars.
    const cabin = [
      [-1.03, 0.76, 0.78, 0.785],
      [-0.91, 0.775, 0.843, 0.88],
      [-0.42, 0.72, 1.145, 1.212],
      [-0.19, 0.692, 1.217, 1.294],
      [0.07, 0.686, 1.241, 1.323],
      [0.53, 0.683, 1.227, 1.302],
      [0.74, 0.69, 1.195, 1.263],
      [1.15, 0.727, 1.056, 1.12],
      [1.64, 0.778, 0.891, 0.925],
      [1.78, 0.805, 0.848, 0.874],
    ];
    const roof = cabin.map(([z, w, y, c]) => [
      [s * w, y, z],
      [s * w * 0.86, c - 0.017, z],
      [0, c, z],
    ]);
    panel(glass, roof.slice(0, 4));
    panel(paint, roof.slice(3, 7));
    panel(glass, roof.slice(6));
    const sides = cabin.map(([z, w, y, c]) => {
      const [, b, h] = profile(z);
      return [
        [s * (b - 0.069), h + 0.014, z],
        [s * (w + 0.009), y - 0.035, z],
        [s * w, y, z],
      ];
    });
    panel(
      glass,
      sides.map((r) => r.slice(0, 2)),
    );
    panel(
      paint,
      sides.map((r) => r.slice(1)),
    );
    panel(
      paint,
      sides.slice(7).map((r) => r.slice(0, 2)),
    );
    function line(mat, points, r) {
      add(
        mat,
        new T.TubeGeometry(
          new T.CatmullRomCurve3(
            points.map(([x, y, z]) => new T.Vector3(s * x, y, z)),
          ),
          18,
          r,
          6,
          false,
        ),
      );
    }
    line(
      black,
      [
        [0.864, 0.81, -0.9],
        [0.866, 0.798, 0],
        [0.887, 0.844, 0.74],
        [0.925, 0.897, 1.28],
      ],
      0.014,
    );
    line(
      black,
      [
        [0.711, 1.202, 0.54],
        [0.784, 1.015, 0.54],
        [0.878, 0.834, 0.54],
      ],
      0.025,
    );
    line(
      black,
      [
        [0.938, 0.752, -0.89],
        [0.916, 0.42, -0.85],
        [0.896, 0.253, -0.72],
        [0.902, 0.249, 0.58],
        [0.948, 0.45, 0.69],
        [0.954, 0.808, 0.64],
      ],
      0.006,
    );
    line(
      black,
      [
        [0.846, 0.86, -0.67],
        [0.942, 0.898, -0.67],
        [1.015, 0.92, -0.71],
      ],
      0.022,
    );
    add(
      paint,
      new T.SphereGeometry(1, 18, 10).scale(0.127, 0.052, 0.087),
      s * 1.015,
      0.94,
      -0.707,
    );
    add(black, new T.BoxGeometry(0.03, 0.025, 0.157), s * 0.946, 0.736, 0.486);
    add(black, new T.BoxGeometry(0.095, 0.075, 1.95), s * 0.884, 0.166, 0);
    // Fit both clear lenses into the existing rear fascia. The two lit
    // faces share one batch, hidden entirely when the car isn't backing up.
    add(silver, new T.BoxGeometry(0.154, 0.038, 0.014), s * 0.352, 0.59, 2.267);
    add(reverse, new T.PlaneGeometry(0.144, 0.03), s * 0.352, 0.59, 2.276);
    // Wraparound light strips, vents, and stainless exhaust tips.
    line(
      red,
      [
        [0.012, 0.667, 2.27],
        [0.55, 0.665, 2.27],
        [0.775, 0.68, 2.266],
        [0.87, 0.708, 2.219],
        [0.935, 0.727, 2.12],
      ],
      0.023,
    );
    line(
      red,
      [
        [0.48, 0.59, 2.268],
        [0.741, 0.593, 2.268],
        [0.82, 0.623, 2.252],
      ],
      0.017,
    );
    line(
      white,
      [
        [0.445, 0.511, -2.265],
        [0.713, 0.536, -2.255],
        [0.828, 0.603, -2.158],
        [0.895, 0.67, -2.015],
      ],
      0.027,
    );
    add(
      black,
      new T.BoxGeometry(0.375, 0.134, 0.055),
      s * 0.593,
      0.344,
      -2.285,
    );
    add(
      silver,
      new T.CylinderGeometry(0.078, 0.078, 0.21, 24).rotateX(Math.PI / 2),
      s * 0.632,
      0.266,
      2.226,
    );
    add(
      black,
      new T.CylinderGeometry(0.061, 0.061, 0.018, 24).rotateX(Math.PI / 2),
      s * 0.632,
      0.266,
      2.328,
    );
  }
  add(black, new T.BoxGeometry(1.48, 0.11, 4.39), 0, 0.198, 0);
  add(black, new T.BoxGeometry(1.56, 0.166, 0.047), 0, 0.63, 2.24);
  // The diffuser wraps up around the twin exhausts. Keep all strakes
  // in the existing trim batch so every car still costs the same draws.
  const rear = [
    [-0.76, 0.292],
    [-0.709, 0.349],
    [-0.63, 0.368],
    [-0.552, 0.349],
    [-0.46, 0.286],
    [0, 0.305],
    [0.46, 0.286],
    [0.552, 0.349],
    [0.63, 0.368],
    [0.709, 0.349],
    [0.76, 0.292],
  ];
  panel(
    black,
    rear.map(([x, h]) => [
      [x, h, 2.255],
      [x, h - 0.012, 2.287],
      [x, 0.198, 2.305],
      [x, 0.146, 2.321],
      [x, 0.143, 2.08],
    ]),
  );
  for (const x of [-0.45, -0.24, 0.24, 0.45]) {
    add(
      black,
      new T.BoxGeometry(0.016, 0.124, 0.25).rotateX(-0.21),
      x,
      0.183,
      2.208,
    );
  }
  add(black, new T.BoxGeometry(0.81, 0.18, 0.067), 0, 0.337, -2.272);
  add(finish(0xeab443), new T.BoxGeometry(0.32, 0.151, 0.035), 0, 0.438, 2.264);
  // Embossed OS-23 plate and narrow polished trim above the rear valance.
  const glyphs = [
    0b111101101101111, 0b111100111001111, 0b000000111000000, 0b111001111100111,
    0b111001111001111,
  ];
  glyphs.forEach((bits, k) => {
    for (let i = 0; i < 15; i++)
      if (bits & (1 << (14 - i)))
        add(
          black,
          new T.BoxGeometry(0.012, 0.016, 0.006),
          (k - 2) * 0.05 + ((i % 3) - 1) * 0.011,
          0.438 + (2 - Math.floor(i / 3)) * 0.015,
          2.284,
        );
  });
  add(silver, new T.BoxGeometry(0.44, 0.012, 0.025), 0, 0.528, 2.268);
  // Tapered aerofoil with swept supports and curved end plates.
  const carbon = finish(0x191d21, 0.32, 0.36);
  const blade = [];
  for (let n = -12; n <= 12; n++) {
    const f = n / 12,
      x = f * 0.885,
      y = 1.028 + 0.024 * f * f,
      z = 2.063 + 0.057 * f * f;
    blade.push([
      [x, y, z - 0.118],
      [x, y + 0.024, z - 0.091],
      [x, y + 0.033, z + 0.022],
      [x, y + 0.052, z + 0.118],
      [x, y + 0.033, z + 0.118],
      [x, y - 0.009, z - 0.046],
      [x, y, z - 0.118],
    ]);
  }
  panel(carbon, blade);
  for (const side of [-1, 1]) {
    const foot = side * 0.493;
    add(
      carbon,
      new T.BoxGeometry(0.045, 0.236, 0.086).rotateX(0.39),
      foot,
      0.935,
      2.012,
    );
    add(carbon, new T.BoxGeometry(0.084, 0.023, 0.18), foot, 0.863, 1.977);
    const fin = new T.Shape();
    fin.moveTo(-0.137, -0.034);
    fin.quadraticCurveTo(-0.12, 0.083, 0.13, 0.081);
    fin.lineTo(0.142, -0.023);
    fin.lineTo(0.042, -0.06);
    fin.closePath();
    add(
      paint,
      new T.ExtrudeGeometry(fin, {
        depth: 0.012,
        bevelSize: 0.004,
        bevelThickness: 0.003,
        bevelSegments: 2,
      }).rotateY(-Math.PI / 2),
      side * 0.884,
      1.068,
      2.117,
    );
  }
  add(red, new T.BoxGeometry(0.37, 0.021, 0.031), 0, 1.067, 2.173);
  bake();
  const wheel = new T.Group(),
    kit = batch(wheel);
  const rim = finish(0xd2d8db, 0.26, 0.77),
    rubber = finish(0x131319, 0.79, 0.02);
  kit.add(
    rubber,
    new T.CylinderGeometry(0.35, 0.35, 0.226, 48).rotateZ(Math.PI / 2),
  );
  for (const s of [-1, 1]) {
    kit.add(
      rubber,
      new T.TorusGeometry(0.309, 0.042, 10, 48).rotateY(Math.PI / 2),
      s * 0.088,
    );
    kit.add(
      rim,
      new T.TorusGeometry(0.254, 0.012, 8, 48).rotateY(Math.PI / 2),
      s * 0.131,
    );
    kit.add(
      black,
      new T.CylinderGeometry(0.242, 0.242, 0.013, 40).rotateZ(Math.PI / 2),
      s * 0.12,
    );
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5;
      kit.add(
        rim,
        new T.BoxGeometry(0.018, 0.232, 0.024).rotateX(a + 0.13),
        s * 0.133,
        0.136 * Math.cos(a),
        0.136 * Math.sin(a),
      );
    }
    kit.add(
      silver,
      new T.CylinderGeometry(0.059, 0.059, 0.023, 18).rotateZ(Math.PI / 2),
      s * 0.141,
    );
  }
  kit.bake();
  for (const x of [-0.838, 0.838])
    for (const z of [-1.41, 1.41]) {
      const w = wheel.clone();
      w.position.set(x, 0.355, z);
      w.userData.wheel = true;
      w.userData.hub = [x, 0.355, z];
      w.userData.spin = 0;
      w.rotation.order = "YXZ";
      car.add(w);
    }
  car.add(contactPatch());
  return car;
}
// The car group tilts around its suspension in YXZ order. Cancel only the
// body pitch and roll at the hubs, retaining world heading and road elevation.
const tilt = new T.Euler(0, 0, 0, "YXZ");
const inverseTilt = new T.Quaternion();
export function rollWheels(car, body, dt) {
  tilt.set(body.pitch ?? 0, 0, body.roll ?? 0);
  inverseTilt.setFromEuler(tilt).invert();
  // Ackermann geometry for the rendered 2.82 m wheelbase. Positive steer
  // turns toward -X. Work in curvature to avoid dividing by zero at center.
  const tangent = Math.tan(body.steer ?? 0);
  const curvature = tangent / 2.82;
  const advance = (dt * body.speed) / 0.35;
  for (const w of car.children) {
    if (w.userData.reverseLight) {
      // Server speed is shared even when the driver uses a custom controller.
      w.visible = body.speed < 0;
      continue;
    }
    if (w.userData.contactPatch) {
      w.visible = Math.abs(body.y ?? 0) < 0.05;
      w.position.set(0, 0.039, 0).applyQuaternion(inverseTilt);
      w.quaternion.copy(inverseTilt);
      continue;
    }
    if (!w.userData.wheel) continue;
    const hub = w.userData.hub;
    const forward = 1 + hub[0] * curvature;
    const cross = hub[2] < 0 ? tangent : 0;
    const steer = cross ? Math.atan2(cross, forward) : 0;
    const travel = cross
      ? Math.sqrt(forward * forward + cross * cross)
      : forward;
    w.userData.spin = (w.userData.spin - advance * travel) % (2 * Math.PI);
    w.position.fromArray(hub).applyQuaternion(inverseTilt);
    w.rotation.set(w.userData.spin, steer, 0, "YXZ");
    if (tilt.x || tilt.z) w.quaternion.premultiply(inverseTilt);
  }
}
