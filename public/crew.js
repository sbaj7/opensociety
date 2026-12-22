import * as T from "./three.module.min.js";
// People in traffic, and wheels that turn. Shared by fleet.js and vehicles.js.
//
// Every vertex carries `hub` = [axle z, tyre radius, role, light]. A role is
// seat * 8 + part, so one baked model can seat a different person in every
// instance. `ride` = [roll in radians, who, sign] is set per vehicle.
export const SKIN = 1, SHORT = 2, LONG = 3, CAP = 4, COAT = 5, SIGN_A = 6, SIGN_B = 7;
const SKINS = [0xe8bd9c, 0xd9a27c, 0xb9805a, 0x8f5f3f, 0x6a432b, 0x48301f],
  HAIRS = [0x14100e, 0x14100e, 0x2a1b13, 0x4a2f1c, 0x8a6236, 0x9b9a97],
  COATS = [0x1c2026, 0x39434f, 0x5a2326, 0x2f4a38, 0x9a8f7c, 0xb9bcc0, 0x24365c, 0x7a5a34];

// PCG on 32-bit integers gives the same people in JavaScript and on every GPU.
function hash(n) {
  n = (Math.imul(n, 747796405) + 2891336453) >>> 0;
  n = Math.imul((n >>> ((n >>> 28) + 4)) ^ n, 277803737) >>> 0;
  return ((n >>> 22) ^ n) >>> 0;
}
// Who sits in `seat` (0 drives, 1 is beside the driver, the rest ride a bus).
export function occupant(who, seat) {
  const n = hash((who >>> 0) * 32 + seat);
  return {
    present: seat === 0 || (n >>> 20) % 100 < (seat === 1 ? 38 : 72),
    skin: SKINS[n % 6], hair: HAIRS[(n >>> 4) % 6], coat: COATS[(n >>> 9) % 8],
    style: SHORT + ((n >>> 14) % 3),
  };
}
const list = (name, colors) => {
  const c = new T.Color();
  return `const vec3 ${name}[${colors.length}] = vec3[${colors.length}](` +
    colors.map((hex) => `vec3(${c.set(hex).toArray().map((v) => v.toFixed(5))})`) + ");";
};
export function animate(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 hub;
        attribute vec3 ride;
        varying float vLit;
        ${list("SKINS", SKINS)}
        ${list("HAIRS", HAIRS)}
        ${list("COATS", COATS)}
        uint pcg(uint n) {
          n = n * 747796405u + 2891336453u;
          n = ((n >> ((n >> 28u) + 4u)) ^ n) * 277803737u;
          return (n >> 22u) ^ n;
        }
        vec2 roll(vec2 p) {
          float c = cos(ride.x), s = sin(ride.x);
          return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
        }`)
      .replace("#include <color_vertex>", `#include <color_vertex>
        vLit = hub.w;
        bool gone = false;
        int role = int(hub.z + .5), part = role % 8, seat = role / 8;
        if (part >= ${SIGN_A}) gone = (part == ${SIGN_B}) != (ride.z > .5);
        else if (part > 0) {
          uint n = pcg(uint(ride.y + .5) * 32u + uint(seat));
          vColor.rgb *= part == ${SKIN} ? SKINS[n % 6u] : part == ${COAT} ? COATS[(n >> 9u) % 8u] : HAIRS[(n >> 4u) % 6u];
          if (seat > 0 && (n >> 20u) % 100u >= (seat == 1 ? 38u : 72u)) gone = true;
          if (part >= ${SHORT} && part <= ${CAP} && part != ${SHORT} + int((n >> 14u) % 3u)) gone = true;
        }`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        if (hub.y > 0.) objectNormal.yz = roll(objectNormal.yz);`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        if (hub.y > 0.) transformed.yz = roll(transformed.yz - hub.yx) + hub.yx;
        if (gone) transformed = vec3(0., .5, 0.);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vLit;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * vLit;`);
  };
  return material;
}
// Glass mirrors the sky at a glance and clears when faced square on.
export function clear(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
      gl_FragColor.a = mix(opacity, 1., pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5));`);
  };
  return material;
}

