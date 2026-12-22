import * as T from "./three.module.min.js";

// Each profile runs from the rear bumper toward +Z. Bake the trim once, so
// adding another car changes instance transforms rather than draw calls.
function vehicle(suv, taxi) {
  const layers = [[], [], [], []];
  const paint = 0,
    glass = 1,
    trim = 2,
    lights = 3;
  const ink = 0x15161b,
    metal = 0xb1b9c1,
    white = 0xffffff;
  function add(layer, geo, color, x = 0, y = 0, z = 0) {
    geo.translate(x, y, z);
    layers[layer].push([geo, new T.Color(color)]);
  }
  function strip(layer, color, x, y, z, w, h, d, angle = 0) {
    add(layer, new T.BoxGeometry(w, h, d).rotateX(angle), color, x, y, z);
  }
  // Rounded shoulders, narrowing sills and a slightly crowned upper surface.
  function loft(layer, color, stations) {
    const vertices = [],
      indices = [];
    const section = [
      [0.84, 0],
      [0.96, 0.09],
      [1, 0.58],
      [0.97, 0.82],
      [0.88, 0.94],
      [0.63, 0.99],
      [0, 1],
      [-0.63, 0.99],
      [-0.88, 0.94],
      [-0.97, 0.82],
      [-1, 0.58],
      [-0.96, 0.09],
      [-0.84, 0],
    ];
    const n = section.length;
    for (const [z, width, low, high, taper = 0] of stations) {
      const start = vertices.length / 3;
      for (const [x, t] of section)
        vertices.push(x * (width - t * taper), low + t * (high - low), z);
      if (!start) continue;
      for (let i = 0; i < n; i++) {
        const a = start + i,
          b = start + ((i + 1) % n);
        indices.push(a - n, b - n, a, b - n, b, a);
      }
    }
    const end = vertices.length / 3 - n;
    for (let i = 1; i < n - 1; i++)
      indices.push(0, i + 1, i, end, end + i, end + i + 1);
    const mesh = new T.BufferGeometry();
    mesh.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    mesh.setIndex(indices);
    mesh.computeVertexNormals();
    add(layer, mesh, color);
  }
  const belt = suv ? 1.08 : 0.9,
    roof = suv ? 1.74 : 1.46;
  loft(paint, white, [
    [-2.32, 0.66, 0.31, belt - 0.08],
    [-2.26, 0.84, 0.23, belt],
    [-1.95, 0.94, 0.22, belt + 0.04],
    [-1.46, 0.96, 0.22, belt + 0.06],
    [-0.45, 0.935, 0.21, belt],
    [0.86, 0.935, 0.21, belt - 0.02],
    [1.45, 0.96, 0.22, belt - 0.03],
    [2, 0.9, 0.22, belt - 0.11],
    [2.25, 0.76, 0.26, belt - 0.2],
    [2.29, 0.58, 0.34, belt - 0.24],
  ]);
  const back = suv ? -2.15 : -1.79,
    pillar = suv ? -1.76 : -0.99;
  loft(glass, 0x263647, [
    [back, 0.79, belt - 0.17, belt + 0.03, 0.04],
    [pillar, 0.84, belt - 0.16, roof - 0.07, 0.11],
    [-0.55, 0.875, belt - 0.15, roof, 0.12],
    [0.27, 0.87, belt - 0.14, roof - 0.03, 0.12],
    [1.14, 0.805, belt - 0.14, belt - 0.015, 0.07],
  ]);
  loft(paint, white, [
    [pillar - 0.19, 0.68, roof - 0.21, roof - 0.16],
    [pillar, 0.717, roof - 0.11, roof - 0.025],
    [-0.52, 0.739, roof - 0.063, roof + 0.022],
    [0.26, 0.726, roof - 0.088, roof],
    [0.44, 0.68, roof - 0.16, roof - 0.116],
  ]);
  // High stop light on the hatch lip or at the foot of the back glass.
  // The glowing insert is instanced only under braking in vehicles.js.
  if (suv) {
    strip(paint, white, 0, 1.66, -1.826, 1.34, 0.085, 0.30);
    strip(lights, 0x710c18, 0, 1.637, -1.98, 0.43, 0.046, 0.014);
  } else {
    strip(trim, ink, 0, 1.046, -1.535, 0.39, 0.084, 0.12);
    strip(lights, 0x710c18, 0, 1.06, -1.60, 0.35, 0.05, 0.014);
  }
  strip(trim, ink, 0, 0.275, 0, 1.77, 0.15, 4.47);
  strip(trim, ink, 0, 0.465, 2.274, 1.14, 0.24, 0.045);
  strip(trim, metal, 0, 0.592, 2.299, 1.13, 0.023, 0.025);
  strip(trim, 0xffc653, 0, 0.53, -2.329, 0.35, 0.17, 0.025);
  strip(trim, 0xe0d9c8, 0, 0.445, 2.304, 0.34, 0.15, 0.024);
  for (const side of [-1, 1]) {
    const x = side * 0.62;
    // The separate stop lamps in vehicles.js sit at -2.345 m. Leave them
    // room to cover the dim lens and the narrow running light when active.
    strip(lights, 0x710c18, x, belt - 0.18, -2.306, 0.41, 0.113, 0.06);
    strip(lights, 0xcf1927, x, belt - 0.153, -2.337, 0.363, 0.019, 0.005);
    // Sweep the lens back with the fender. The old flat strip was buried
    // in the nose at its inner edge, hiding the lamp from oncoming drivers.
    const lampY = belt - 0.28, sweep = side * Math.atan(0.28);
    const lens = (geometry, color, offset, dy, depth) =>
      add(lights, geometry.rotateY(sweep), color, side * offset, lampY + dy,
        2.285 - (offset - 0.62) * 0.28 + depth);
    lens(new T.BoxGeometry(0.42, 0.155, 0.08), ink, 0.62, 0, -0.048);
    for (const offset of [0.51, 0.65])
      lens(new T.CircleGeometry(0.043, 12), 0xfff4d8, offset, 0, 0);
    lens(new T.PlaneGeometry(0.315, 0.018), 0xe3f3ff, 0.59, 0.06, 0);
    lens(new T.PlaneGeometry(0.044, 0.102), 0xffa42a, 0.78, 0, 0);
    strip(
      trim,
      ink,
      side * 0.806,
      belt + 0.185,
      -0.25,
      0.06,
      roof - belt - 0.07,
      0.1,
    );
    strip(trim, metal, side * 0.866, belt - 0.03, -0.32, 0.025, 0.035, 2.28);
    strip(paint, white, side * 0.957, belt + 0.072, 0.73, 0.225, 0.119, 0.19);
    for (const z of [-0.91, 0.12])
      strip(trim, metal, side * 0.94, belt - 0.15, z, 0.034, 0.036, 0.17);
    for (const z of [-1.44, 1.44]) {
      const radius = suv ? 0.38 : 0.34;
      for (const [r, width, cx, color] of [
        [radius, 0.24, 0.867, ink],
        [radius * 0.67, 0.024, 0.987, metal],
        [radius * 0.49, 0.025, 0.991, 0x363b44],
        [radius * 0.23, 0.03, 1, metal],
      ])
        add(
          trim,
          new T.CylinderGeometry(r, r, width, 16).rotateZ(Math.PI / 2),
          color,
          side * cx,
          radius,
          z,
        );
    }
  }
  if (taxi) {
    // Two-sided roof light and front-door roundels. Bake the lettering
    // into the existing batches so each cab needs no texture or extra draw.
    strip(trim, ink, 0, roof + 0.05, -0.23, 0.72, 0.079, 0.35);
    strip(trim, ink, 0, roof + 0.161, -0.23, 0.67, 0.193, 0.26);
    for (const side of [-1, 1]) {
      add(
        trim,
        new T.CircleGeometry(0.188, 24).rotateY((side * Math.PI) / 2),
        ink,
        side * 0.939,
        0.543,
        0.366,
      );
      for (const [offset, w, h] of [
        [0.085, 0.206, 0.046],
        [-0.025, 0.047, 0.195],
      ]) {
        add(
          paint,
          new T.PlaneGeometry(w, h).rotateY((side * Math.PI) / 2),
          white,
          side * 0.942,
          0.543 + offset,
          0.366,
        );
      }
      const y = roof + 0.16,
        z = -0.23 + side * 0.132;
      add(
        lights,
        new T.PlaneGeometry(0.634, 0.163).rotateY(side > 0 ? 0 : Math.PI),
        0xffdf86,
        0,
        y,
        z,
      );
      function stroke(x, dy, length, angle = 0) {
        add(
          lights,
          new T.PlaneGeometry(0.022, length)
            .rotateZ(angle)
            .rotateY(side > 0 ? 0 : Math.PI),
          ink,
          side * x,
          y + dy,
          z + side * 0.003,
        );
      }
      stroke(-0.198, 0, 0.126);
      stroke(-0.198, 0.052, 0.108, Math.PI / 2);
      stroke(-0.091, 0, 0.132, -0.32);
      stroke(-0.051, 0, 0.132, 0.32);
      stroke(-0.071, -0.014, 0.066, Math.PI / 2);
      stroke(0.065, 0, 0.146, 0.61);
      stroke(0.065, 0, 0.146, -0.61);
      stroke(0.184, 0, 0.125);
    }
  }
  return layers.map((parts) => {
    const vertices = [],
      normals = [],
      colors = [],
      indices = [];
    for (const [geo, color] of parts) {
      const start = vertices.length / 3;
      vertices.push(...geo.attributes.position.array);
      normals.push(...geo.attributes.normal.array);
      for (let i = 0; i < geo.attributes.position.count; i++)
        colors.push(color.r, color.g, color.b);
      for (const i of geo.index.array) indices.push(start + i);
    }
    const result = new T.BufferGeometry();
    for (const [name, values] of Object.entries({
      position: vertices,
      normal: normals,
      color: colors,
    }))
      result.setAttribute(name, new T.Float32BufferAttribute(values, 3));
    result.setIndex(indices);
    return result;
  });
}

