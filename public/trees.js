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

// Nearby trees distribute leaves around individual branch ends. Each
// silhouette has its own spread, fork height, and degree of upright growth.
function structure(seed) {
  const rand=random(seed+631), profile=(seed-3)/17;
  const [spread,base,rise,radius]=[
    [.31,.54,.24,.155], // broad, spreading
    [.15,.52,.32,.126], // narrow, upright
    [.245,.63,.19,.147], // vase
    [.36,.59,.17,.154], // wide, high canopy
  ][profile] ?? [.26,.55,.26,.14];
  const limbs=[];
  for(let i=0;i<10;i++){
    const a=2.4*i+rand()*.51, t=i/10;
    const d=spread*(1-.77*t*t)*(.72+.39*rand());
    const y=base+rise*t+.09*(rand()-.5);
    const r=radius*(.78+.46*rand());
    limbs.push({x:d*Math.cos(a), y, z:d*Math.sin(a), r, warmth:.83+rand()*.40});
  }
  limbs.push({x:.04,y:.86,z:0,r:radius,warmth:1.11});
  return limbs;
}

export function crown(seed, cards, size) {
  const tips=cards>=300 ? structure(seed) : null;
  const rand = random(seed), pos = [], normal = [], uv = [], shade = [], index = [];
  const lumps = Array.from({ length: 7 }, () => [rand() * 6.283, rand() * 1.5 - 0.6, 0.55 + rand() * 0.45]);
  const o = new T.Object3D(), v = new T.Vector3();
  for (let i = 0; i < cards; i++) {
    const a = rand() * 6.283, up = Math.min(1, rand() * 1.9 - 0.8), flat = Math.sqrt(Math.max(0, 1 - up * up)),
      dir = new T.Vector3(Math.cos(a) * flat, up, Math.sin(a) * flat);
    const k = 0.4 + 0.6 * Math.cbrt(rand());
    const tip=tips?.[i%tips.length];
    if(tip){
      const r=k*tip.r;
      o.position.set(tip.x+r*dir.x, tip.y+r*dir.y, tip.z+r*dir.z);
    }else{
      // Lower detail trees and shrubs share a single continuous envelope.
      let bulge = 0.76;
      for (const [la, lu, lift] of lumps) {
        const f = Math.sqrt(Math.max(0, 1 - lu * lu)),
          near = Math.max(0, dir.x * Math.cos(la) * f + dir.y * lu + dir.z * Math.sin(la) * f);
        bulge = Math.max(bulge, 0.76 + 0.32 * lift * near ** 7);
      }
      o.position.set(dir.x * 0.385 * k * bulge, CENTRE + dir.y * (dir.y < 0 ? 0.31 : 0.36) * k * bulge, dir.z * 0.385 * k * bulge);
    }
    // Sprays hang roughly flat to the crown surface, tipping down.
    o.rotation.set(rand() * 1.5 - 0.95 - up * 0.7, Math.PI / 2 - a + rand() * 1.2 - 0.6, rand() * 6.283, "YXZ");
    o.scale.setScalar(size * (0.75 + rand() * 0.5));
    o.updateMatrix();
    const out = o.position.clone().setY((o.position.y - CENTRE) * 0.95 + 0.05).normalize(),
      light = (0.42 + 0.58 * k ** 2) * (0.86 + 0.16 * up) * (0.86 + rand() * 0.28),
      warm = (0.94 + rand() * 0.14)*(tip?.warmth ?? 1), base = pos.length / 3;
    if(tip) out.lerp(dir,.43).normalize();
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
export function trunk(seed, detailed=false) {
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
  if(detailed){
    for(const [i,{x,y,z}] of structure(seed).entries()){
      const h=.26+i*.021, bend=lean()*3;
      const mid=[x*.53+bend,h+(y-h)*.42,z*.53-bend,.0057];
      limb([[mx*h/.26,h,mz*h/.26,.009],mid,
        [x*.91,h+(y-h)*.7,z*.87,.0037],[x,y,z,.001]]);
      // A smaller fork opens into the other side of the same leaf mass.
      limb([[mid[0],mid[1],mid[2],.0035],[x*.74-z*.32,y-.055,z*.74+x*.32,.001]]);
    }
  } else for (let i = 0; i < 6; i++) {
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
  const shapes = Array.from({ length: variants }, (_, k) => [crown(k * 17 + 3, cards, size), cards>=300 ? trunk(k*17+3,true) : trunk(k * 31 + 9)]);
  for (const { kind, mine } of lots.values()) {
    const wood = mine.filter((t) => !t[5]),
      leaves = new T.InstancedMesh(shapes[kind][0], material, mine.length),
      stems = wood.length ? new T.InstancedMesh(shapes[kind][1], bark, wood.length) : null;
    let n = 0;
    mine.forEach(([x, y, z, h, tone, bare], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, rand() * 6.283, 0);
      const width=cards>=300 ? .76+rand()*.49 : 1;
      o.scale.set(h * width * (0.92 + rand() * 0.16), h, h * width * (0.92 + rand() * 0.16));
      o.updateMatrix();
      leaves.setMatrixAt(i, o.matrix);
      tint.set(tone).multiplyScalar(1.25 + rand() * 0.35);
      if(cards>=300) tint.offsetHSL((rand()-.55)*.052,0,(rand()-.4)*.065);
      leaves.setColorAt(i,tint);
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
