import * as T from "./three.module.min.js";
// Street and park trees. Crowns are leaf sprays whose normals point out of the
// crown, so light wraps them as one soft volume rather than a pile of cards.
// Shapes are one unit tall; instances scale them to size.
const CENTRE = 0.64;
const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function crown(seed, cards, size) {
  const rand = random(seed), pos = [], normal = [], uv = [], shade = [], index = [];
  const lumps = Array.from({ length: 7 }, () => [rand() * 6.283, rand() * 1.5 - 0.6, 0.55 + rand() * 0.45]);
  const o = new T.Object3D(), v = new T.Vector3();
  for (let i = 0; i < cards; i++) {
    const a = rand() * 6.283, up = Math.min(1, rand() * 1.9 - 0.8), flat = Math.sqrt(Math.max(0, 1 - up * up)),
      dir = new T.Vector3(Math.cos(a) * flat, up, Math.sin(a) * flat);
    // Boughs push the outline out in places.
    let bulge = 0.76;
    for (const [la, lu, lift] of lumps) {
      const f = Math.sqrt(Math.max(0, 1 - lu * lu)),
        near = Math.max(0, dir.x * Math.cos(la) * f + dir.y * lu + dir.z * Math.sin(la) * f);
      bulge = Math.max(bulge, 0.76 + 0.32 * lift * near ** 7);
    }
    const k = 0.4 + 0.6 * Math.cbrt(rand());
    o.position.set(dir.x * 0.385 * k * bulge, CENTRE + dir.y * (dir.y < 0 ? 0.31 : 0.36) * k * bulge, dir.z * 0.385 * k * bulge);
    // Sprays hang roughly flat to the crown surface, tipping down.
    o.rotation.set(rand() * 1.5 - 0.95 - up * 0.7, Math.PI / 2 - a + rand() * 1.2 - 0.6, rand() * 6.283, "YXZ");
    o.scale.setScalar(size * (0.75 + rand() * 0.5));
    o.updateMatrix();
    const out = o.position.clone().setY((o.position.y - CENTRE) * 0.95 + 0.05).normalize(),
      light = (0.42 + 0.58 * k ** 2) * (0.86 + 0.16 * up) * (0.86 + rand() * 0.28),
      warm = 0.94 + rand() * 0.14, base = pos.length / 3;
    for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      v.set(x, y, 0).applyMatrix4(o.matrix);
      pos.push(v.x, v.y, v.z);
      normal.push(out.x, out.y, out.z);
      uv.push(x + 0.5, y + 0.5);
      shade.push(light * warm, light, light * (1.9 - warm));
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(shade, 3));
  g.setIndex(index);
  return g;
}

