import * as T from "./three.module.min.js";
// Vans, city buses and every ambient vehicle's brake lamps, in metres with +z
// forward. Cars come from fleet.js. Each kind is a painted body, vertex-coloured
// details (glass, tyres, trim, lamps) and a glow drawn only while braking.
const GLASS = 0x10161c, RUBBER = 0x101011, TRIM = 0x1b1d1f, CHROME = 0xa9adb0,
  HEAD = 0xfff4d8, TAIL = 0x7a0d12;

function merge(parts) {
  const pos = [], normal = [], color = [], c = new T.Color();
  for (const [geometry, tone] of parts) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    pos.push(...g.attributes.position.array);
    normal.push(...g.attributes.normal.array);
    c.set(tone ?? 0xffffff);
    for (let i = 0; i < g.attributes.position.count; i++) color.push(c.r, c.g, c.b);
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  out.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  return out;
}
const box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
// Side profile [z, y] extruded across the car with rounded edges.
function hull(profile, width, bevel = 0.09) {
  const shape = new T.Shape(profile.map(([z, y]) => new T.Vector2(z, y)));
  const g = new T.ExtrudeGeometry(shape, {
    depth: width - bevel * 2, bevelThickness: bevel, bevelSize: bevel * 0.6,
    bevelOffset: -bevel * 0.6, bevelSegments: 3, curveSegments: 8,
  });
  // Shape x becomes forward; the extrusion runs across the vehicle.
  return g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
}
// Greenhouse: a tapered block, optionally only its side or end faces.
function cabin(back, front, y0, back1, front1, y1, w0, w1) {
  const g = new T.BoxGeometry(1, 1, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0, fore = p.getZ(i) > 0;
    p.setXYZ(i, Math.sign(p.getX(i)) * (top ? w1 : w0) / 2, top ? y1 : y0,
      top ? (fore ? front1 : back1) : fore ? front : back);
  }
  g.computeVertexNormals();
  return g;
}
// A straight bar between two points, for pillars.
function bar(a, b, t) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b),
    g = new T.BoxGeometry(t, t, A.distanceTo(B));
  g.lookAt(B.clone().sub(A));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
