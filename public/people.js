import * as T from "./three.module.min.js";
import { pose as gait } from "./walkers.js";
// Pedestrians, in metres, +z forward, 1.76 m tall before scaling. Each figure
// is one lofted mesh; the vertex shader bends hips, knees, shoulders and
// elbows from a walk phase, so a crowd costs a few draw calls and no skeletons.
const SKIN = 0, TOP = 1, BOTTOM = 2, HAIR = 3, DARK = 4, BAG = 5;
const BODY = 0, LEG_L = 1, LEG_R = 2, ARM_L = 3, ARM_R = 4;

function builder(sides) {
  const pos = [], tag = [], index = [];
  return {
    // Elliptical rings [y, half-width, half-depth, x, z] joined bottom to top.
    loft(part, limb, rings) {
      const start = pos.length / 3;
      for (const [y, a, b, x = 0, z = 0] of rings)
        for (let i = 0; i < sides; i++) {
          const t = (i / sides) * Math.PI * 2;
          pos.push(x + Math.cos(t) * a, y, z + Math.sin(t) * b);
          tag.push(part, limb);
        }
      for (let r = 0; r < rings.length - 1; r++)
        for (let i = 0; i < sides; i++) {
          const a = start + r * sides + i,
            b = start + r * sides + ((i + 1) % sides);
          index.push(a, a + sides, b, b, a + sides, b + sides);
        }
      // Close both ends.
      for (const [r, flip] of [[0, 0], [rings.length - 1, 1]]) {
        const c = pos.length / 3, [y, , , x = 0, z = 0] = rings[r];
        pos.push(x, y, z);
        tag.push(part, limb);
        for (let i = 0; i < sides; i++) {
          const a = start + r * sides + i,
            b = start + r * sides + ((i + 1) % sides);
          index.push(...(flip ? [a, c, b] : [a, b, c]));
        }
      }
    },
    orb(part, limb, x, y, z, a, h, b, from = -1, to = 1) {
      const n = Math.max(4, Math.round(sides * 0.7)), rings = [];
      for (let i = 0; i <= n; i++) {
        const t = from + ((to - from) * i) / n, r = Math.sqrt(Math.max(0.0004, 1 - t * t));
        rings.push([y + t * h, a * r, b * r, x, z]);
      }
      this.loft(part, limb, rings);
    },
    done() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("tag", new T.Float32BufferAttribute(tag, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    },
  };
}

function figure(kind, sides) {
  const b = builder(sides),
    woman = kind === "coat",
    w = woman ? 0.92 : 1;
  for (const [s, leg, arm] of [[1, LEG_L, ARM_L], [-1, LEG_R, ARM_R]]) {
    const slim = woman ? 0.86 : 1;
    b.loft(BOTTOM, leg, [
      [0.07, 0.054 * slim, 0.064 * slim, s * 0.088, -0.012],
      [0.28, 0.058 * slim, 0.07 * slim, s * 0.09, -0.018],
      [0.47, 0.062 * slim, 0.068 * slim, s * 0.092, 0.006],
      [0.52, 0.065 * slim, 0.07 * slim, s * 0.092, 0.008],
      [0.72, 0.082 * slim, 0.09 * slim, s * 0.092, 0.002],
      [0.84, 0.084 * slim, 0.096 * slim, s * 0.086, 0],
      [0.94, 0.07, 0.08, s * 0.074, -0.006],
    ]);
    // Shoe: a sole-first loft, longer toward the toe.
    b.loft(DARK, leg, [
      [0.004, 0.043, 0.128, s * 0.09, 0.042],
      [0.035, 0.047, 0.134, s * 0.09, 0.042],
      [0.066, 0.044, 0.098, s * 0.09, 0.016],
      [0.115, 0.045, 0.056, s * 0.09, -0.012],
    ]);
    const x = s * 0.2 * w;
    b.loft(TOP, arm, [
      [0.86, 0.037, 0.042, x + s * 0.032, 0.012],
      [1.0, 0.044, 0.048, x + s * 0.028, 0.002],
      [1.13, 0.047, 0.052, x + s * 0.022, -0.006],
      [1.28, 0.052, 0.06, x + s * 0.01, 0],
      [1.36, 0.052, 0.06, x - s * 0.002, 0],
      [1.41, 0.044, 0.052, x - s * 0.02, -0.002],
      [1.438, 0.022, 0.03, x - s * 0.045, -0.004],
    ]);
    b.orb(SKIN, arm, x + s * 0.034, 0.805, 0.018, 0.026, 0.068, 0.04);
    b.orb(SKIN, arm, x + s * 0.016, 0.82, 0.05, 0.013, 0.04, 0.016);
  }
  // Torso. Coats fall to mid-thigh; jackets stop at the hip.
  const hem = woman ? 0.62 : kind === "hood" ? 0.86 : 0.8;
  b.loft(BOTTOM, BODY, [
    [0.8, 0.12 * w, 0.1], [0.9, 0.15 * w, 0.106], [1.0, 0.145 * w, 0.1],
  ]);
  b.loft(TOP, BODY, [
    [hem, woman ? 0.212 : 0.194, woman ? 0.165 : 0.146, 0, -0.002],
    [0.93, 0.19 * w, 0.138, 0, -0.002],
    [1.06, (woman ? 0.158 : 0.168), 0.118],
    [1.2, 0.18 * w, 0.126, 0, 0.004],
    [1.34, 0.192 * w, 0.126, 0, 0.002],
    [1.415, 0.172 * w, 0.106, 0, -0.006],
    [1.46, 0.122 * w, 0.082, 0, -0.012],
    [1.5, 0.074, 0.068, 0, -0.012],
  ]);
  if (kind === "hood") b.orb(TOP, BODY, 0, 1.47, -0.085, 0.115, 0.075, 0.075);
  else b.loft(kind === "jacket" ? BAG : TOP, BODY, [
    [1.45, 0.092, 0.084, 0, -0.008], [1.49, 0.082, 0.078, 0, -0.006], [1.53, 0.07, 0.07, 0, -0.008],
  ]);
  b.loft(SKIN, BODY, [[1.46, 0.05, 0.054, 0, -0.008], [1.58, 0.046, 0.052, 0, 0]]);
  // Head: skull, jaw, nose, ears and eyes.
  b.loft(SKIN, BODY, [
    [1.528, 0.022, 0.026, 0, 0.05], [1.545, 0.044, 0.054, 0, 0.032],
    [1.58, 0.061, 0.078, 0, 0.018], [1.625, 0.07, 0.092, 0, 0.01],
    [1.67, 0.074, 0.098, 0, 0.004], [1.715, 0.068, 0.09, 0, 0],
    [1.75, 0.045, 0.06, 0, -0.002], [1.762, 0.012, 0.016, 0, -0.002],
  ]);
  b.loft(SKIN, BODY, [[1.603, 0.016, 0.018, 0, 0.1], [1.618, 0.013, 0.02, 0, 0.102], [1.655, 0.008, 0.012, 0, 0.096]]);
  if (sides > 6)
    for (const s of [-1, 1]) {
      b.orb(SKIN, BODY, s * 0.074, 1.635, 0, 0.009, 0.03, 0.019);
      b.orb(DARK, BODY, s * 0.029, 1.655, 0.092, 0.011, 0.0065, 0.008);
    }
  // Hair: a cap set back off the face, longer for some.
  b.loft(HAIR, BODY, [
    [1.6, 0.066, 0.05, 0, -0.05], [1.65, 0.081, 0.074, 0, -0.032],
    [1.7, 0.083, 0.094, 0, -0.014], [1.745, 0.066, 0.082, 0, -0.006],
    [1.775, 0.036, 0.046, 0, -0.008], [1.783, 0.008, 0.01, 0, -0.008],
  ]);
  if (woman)
    b.loft(HAIR, BODY, [
      [1.4, 0.06, 0.02, 0, -0.095], [1.48, 0.088, 0.036, 0, -0.082],
      [1.6, 0.086, 0.05, 0, -0.055], [1.7, 0.08, 0.06, 0, -0.04],
    ]);
  if (kind === "hood") // backpack
    b.loft(BAG, BODY, [
      [1.0, 0.12, 0.05, 0, -0.17], [1.03, 0.14, 0.075, 0, -0.18],
      [1.3, 0.138, 0.07, 0, -0.175], [1.4, 0.1, 0.045, 0, -0.155],
    ]);
  if (woman) // shoulder bag at the hip
    b.loft(BAG, BODY, [
      [0.86, 0.04, 0.13, 0.235, -0.03], [0.88, 0.05, 0.14, 0.235, -0.03],
      [1.06, 0.034, 0.12, 0.215, -0.03],
    ]);
  return b.done();
}

// The gait comes from walkers.js, so planted feet and live gait updates carry
// over. Its 44 cm links are scaled to this figure's 42 cm ones.
// legs = thigh and shin angles, left then right; arms = left, right, hip drop.
export const LINK = 0.42 / 0.44, HIP = 0.94;
const angles = (p) => [
  Math.atan2(p.knee, p.hip - p.height),
  Math.atan2(p.foot - p.knee, p.height - p.ankle),
];
// Where the shader's two links put the ankle, in the figure's own metres.
export function ankle(step, distance, side, p) {
  step(distance, side, p);
  const [thigh, shin] = angles(p);
  return {
    y: p.hip * LINK - 0.42 * (Math.cos(thigh) + Math.cos(shin)),
    z: 0.42 * (Math.sin(thigh) + Math.sin(shin)),
  };
}
const POSE = `
attribute vec2 tag;
attribute vec4 legs;
attribute vec3 arms;
void swing(inout vec3 p, inout vec3 n, vec2 pivot, float a) {
  float c = cos(a), s = sin(a);
  vec2 q = p.yz - pivot;
  p.yz = pivot + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
}
void pose(inout vec3 p, inout vec3 n) {
  float limb = tag.y, y = p.y;
  bool left = limb == 1.0 || limb == 3.0;
  if (limb > 2.5) {
    float a = left ? arms.x : arms.y;
    swing(p, n, vec2(1.13, 0.0), -(0.2 + max(0.0, a) * 0.8) * (1.0 - smoothstep(1.07, 1.19, y)));
    swing(p, n, vec2(1.42, 0.0), -a * (1.0 - smoothstep(1.36, 1.47, y)));
  } else if (limb > 0.5) {
    vec2 a = left ? legs.xy : legs.zw;
    swing(p, n, vec2(0.1, 0.0), a.y * (1.0 - smoothstep(0.1, 0.16, y)));
    swing(p, n, vec2(0.52, 0.0), (a.x - a.y) * (1.0 - smoothstep(0.455, 0.585, y)));
    swing(p, n, vec2(0.94, 0.0), -a.x * (1.0 - smoothstep(0.86, 1.0, y)));
  } else if (y < 0.96 && tag.x < 1.5) {
    // Coat hems are pushed out in front and behind by the leg beneath.
    float thigh = mix(legs.z, legs.x, smoothstep(-0.07, 0.07, p.x)), reach = sin(thigh);
    // Sitting folds the hem up into the lap.
    p.y += (0.96 - y) * (1.0 - cos(thigh));
    p.z += 1.15 * (0.96 - y) * (p.z > 0.0 ? max(0.0, reach) : min(0.0, reach));
  }
  p.y += arms.z;
}`;

const SKINS = [0xe8b998, 0xd9a07a, 0xc68863, 0x9c6644, 0x74472f, 0x4f3023, 0xf0c9ad],
  TOPS = [0x17181b, 0x23262c, 0x1d2638, 0x5a5d61, 0xa98458, 0x3e4433, 0x6d2a2c, 0xc9c1b2, 0x2c4a63, 0x111214, 0x7b6a56, 0x8f959b],
  BOTTOMS = [0x1b2536, 0x141519, 0x2f3b50, 0x4b4a48, 0x6f6350, 0x101113, 0x35455e],
  HAIRS = [0x14100e, 0x2a1b13, 0x4a2f1d, 0x7a5531, 0x8d8a86, 0x0c0a0a, 0xa87c46],
  BAGS = [0x1a1a1c, 0x6b4427, 0x27374a, 0x8c2f2a, 0xc6b391];
const KINDS = ["jacket", "coat", "hood"], NEAR = 26;

const hash = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const outfit = (i) => KINDS[Math.floor(hash(i, 1) * 3)];
// Poses for people who are not walking, in the gait's own units. `t` keeps
// hands and shoulders moving a little so nobody looks frozen.
export function sitting(t, i) {
  const thigh = 1.44, reading = hash(i, 11) > 0.5;
  return (_, side, out) => {
    const shin = side * (hash(i, 12) - 0.5) * 0.5 - 0.06;
    out.hip = 0.105 + 0.44 * (Math.cos(thigh) + Math.cos(0.12));
    out.knee = 0.44 * Math.sin(thigh);
    out.height = out.hip - 0.44 * Math.cos(thigh);
    out.foot = out.knee + 0.44 * Math.sin(shin);
    out.ankle = out.height - 0.44 * Math.cos(shin);
    // Hands on the table, or in the lap.
    out.arm = (reading ? 0.74 : 0.42) + 0.05 * Math.sin(t * 0.9 + i * 2 + side);
    return out;
  };
}
export function standing(t, i, talking) {
  // Friends take turns: one talks with their hands while the rest listen.
  const turn = talking ? Math.max(0, Math.sin(t * 0.45 + i * 2.1)) : 0;
  return (_, side, out) => {
    const step = side * 0.035;
    out.ankle = 0.105;
    out.hip = 0.982;
    out.foot = step;
    out.knee = step / 2 + 0.012;
    out.height = 0.5435;
    out.arm = 0.06 + 0.02 * Math.sin(t * 0.8 + i) +
      turn * (side > 0 ? 0.42 + 0.16 * Math.sin(t * 3.1 + i) : 0.18);
    return out;
  };
}

export function crowd(scene, capacity = 120) {
  const material = new T.MeshStandardMaterial({ roughness: 0.86, envMapIntensity: 0.8 }),
    depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
${POSE}
attribute vec3 cSkin, cTop, cBottom, cHair, cBag;
varying vec3 tone;`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
vec3 posed = position;
pose(posed, objectNormal);
tone = tag.x < 0.5 ? cSkin : tag.x < 1.5 ? cTop : tag.x < 2.5 ? cBottom : tag.x < 3.5 ? cHair : tag.x < 4.5 ? vec3(0.012) : cBag;`)
      .replace("#include <begin_vertex>", "vec3 transformed = posed;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 tone;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= tone;");
  };
  depth.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${POSE}`)
      .replace("#include <begin_vertex>", "vec3 transformed = position, facing = vec3(0.0, 1.0, 0.0);\npose(transformed, facing);");
  };
  const p = {},
    dummy = new T.Object3D(), color = new T.Color();
  const meshes = KINDS.flatMap((kind) => [12, 6].map((sides) => {
    const g = figure(kind, sides),
      m = new T.InstancedMesh(g, material, capacity);
    for (const [name, size] of [["legs", 4], ["arms", 3], ["cSkin", 3], ["cTop", 3], ["cBottom", 3], ["cHair", 3], ["cBag", 3]])
      g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(T.DynamicDrawUsage));
    m.customDepthMaterial = depth;
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    m.count = 0;
    scene.add(m);
    return m;
  }));
  return {
    begin() {
      for (const m of meshes) m.count = 0;
    },
    // i picks the person; metres walked drives the stride.
    add(x, y, z, heading, i, metres, distance, step = gait) {
      const m = meshes[Math.floor(hash(i, 1) * 3) * 2 + (distance > NEAR ? 1 : 0)],
        n = m.count,
        a = m.geometry.attributes;
      if (n >= capacity) return;
      const size = 0.93 + hash(i, 2) * 0.13,
        build = size * (0.94 + hash(i, 3) * 0.16);
      dummy.position.set(x, y, z);
      dummy.rotation.y = heading;
      // The gait uses size for its stride. Keep both leg axes at that
      // scale or a wider build slides the planted shoe along the sidewalk.
      dummy.scale.set(build, size, size);
      dummy.updateMatrix();
      m.setMatrixAt(n, dummy.matrix);
      const limbs = [];
      for (const side of [1, -1]) {
        step(metres / (LINK * size), side, p);
        limbs.push(...angles(p), p.arm);
      }
      const [thighL, shinL, armL, thighR, shinR, armR] = limbs;
      a.legs.setXYZW(n, thighL, shinL, thighR, shinR);
      a.arms.setXYZ(n, armL, armR, p.hip * LINK - HIP);
      [["cSkin", SKINS, 4], ["cTop", TOPS, 5], ["cBottom", BOTTOMS, 6], ["cHair", HAIRS, 7], ["cBag", BAGS, 8]].forEach(([name, list, k]) => {
        color.set(list[Math.floor(hash(i, k) * list.length)]);
        a[name].setXYZ(n, color.r, color.g, color.b);
      });
      m.count++;
    },
    finish() {
      for (const m of meshes) {
        if (!m.count) continue;
        m.instanceMatrix.needsUpdate = true;
        for (const name of ["legs", "arms", "cSkin", "cTop", "cBottom", "cHair", "cBag"])
          m.geometry.attributes[name].needsUpdate = true;
      }
    },
  };
}