// Tapered trunk with a flared foot and limbs reaching into the crown.
export function trunk(seed) {
  const rand = random(seed), pos = [], normal = [], index = [], SIDES = 7;
  function limb(points) {
    const start = pos.length / 3;
    points.forEach(([x, y, z, r]) => {
      for (let s = 0; s < SIDES; s++) {
        const a = (s / SIDES) * 6.283;
        pos.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
        normal.push(Math.cos(a), 0.1, Math.sin(a));
      }
    });
    for (let i = 0; i + 1 < points.length; i++)
      for (let s = 0; s < SIDES; s++) {
        const a = start + i * SIDES + s, b = start + i * SIDES + ((s + 1) % SIDES);
        index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
  }
  const lean = () => (rand() - 0.5) * 0.02, mx = lean(), mz = lean();
  limb([[0, -0.01, 0, 0.026], [0, 0.03, 0, 0.0175], [mx, 0.24, mz, 0.0145], [mx * 1.5, 0.42, mz * 1.5, 0.011], [mx * 2, 0.72, mz * 2, 0.003]]);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + rand(), y = 0.3 + rand() * 0.12, far = 0.15 + rand() * 0.07;
    limb([[mx, y, mz, 0.008], [Math.cos(a) * far * 0.5, y + 0.12, Math.sin(a) * far * 0.5, 0.0055], [Math.cos(a) * far, y + 0.3, Math.sin(a) * far, 0.0016]]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

// One twig of pointed leaves on a clear ground.
function sprig() {
  const S = 256, c = document.createElement("canvas"), g = c.getContext("2d"), rand = random(41);
  c.width = c.height = S;
  const leaf = (x, y, a, l) => {
    const v = 150 + rand() * 90;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = `rgb(${v * 0.97},${v},${v * 0.8})`;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(l * 0.42, -l * 0.42, l, 0);
    g.quadraticCurveTo(l * 0.42, l * 0.42, 0, 0);
    g.fill();
    g.strokeStyle = "rgba(255,255,225,.35)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(l * 0.9, 0);
    g.stroke();
    g.restore();
  };
  for (let t = 0; t < 7; t++) {
    const a = (t / 7) * 6.283 + rand() * 0.5, reach = 74 + rand() * 24;
    g.strokeStyle = "#6d6248";
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(128 + Math.cos(a) * reach, 128 + Math.sin(a) * reach);
    g.stroke();
    for (let d = 14; d < reach; d += 13)
      for (const s of [-1, 1])
        leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + s * (0.75 + rand() * 0.5), 25 + rand() * 13);
    leaf(128 + Math.cos(a) * reach, 128 + Math.sin(a) * reach, a, 28);
  }
  // Clear pixels keep a leaf colour so edges do not darken with distance.
  const image = g.getImageData(0, 0, S, S), d = image.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 176; d[i + 1] = 184; d[i + 2] = 148; }
  const map = new T.DataTexture(new Uint8Array(d.buffer), S, S);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

let shared;
export function leafMaterial() {
  if (shared) return shared;
  const time = { value: 0 };
  shared = new T.MeshLambertMaterial({
    map: sprig(), alphaTest: 0.36, alphaToCoverage: true, side: T.DoubleSide, vertexColors: true,
  });
  shared.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float time;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { // A light breeze: boughs swing slowly, sprays flutter.
          float at=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23;
          transformed.xz+=vec2(sin(time*1.1+at),cos(time*.9+at*1.3))*.0045*position.y
            +vec2(sin(time*3.1+position.x*61.+at),cos(time*2.7+position.z*57.))*.0016;
        }
        #endif`);
    // Both faces of a card use the crown's normal; light also passes through.
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <normal_fragment_begin>", "float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;")
      .replace("#include <opaque_fragment>", `#if NUM_DIR_LIGHTS > 0
        { float through=pow(max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction)),4.);
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*through*.16*vec3(1.,1.05,.55); }
        #endif
        #include <opaque_fragment>`);
  };
  shared.tick = () => (time.value = (performance.now() / 1000) % 10000);
  return shared;
}

// Instanced trees: list of [x, y, z, height, tone, bare] where `bare` skips the
// trunk. `cell` splits them into map squares so unseen ones cost nothing.
export function grove(list, { cards = 90, size = 0.2, variants = 3, cell = 0 } = {}) {
  const group = new T.Group(), o = new T.Object3D(), tint = new T.Color(), rand = random(list.length + 5),
    material = leafMaterial(), bark = new T.MeshLambertMaterial({ color: 0x5a4d41 }),
    lots = new Map();
  list.forEach((t, i) => {
    const kind = cell ? Math.abs(Math.floor(t[0] / cell) * 3 + Math.floor(t[2] / cell)) % variants : i % variants,
      key = cell ? `${Math.floor(t[0] / cell)},${Math.floor(t[2] / cell)}` : kind;
    if (!lots.has(key)) lots.set(key, { kind, mine: [] });
    lots.get(key).mine.push(t);
  });
  const shapes = Array.from({ length: variants }, (_, k) => [crown(k * 17 + 3, cards, size), trunk(k * 31 + 9)]);
  for (const { kind, mine } of lots.values()) {
    const wood = mine.filter((t) => !t[5]),
      leaves = new T.InstancedMesh(shapes[kind][0], material, mine.length),
      stems = wood.length ? new T.InstancedMesh(shapes[kind][1], bark, wood.length) : null;
    let n = 0;
    mine.forEach(([x, y, z, h, tone, bare], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, rand() * 6.283, 0);
      o.scale.set(h * (0.92 + rand() * 0.16), h, h * (0.92 + rand() * 0.16));
      o.updateMatrix();
      leaves.setMatrixAt(i, o.matrix);
      leaves.setColorAt(i, tint.set(tone).multiplyScalar(1.25 + rand() * 0.35));
      if (!bare) stems.setMatrixAt(n++, o.matrix);
    });
    for (const m of [leaves, stems]) {
      if (!m) continue;
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      group.add(m);
    }
    leaves.onBeforeRender = material.tick;
  }
  return group;
}