function wheels(axles, track, r, wide = 0.23) {
  const out = [];
  for (const z of axles)
    for (const s of [-1, 1]) {
      const at = (g, x) => g.rotateZ(Math.PI / 2).translate(s * x, r, z);
      out.push([at(new T.CylinderGeometry(r, r, wide, 22), track / 2), RUBBER]);
      out.push([at(new T.CylinderGeometry(r * 0.62, r * 0.62, wide + 0.02, 14), track / 2), CHROME]);
      out.push([at(new T.CylinderGeometry(r * 0.2, r * 0.2, wide + 0.035, 8), track / 2), TRIM]);
      // Dark wheel well behind the tyre.
      out.push([at(new T.CylinderGeometry(r * 1.16, r * 1.16, 0.05, 22), track / 2 + wide / 2 - 0.06), 0x060607]);
    }
  return out;
}
function car({ profile, width, glass, axles, r, nose, belt, lamp }) {
  const [b0, f0, y0, b1, f1, y1, w0, w1] = glass, paint = [], detail = [], brake = [];
  paint.push([hull(profile, width)]);
  paint.push([cabin(b1 - 0.05, f1 + 0.05, y1 - 0.03, b1 + 0.08, f1 - 0.1, y1 + 0.05, w1 + 0.05, w1 - 0.12)]);
  detail.push([cabin(b0, f0, y0, b1, f1, y1, w0, w1), GLASS]);
  for (const s of [-1, 1]) {
    const L = (z) => [(s * w0) / 2, y0, z], U = (z) => [(s * w1) / 2, y1, z];
    paint.push([bar(L(f0), U(f1), 0.075)], [bar(L(b0), U(b1), 0.1)]);
    detail.push([bar(L((b0 + f0) / 2 - 0.05), U((b1 + f1) / 2 - 0.05), 0.07), TRIM]);
    paint.push([bar(U(b1), U(f1), 0.07)]);
    paint.push([box(0.2, 0.13, 0.12, s * (width / 2 + 0.09), y0 + 0.07, f0 - 0.42)]);
    // Door shut lines, handles and sills.
    for (const z of [f0 - 0.5, (b0 + f0) / 2 - 0.08, b0 + 0.55])
      detail.push([box(0.012, belt - 0.42, 0.014, (s * width) / 2, (belt + 0.36) / 2, z), TRIM]);
    for (const z of [(b0 + f0) / 2 + 0.12, b0 + 0.75])
      detail.push([box(0.03, 0.03, 0.17, (s * width) / 2, belt - 0.12, z), CHROME]);
    detail.push([box(0.03, 0.1, axles[1] - axles[0] - r * 2.4, (s * width) / 2 - 0.01, 0.27, (axles[0] + axles[1]) / 2), TRIM]);
    detail.push([box(0.44, 0.13, 0.09, s * (width / 2 - 0.3), lamp, nose - 0.03), HEAD]);
  }
  detail.push(
    [box(width * 0.42, 0.16, 0.06, 0, lamp - 0.06, nose), TRIM],
    [box(width * 0.8, 0.11, 0.08, 0, 0.32, nose - 0.02), TRIM],
    [box(0.32, 0.16, 0.02, 0, 0.42, nose + 0.035), 0xe8c23a],
    ...wheels(axles, width - 0.2, r),
  );
  return { paint, detail, brake };
}
function van() {
  // Position the windshield 20 mm ahead of the sloping front panel.
  const screen = (y) => 2.02 - (y - 1.3) * 0.67 / 1.02 + 0.02;
  const c = car({
    profile: [[-2.9, 0.42], [-2.92, 2.3], [-2.8, 2.45], [1.0, 2.45], [1.35, 2.32], [2.02, 1.3], [2.72, 1.1], [2.9, 0.85], [2.92, 0.45], [2.8, 0.3], [-2.8, 0.3]],
    width: 2.02, glass: [0.55, screen(1.36), 1.36, 0.6, screen(2.16), 2.16, 2.03, 2.03],
    axles: [-1.75, 1.95], r: 0.37, nose: 2.91, belt: 1.3, lamp: 0.86,
  });
  c.detail.push([box(1.94, 0.055, 0.06, 0, 1.36, screen(1.36)), RUBBER]);
  for (const x of [-0.45, 0.45]) {
    c.detail.push([bar([x - 0.34, 1.40, screen(1.40) + 0.02],
      [x + 0.34, 1.45, screen(1.45) + 0.02], 0.023), RUBBER]);
  }
  // Cargo doors, recessed glazing and vertical rear light stacks.
  for (const sign of [-1, 1]) {
    const x = sign * 0.88;
    c.detail.push(
      [box(0.74, 0.71, 0.025, sign * 0.405, 1.74, -2.93), TRIM],
      [box(0.67, 0.64, 0.018, sign * 0.405, 1.74, -2.95), GLASS],
      [box(0.16, 0.68, 0.05, x, 1.23, -2.928), TRIM],
      [box(0.13, 0.33, 0.025, x, 1.31, -2.958), TAIL],
      [box(0.13, 0.09, 0.025, x, 1.075, -2.958), CHROME],
      [box(0.13, 0.06, 0.025, x, 0.98, -2.958), TAIL],
      [box(0.18, 0.06, 0.025, sign * 0.77, 0.39, -2.98), TAIL],
    );
    c.brake.push([box(0.11, 0.29, 0.015, x, 1.31, -2.982)]);
  }
  c.detail.push(
    [box(0.018, 1.8, 0.025, 0, 1.32, -2.93), TRIM],
    [box(0.22, 0.065, 0.05, 0.16, 1.19, -2.94), TRIM],
    [box(0.36, 0.20, 0.03, -0.37, 0.88, -2.93), TRIM],
    [box(0.31, 0.155, 0.02, -0.37, 0.88, -2.95), 0xe8c23a],
    [box(1.95, 0.18, 0.16, 0, 0.39, -2.89), RUBBER],
    [box(0.42, 0.075, 0.04, 0, 2.25, -2.94), TAIL],
  );
  c.brake.push([box(0.38, 0.055, 0.018, 0, 2.25, -2.971)]);
  return c;
}
function bus() {
  const paint = [[hull([[-6.05, 0.4], [-6.1, 2.95], [-5.9, 3.12], [5.85, 3.12], [6.05, 2.95], [6.12, 1.2], [6.08, 0.35]], 2.55, 0.14)]],
    detail = [...wheels([-3.4, 3.35], 2.32, 0.48, 0.3)], brake = [];
  detail.push([box(2.3, 1.45, 0.05, 0, 1.95, 6.09), GLASS], [box(1.7, 0.27, 0.05, 0, 2.86, 6.06), TRIM], [box(1.25, 0.14, 0.06, 0, 2.86, 6.07), 0xffa52c]);
  detail.push([box(1.9, 0.7, 0.04, 0, 2.3, -6.1), GLASS], [box(1.6, 0.9, 0.04, 0, 1.05, -6.1), TRIM]);
  detail.push([box(1.7, 0.24, 3.4, 0, 3.2, -2.6), 0xc9ccce], [box(1.5, 0.2, 1.6, 0, 3.19, 2.4), 0xc9ccce]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++)
      detail.push([box(0.03, 0.98, 1.2, s * 1.275, 2.12, -5 + i * 1.3), GLASS]);
    detail.push([box(0.02, 0.32, 11.7, s * 1.28, 1.12, 0), 0x12499a], [box(0.02, 0.05, 11.7, s * 1.281, 1.33, 0), 0xe0b52e]);
    detail.push([box(0.35, 0.2, 0.06, s * 0.98, 0.78, 6.12), HEAD], [box(0.2, 0.45, 0.06, s * 1.1, 1.25, -6.1), TAIL]);
    detail.push([bar([s * 1.2, 2.7, 6], [s * 1.5, 2.35, 6.35], 0.04), TRIM], [box(0.1, 0.42, 0.2, s * 1.5, 2.15, 6.35), TRIM]);
    brake.push([box(0.18, 0.4, 0.03, s * 1.1, 1.25, -6.14)]);
  }
  for (const z of [4.95, -0.9]) // kerbside doors
    detail.push([box(0.035, 2.25, 1.15, -1.28, 1.6, z), GLASS], [box(0.045, 2.25, 0.04, -1.28, 1.6, z), CHROME]);
  return { paint, detail, brake };
}
const KINDS = { van: [van(), 48], bus: [bus(), 16] };
// Lamp clusters of the cars in fleet.js.
const LAMPS = {
  car: [0.72, box(0.33, 0.039, 0.01, 0, 1.06, -1.614)],
  suv: [0.9, box(0.41, 0.036, 0.01, 0, 1.637, -1.994)],
};
const WHITE = 0xe9ebec, VAN = [0xe6e6e2, 0xe6e6e2, 0x2e3a4d, 0xb9bcbd];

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
  bus: new T.Vector3(1.64, 1, 6.37),
};