export function traffic(scene) {
  const capacity = 128,
    matrix = new T.Matrix4(),
    color = new T.Color();
  const materials = [
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.29,
      metalness: 0.32,
    }),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.14,
      metalness: 0.48,
    }),
    new T.MeshLambertMaterial({ vertexColors: true }),
    new T.MeshBasicMaterial({ vertexColors: true }),
  ];
  const fleet = [
    [false, false],
    [true, false],
    [false, true],
  ].map(([suv, taxi]) =>
    vehicle(suv, taxi).map((geometry, i) => {
      const mesh = new T.InstancedMesh(geometry, materials[i], capacity);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = i < 2;
      mesh.receiveShadow = i !== 3;
      scene.add(mesh);
      return mesh;
    }),
  );
  return {
    reset() {
      for (const parts of fleet) for (const mesh of parts) mesh.count = 0;
    },
    add(x, y, z, angle, tint, type) {
      const parts = fleet[type],
        i = parts[0].count;
      if (i >= capacity) return;
      matrix.makeRotationY(angle).setPosition(x, y, z);
      parts[0].setColorAt(i, color.set(tint));
      for (const part of parts) part.setMatrixAt(part.count++, matrix);
    },
    finish() {
      for (const parts of fleet)
        for (const mesh of parts) {
          if (!mesh.count) continue;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
    },
  };
}