// One person, centred on the head and facing +z before `turn`.
// put(geometry, colour, role, lit) receives each piece.
export function person(put, seat, [x, y, z], { turn = 0, pose = "sit", hands = null, lit = 0, legs = true } = {}) {
  const at = (g, part, color = 0xffffff) =>
    put(g.rotateY(turn).translate(x, y, z), color, seat * 8 + part, lit);
  const ball = (r, w, h) => new T.SphereGeometry(r, w, h);
  at(ball(0.105, 12, 9).scale(0.86, 1.16, 1), SKIN);
  at(new T.CylinderGeometry(0.048, 0.055, 0.12, 8).translate(0, -0.14, -0.015), SKIN);
  at(new T.SphereGeometry(0.112, 12, 6, 0, 6.3, 0, 1.45).scale(0.88, 1.16, 1).translate(0, 0.01, -0.018), SHORT);
  at(new T.SphereGeometry(0.115, 12, 6, 0, 6.3, 0, 1.4).scale(0.9, 1.16, 1.02).translate(0, 0.01, -0.02), LONG);
  at(ball(0.11, 10, 8).scale(0.95, 1.6, 0.6).translate(0, -0.08, -0.065), LONG);
  at(new T.SphereGeometry(0.116, 12, 5, 0, 6.3, 0, 1.3).scale(0.9, 1.1, 1.02).translate(0, 0.025, -0.012), CAP);
  at(new T.CylinderGeometry(0.075, 0.075, 0.012, 10).scale(1, 1, 1.1).translate(0, 0.062, 0.1), CAP);
  // Sloping shoulders over a chest, then arms that end where the hands are.
  at(ball(0.2, 12, 8).scale(1.12, 0.6, 0.6).translate(0, -0.275, -0.02), COAT);
  at(new T.CylinderGeometry(0.185, 0.165, 0.42, 10).scale(1, 1, 0.66).translate(0, -0.47, -0.02), COAT);
  const limb = (a, b, r, part, color) => {
    const A = new T.Vector3(...a), B = new T.Vector3(...b);
    at(new T.CylinderGeometry(r * 0.85, r, A.distanceTo(B), 7).rotateX(Math.PI / 2)
      .lookAt(B.clone().sub(A)).translate(...A.add(B).multiplyScalar(0.5).toArray()), part, color);
  };
  const stand = pose === "stand";
  for (const s of [-1, 1]) {
    const shoulder = [s * 0.2, -0.29, -0.02];
    const hand = hands?.[(s + 1) / 2] ?? (stand ? [s * 0.23, -0.82, 0.04] : [s * 0.1, -0.62, 0.28]);
    const elbow = [s * (hands ? 0.24 : 0.215), (shoulder[1] + hand[1]) / 2 - (hands ? 0.1 : 0.06), (hand[2] - 0.02) / 2 - (stand ? 0.02 : 0.06)];
    limb(shoulder, elbow, 0.052, COAT);
    limb(elbow, hand, 0.044, COAT);
    at(ball(0.043, 7, 5).translate(...hand), SKIN);
    if (!legs) continue;
    // Trousers are a dark shade of the coat, so they leave with its owner.
    if (stand) limb([s * 0.085, -0.66, -0.02], [s * 0.1, -1.5, 0], 0.075, COAT, 0x4a4a55);
    else {
      limb([s * 0.09, -0.66, 0], [s * 0.1, -0.65, 0.4], 0.075, COAT, 0x4a4a55);
      limb([s * 0.1, -0.65, 0.4], [s * 0.1, -1.08, 0.42], 0.055, COAT, 0x4a4a55);
    }
  }
}

// Distance rolled by each vehicle, measured along its own path. Projecting the
// world position on the heading instead spins the wheels whenever a car turns,
// because a small change of heading swings a point hundreds of metres out.
export function odometer() {
  const seen = new Map();
  let frame = 0;
  return {
    begin() {
      // Forget vehicles that have not been drawn for a while.
      if (++frame % 900 === 0)
        for (const [key, one] of seen) if (frame - one.frame > 900) seen.delete(key);
    },
    // Radians turned by a wheel of radius r. Callers without a key get the
    // old projection, which is right on a straight road.
    roll(key, x, z, angle, r) {
      const u = Math.sin(angle), v = Math.cos(angle), turn = Math.PI * 2;
      if (key === undefined) return ((x * u + z * v) / r) % turn;
      let one = seen.get(key);
      if (!one) seen.set(key, (one = { x, z, u, v, a: (key * 2.4) % turn, frame }));
      const dx = x - one.x, dz = z - one.z;
      // Advance along the mean of both headings; a leap is a new trip.
      if (dx * dx + dz * dz < 16) one.a = (one.a + (dx * (u + one.u) + dz * (v + one.v)) / (2 * r)) % turn;
      one.x = x; one.z = z; one.u = u; one.v = v; one.frame = frame;
      return one.a;
    },
  };
}