export function heavy(scene) {
  const patches = contactShadows(scene), patch = new T.Matrix4();
  const o = new T.Object3D(), c = new T.Color(), pools = {},
    glow = new T.MeshBasicMaterial({ color: new T.Color(3.2, 0.12, 0.1) });
  const mesh = (list, material, max) => {
    const m = new T.InstancedMesh(merge(list), material, max);
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = material !== glow;
    m.count = 0;
    scene.add(m);
    return m;
  };
  for (const [kind, [parts, max]] of Object.entries(KINDS))
    pools[kind] = [
      mesh(parts.brake, glow, max),
      mesh(parts.paint, new T.MeshStandardMaterial({ roughness: 0.34, metalness: 0.2 }), max),
      mesh(parts.detail, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1 }), max),
    ];
  for (const [kind, [y, center]] of Object.entries(LAMPS)) {
    const lamps = [-1, 1].map((s) => [box(0.42, 0.12, 0.03, s * 0.62, y, -2.33)]);
    lamps.push([center]);
    pools[kind] = [mesh(lamps, glow, 160)];
  }
  return {
    begin() {
      patches.count = 0;
      for (const p of Object.values(pools)) for (const m of p) m.count = 0;
    },
    add(kind, x, y, z, angle, tint = 0, braking = false) {
      const [brake, paint, detail] = pools[kind];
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
      paint.setColorAt(paint.count, c.set(kind === "bus" ? WHITE : VAN[tint % 4]));
      paint.setMatrixAt(paint.count++, o.matrix);
      detail.setMatrixAt(detail.count++, o.matrix);
    },
    finish() {
      if (patches.count) patches.instanceMatrix.needsUpdate = true;
      for (const p of Object.values(pools))
        for (const m of p) {
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
    },
  };
}
