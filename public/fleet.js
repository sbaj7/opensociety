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
  const belt = suv ? 1.08 : 0.9,
    roof = suv ? 1.74 : 1.46,
    radius = suv ? 0.38 : 0.34,
    axle = 1.44;
  // Smooth interpolation through rows of [z, ...values] without overshoot.
  function along(rows, z) {
    let i = 1;
    while (i < rows.length - 1 && z > rows[i][0]) i++;
    const a = rows[i - 1], b = rows[i],
      t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0]))),
      slope = (j, k) => {
        const p = rows[j - 1], q = rows[j], r = rows[j + 1];
        if (!p || !r) return (b[k] - a[k]) / (b[0] - a[0]);
        const l = (q[k] - p[k]) / (q[0] - p[0]), m = (r[k] - q[k]) / (r[0] - q[0]);
        return l * m <= 0 ? 0 : (2 * l * m) / (l + m);
      };
    return a.slice(1).map((_, n) => {
      const k = n + 1, h = b[0] - a[0], u = 1 - t;
      return a[k] * (1 + 2 * t) * u * u + b[k] * (3 - 2 * t) * t * t +
        h * (slope(i - 1, k) * t * u * u - slope(i, k) * t * t * u);
    });
  }
  // [across, up] for one side, from the sill to the centreline.
  const curve = (rows, s) => along(rows, s);
  const FLANK = [[0, 0.9, 0], [0.12, 0.965, 0.08], [0.3, 0.992, 0.3], [0.45, 1, 0.52],
    [0.55, 0.99, 0.68], [0.65, 0.968, 0.84], [0.74, 0.915, 0.95], [0.84, 0.76, 0.99], [1, 0, 1.01]];
  const HOUSE = [[0, 1, 0], [0.25, 0.985, 0.3], [0.5, 0.955, 0.64], [0.64, 0.92, 0.86],
    [0.74, 0.86, 0.955], [0.84, 0.68, 0.99], [1, 0, 1.012]];
  const shell = [
    [-2.31, 0.79, 0.33, belt - 0.09], [-2.25, 0.88, 0.25, belt - 0.015],
    [-2.05, 0.92, 0.22, belt + 0.03], [-1.46, 0.95, 0.2, belt + 0.05],
    [-0.45, 0.935, 0.2, belt + 0.01], [0.86, 0.935, 0.2, belt - 0.01],
    [1.45, 0.95, 0.2, belt - 0.045], [1.95, 0.91, 0.2, belt - 0.115],
    [2.17, 0.865, 0.22, belt - 0.175], [2.235, 0.75, 0.25, belt - 0.21], [2.265, 0.62, 0.3, belt - 0.24],
  ];
  const arch = radius + 0.055;
  function flank(z, side, s, out = 0) {
    const [w, low, high] = along(shell, z), [x, t] = curve(FLANK, s);
    let y = low + t * (high - low);
    for (const c of [-axle, axle]) {
      const d = Math.abs(z - c);
      if (d < arch) y = Math.max(y, Math.min(high, radius + Math.sqrt(arch * arch - d * d)));
    }
    return [side * (x * w + out * (s < 0.72 ? 1 : 0.3)), y + (s < 0.72 ? 0 : out), z];
  }
  const tail = suv ? -2.13 : -1.79,
    pillar = suv ? -1.8 : -0.99;
  const cabin = [
    [tail, 0.77, belt - 0.05, belt + 0.03],
    [pillar, 0.84, belt - 0.05, roof - 0.055],
    [-0.5, 0.862, belt - 0.05, roof + 0.012],
    [0.2, 0.86, belt - 0.05, roof - 0.012],
    [0.42, 0.856, belt - 0.05, roof - 0.085],
    [1.2, 0.8, belt - 0.05, belt - 0.02],
  ];
  function house(z, side, s, out = 0) {
    const [w, low, high] = along(cabin, z), [x, t] = curve(HOUSE, s),
      y = low + t * (high - low);
    return [side * (x * (w - 0.17 * (y - belt)) + out * (s < 0.7 ? 1 : 0.2)),
      y + (s < 0.62 ? 0 : out), z];
  }
  // A smooth skin over both sides between two rows of z and two of s.
  function skin(layer, color, point, zs, ss, out = 0, sides = [-1, 1]) {
    for (const side of sides) {
      const pos = [], index = [], n = ss.length;
      zs.forEach((z, i) =>
        ss.forEach((s, j) => {
          pos.push(...point(z, side, typeof s === "function" ? s(z) : s, out));
          if (!i || !j) return;
          const d = i * n + j, c = d - 1, b = d - n, a = b - 1;
          index.push(...(side > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
        }),
      );
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      // Both halves meet along the centreline, so share its upright normal.
      ss.forEach((s, j) => {
        if (s !== 1) return;
        zs.forEach((_, i) => {
          const k = i * n + j, N = g.attributes.normal, y = N.getY(k), z = N.getZ(k),
            l = Math.hypot(y, z) || 1;
          N.setXYZ(k, 0, y / l, z / l);
        });
      });
      add(layer, g, color);
    }
  }
  const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const ring = [];
  for (const c of [-axle, axle])
    for (let i = 0; i <= 10; i++) ring.push(c - arch * 1.0001 * Math.cos((i * Math.PI) / 10));
  const long = [...new Set([...span(-2.31, 2.265, 26), ...ring, 2.235, 2.2, -2.28])].sort((a, b) => a - b);
  const RISE = [0, 0.06, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.67, 0.72, 0.78, 0.86, 1];
  skin(paint, white, flank, long, RISE);
  // Close the nose and the tail.
  for (const [z, face] of [[-2.31, -1], [2.265, 1]]) {
    const pos = [0, along(shell, z)[1] + 0.12, z], index = [], n = RISE.length;
    for (const side of [1, -1]) for (const s of RISE) pos.push(...flank(z, side, s));
    for (const o of [1, n + 1])
      for (let i = 0; i < n - 1; i++)
        index.push(0, ...((o === 1) === face > 0 ? [o + i, o + i + 1] : [o + i + 1, o + i]));
    index.push(0, ...(face > 0 ? [n + 1, 1] : [1, n + 1]));
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    add(paint, g, white);
  }
  // Glass you can see through, held by painted pillars and a pressed roof.
  const glazed = [...span(tail, pillar, 6), ...span(pillar, 0.42, 8).slice(1), ...span(0.42, 1.2, 7).slice(1)];
  skin(glass, 0x1b2730, house, glazed, [0, 0.25, 0.5, 0.64, 0.7, 0.74, 0.84, 1]);
  skin(paint, white, house, span(pillar - 0.03, 0.36, 9), [0.66, 0.7, 0.74, 0.84, 0.92, 1], 0.014);
  skin(paint, white, house, span(0.33, 1.2, 8), [0.63, 0.68, 0.73, 0.77], 0.012);
  skin(paint, white, house, span(tail, pillar, 6), [0.6, 0.66, 0.74, 0.79], 0.012);
  // The rear pillar leans with the back glass; a black post splits the doors.
  skin(paint, white, house, span(pillar - (suv ? 0.33 : 0.8), pillar + (suv ? -0.12 : -0.08), 6), [0, 0.25, 0.5, 0.66], 0.01);
  skin(trim, ink, house, [-0.36, -0.26], [0.05, 0.25, 0.5, 0.67], 0.008);
  if (suv) skin(trim, ink, house, [-1.24, -1.16], [0.05, 0.25, 0.5, 0.67], 0.008);
  // Shut lines follow the pressed metal.
  const seam = (points) => {
    for (const side of [-1, 1])
      for (let i = 1; i < points.length; i++) {
        const [z0, s0] = points[i - 1], [z1, s1] = points[i],
          flat = Math.abs(z1 - z0) > 0.2,
          e = 0.007, k = flat ? 0.012 : 0,
          quad = [[z0 - (flat ? 0 : e), s0 - k], [z0 + (flat ? 0 : e), s0 + k],
            [z1 - (flat ? 0 : e), s1 - k], [z1 + (flat ? 0 : e), s1 + k]].flatMap(([z, s]) => flank(z, side, s, 0.003));
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(quad, 3));
        g.setIndex([0, 1, 2, 1, 3, 2, 0, 2, 1, 1, 2, 3]);
        g.setAttribute("normal", new T.Float32BufferAttribute(Array(4).fill([side, 0, 0]).flat(), 3));
        add(trim, g, 0x0b0c0f);
      }
  };
  const up = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
  seam(up.map((s) => [0.9, s]));
  seam(up.map((s) => [-0.3, s]));
  seam(up.slice(suv ? 2 : 3).map((s, i, l) => [-1.0 - (0.14 * i) / l.length, s]));
  seam(span(-1.0, 0.9, 6).map((z) => [z, 0.1]));
  seam(span(1.18, 2.1, 6).map((z) => [z, 0.8]));
  // Floor, seats, wheel and somebody driving.
  const cloth = 0x1c1d21, hide = 0x2b2c31;
  strip(trim, 0x08090a, 0, belt + 0.03, (pillar + 0.75) / 2 - 0.1, 1.5, 0.03, 1.5 - pillar);
  strip(trim, 0x0d0e10, 0, belt + 0.04, 0.86, 1.46, 0.07, 0.4);
  for (const side of [-1, 1]) {
    strip(trim, hide, side * 0.37, belt + 0.1, -0.3, 0.46, 0.34, 0.12, -0.16);
    strip(trim, cloth, side * 0.37, belt + 0.335, -0.35, 0.25, 0.15, 0.09, -0.1);
    if (suv) strip(trim, cloth, side * 0.37, belt + 0.3, -1.2, 0.25, 0.15, 0.09, -0.1);
  }
  strip(trim, hide, 0, belt + 0.07, -1.0, 1.22, 0.2, 0.1, -0.2);
  const person = 0.37;
  add(trim, new T.SphereGeometry(0.105, 12, 9).scale(0.86, 1.16, 1), 0x8f6a52, person, belt + 0.335, -0.13);
  add(trim, new T.SphereGeometry(0.112, 12, 6, 0, 6.3, 0, 1.45).scale(0.88, 1.16, 1), 0x1d1613, person, belt + 0.345, -0.148);
  add(trim, new T.SphereGeometry(0.2, 12, 8).scale(1.12, 0.95, 0.62), 0x39434f, person, belt + 0.06, -0.15);
  add(trim, new T.TorusGeometry(0.17, 0.016, 5, 18).rotateX(-0.4), ink, person, belt + 0.07, 0.4);
  // High stop light on the hatch lip or at the foot of the back glass.
  // The glowing insert is instanced only under braking in vehicles.js.
  if (suv) {
    strip(paint, white, 0, 1.66, -1.826, 1.34, 0.085, 0.30);
    strip(lights, 0x710c18, 0, 1.637, -1.98, 0.43, 0.046, 0.014);
  } else {
    strip(trim, ink, 0, 1.046, -1.535, 0.39, 0.084, 0.12);
    strip(lights, 0x710c18, 0, 1.06, -1.60, 0.35, 0.05, 0.014);
  }
  strip(trim, 0x08080a, 0, 0.25, 0, 1.5, 0.12, 4.2);
  strip(trim, ink, 0, 0.315, 2.262, 1.02, 0.09, 0.05);
  strip(trim, ink, 0, 0.36, -2.29, 1.2, 0.13, 0.07);
  strip(trim, 0x0a0b0d, 0, belt - 0.4, 2.276, 0.78, 0.15, 0.045);
  for (let i = 0; i < 4; i++) strip(trim, 0x34383e, 0, belt - 0.455 + i * 0.037, 2.3, 0.75, 0.008, 0.01);
  strip(trim, metal, 0, belt - 0.318, 2.292, 0.8, 0.018, 0.022);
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
    skin(trim, 0x3a3d42, house, span(pillar + 0.1, 1.0, 5), [0.2, 0.27], 0.006, [side]);
    add(paint, new T.SphereGeometry(0.1, 12, 8).scale(1.05, 0.7, 0.62), white, side * 0.985, belt + 0.12, 0.74);
    add(trim, new T.CircleGeometry(0.08, 12).scale(1.1, 0.72, 1).rotateY(Math.PI), 0x59636e, side * 0.985, belt + 0.12, 0.677);
    strip(trim, ink, side * 0.9, belt + 0.065, 0.75, 0.13, 0.035, 0.07);
    for (const z of [-0.91, 0.12])
      strip(paint, white, side * 0.937, belt - 0.13, z - 0.16, 0.034, 0.028, 0.19);
    for (const z of [-axle, axle]) {
      // A dark well, then a tyre, dished rim and five split spokes. Each turns
      // about `hub` in the shader by the distance the car has travelled.
      add(trim, new T.CylinderGeometry(arch - 0.004, arch - 0.004, 0.72, 22).rotateZ(Math.PI / 2), 0x050506, side * 0.44, radius, z);
      const hub = [z, radius],
        turn = (g, color) => {
          add(trim, g.rotateZ((-side * Math.PI) / 2), color, side * 0.82, radius, z);
          layers[trim].at(-1).push(hub);
        },
        r = radius;
      turn(new T.LatheGeometry([[r * 0.66, 0.095], [r * 0.7, 0.108], [r * 0.86, 0.118], [r * 0.95, 0.108], [r, 0.075], [r, -0.09]]
        .map(([x, y]) => new T.Vector2(x, y)).reverse(), 26), 0x131416);
      turn(new T.CircleGeometry(r * 0.67, 24).rotateX(-Math.PI / 2).translate(0, 0.03, 0), 0x1a1c1f);
      turn(new T.LatheGeometry([[r * 0.59, 0.06], [r * 0.63, 0.1], [r * 0.675, 0.1], [r * 0.68, 0.09]]
        .map(([x, y]) => new T.Vector2(x, y)).reverse(), 26), 0xa9b0b7);
      for (let k = 0; k < 5; k++)
        for (const lean of [-0.13, 0.13])
          turn(new T.BoxGeometry(r * 0.085, 0.03, r * 0.52).rotateY(lean).translate(lean * r * 0.32, 0.075, r * 0.36)
            .rotateY((k * Math.PI * 2) / 5), 0x9aa1a8);
      turn(new T.CylinderGeometry(r * 0.13, r * 0.16, 0.05, 12).translate(0, 0.075, 0), 0x767d84);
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
      hubs = [],
      indices = [];
    for (const [geo, color, hub = [0, 0]] of parts) {
      const start = vertices.length / 3;
      vertices.push(...geo.attributes.position.array);
      normals.push(...geo.attributes.normal.array);
      for (let i = 0; i < geo.attributes.position.count; i++)
        colors.push(color.r, color.g, color.b), hubs.push(...hub);
      for (const i of geo.index.array) indices.push(start + i);
    }
    const result = new T.BufferGeometry();
    for (const [name, values] of Object.entries({
      position: vertices,
      normal: normals,
      color: colors,
    }))
      result.setAttribute(name, new T.Float32BufferAttribute(values, 3));
    if (hubs.some(Boolean)) result.setAttribute("hub", new T.Float32BufferAttribute(hubs, 2));
    result.setIndex(indices);
    return result;
  });
}

export function traffic(scene) {
  const capacity = 128,
    matrix = new T.Matrix4(),
    color = new T.Color();
  const materials = [
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.3 }),
    new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.06, metalness: 0.2,
      transparent: true, depthWrite: false, opacity: 0.42, envMapIntensity: 1.5,
    }),
    new T.MeshLambertMaterial({ vertexColors: true }),
    new T.MeshBasicMaterial({ vertexColors: true }),
  ];
  // Glass mirrors the sky at a glance and clears when faced square on.
  materials[1].onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
      gl_FragColor.a = mix(opacity, 1., pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5));`);
  };
  // Rolling needs no per-frame state: angle is distance along the heading over
  // the tyre radius, both of which are already in the instance matrix.
  materials[2].onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec2 hub;
        vec2 roll(vec2 p) {
          float a = mod(dot(instanceMatrix[3].xyz, instanceMatrix[2].xyz) / hub.y, 6.2831853);
          return vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
        }`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        if (hub.y > 0.) objectNormal.yz = roll(objectNormal.yz);`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        if (hub.y > 0.) transformed.yz = roll(transformed.yz - hub.yx) + hub.yx;`);
  };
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
      mesh.castShadow = i === 0 || i === 2;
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
