import * as T from "./three.module.min.js";
// Shop windows with real depth. Each pane is one flat polygon; the fragment
// shader follows the line of sight through the glass into a furnished room, so
// shelves, mannequins and shoppers shift correctly as you pass.
// uv = metres across the pane and up from its sill.
// room = pane width, pane height, a seed for the shop, and sill height.
// along = the wall's horizontal direction in the ground plane.
export const clock = { value: 0 };
export const INTERIOR = /* glsl */ `
// Below 0.6 mannequins, up to 1 stacked goods, above that an empty hall.
float shopKind = -1.0;
float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.545); }
float disc(vec2 p, vec2 c, vec2 r) { return 1.0 - smoothstep(0.92, 1.08, length((p - c) / r)); }
float slabs(vec2 p, vec2 c, vec2 r) { vec2 d = abs(p - c) - r; return 1.0 - smoothstep(-0.012, 0.012, max(d.x, d.y)); }
// A standing figure 1.75 m tall at x: returns skin, coat, legs coverage.
vec3 figure(vec2 p, float x, float lean) {
  p.x -= x;
  float legs = max(slabs(p, vec2(-0.09 - lean, 0.42), vec2(0.06, 0.42)), slabs(p, vec2(0.09 + lean, 0.42), vec2(0.06, 0.42)));
  float waist = mix(0.2, 0.15, smoothstep(0.75, 1.1, p.y)) + 0.06 * smoothstep(1.1, 1.36, p.y) - 0.13 * smoothstep(1.38, 1.5, p.y);
  float coat = (1.0 - smoothstep(waist - 0.012, waist + 0.012, abs(p.x))) * step(0.72, p.y) * step(p.y, 1.5);
  coat = max(coat, max(slabs(p, vec2(-0.25, 1.1), vec2(0.045, 0.3)), slabs(p, vec2(0.25, 1.1), vec2(0.045, 0.3))));
  float head = max(disc(p, vec2(0.0, 1.63), vec2(0.085, 0.12)), slabs(p, vec2(0.0, 1.5), vec2(0.04, 0.05)));
  return vec3(head, coat, legs);
}
// Stocked shelves on a wall: q is metres along it and up from the floor.
vec3 shelves(vec2 q, vec3 wall, float seed, float detail) {
  float bay = floor(q.x / 1.3), x = fract(q.x / 1.3) * 1.3, level = floor((q.y - 0.35) / 0.42), y = fract((q.y - 0.35) / 0.42) * 0.42;
  if (h1(bay + seed * 7.0) < 0.25 || q.y < 0.35 || q.y > 2.45) return wall;
  float slot = floor(x / 0.16), id = h2(vec2(bay * 9.0 + slot, level + seed * 31.0));
  vec3 stock = mix(vec3(0.58, 0.47, 0.34), 0.12 + 0.6 * vec3(h1(id * 3.1), h1(id * 5.7), h1(id * 8.3)), 0.55);
  float item = step(y, 0.12 + 0.22 * id) * step(0.012, fract(x / 0.16) * 0.16) * step(0.12, id);
  vec3 c = mix(wall * 0.62, stock, item);
  c = mix(c, vec3(0.30, 0.22, 0.15), step(0.385, y) + step(x, 0.035));
  return mix(wall * 0.72, c, detail);
}
float kind_(float seed) { return shopKind < 0.0 ? h1(seed + 20.0) : shopKind; }
vec3 interior(vec3 p, vec3 d, float w, float h, float seed, float detail) {
  // p: metres from the pane's left, above the shop floor, behind the glass.
  float left = -1.4, right = w + 1.4, top = h + 0.25, deep = 4.2 + 3.0 * h1(seed + 2.0);
  vec3 wall = mix(vec3(0.86, 0.78, 0.66), vec3(0.80, 0.82, 0.80), h1(seed + 5.0));
  if (h1(seed + 9.0) > 0.72) wall = mix(vec3(0.25, 0.34, 0.33), vec3(0.50, 0.20, 0.17), h1(seed + 11.0));
  vec3 safe = vec3(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y, max(d.z, 1e-3));
  vec3 far = (vec3(safe.x > 0.0 ? right : left, safe.y > 0.0 ? top : 0.0, deep) - p) / safe;
  float t = min(far.x, min(far.y, far.z));
  vec3 q = p + safe * t, c;
  if (t == far.y && safe.y > 0.0) {
    // Rows of warm downlights in a pale ceiling.
    vec2 g = fract(vec2(q.x / 1.1, q.z / 1.4)) - 0.5;
    c = vec3(0.74, 0.70, 0.63) + vec3(2.6, 2.2, 1.6) * (1.0 - smoothstep(0.07, 0.11, length(g * vec2(1.1, 1.4))));
  } else if (t == far.y) {
    float plank = floor(q.x / 0.18);
    c = vec3(0.42, 0.29, 0.18) * (0.8 + 0.35 * mix(0.5, h2(vec2(plank, floor(q.z / 1.6 + h1(plank) * 3.0))), detail));
  } else if (t == far.z) c = shelves(q.xy, wall, seed, detail);
  else c = shelves(q.zy, wall, seed + 4.0, detail);
  // Light pools near the fittings and falls away toward the back and floor.
  c *= (0.62 + 0.42 * smoothstep(0.0, top, q.y)) * (1.0 - 0.055 * q.z);
  // Shoppers drifting between the shelves.
  for (int k = 0; k < 2; k++) {
    float id = seed * 3.0 + float(k) * 17.0, z = 1.9 + 1.5 * h1(id), span = right - left - 0.8;
    if (h1(id + 1.0) < 0.35 || z > t * safe.z) continue;
    vec2 at = (p + safe * (z - p.z) / safe.z).xy;
    float s = uClock * (0.05 + 0.05 * h1(id + 2.0)) + h1(id + 3.0) * 6.283;
    vec3 f = figure(at, left + 0.4 + span * (0.5 + 0.5 * sin(s)), 0.03 * abs(sin(uClock * 3.0)) * abs(cos(s)));
    vec3 coat = 0.12 + 0.35 * vec3(h1(id + 4.0), h1(id + 5.0), h1(id + 6.0));
    c = mix(c, vec3(0.07, 0.08, 0.11), f.z);
    c = mix(c, coat, f.y);
    c = mix(c, mix(vec3(0.62, 0.43, 0.31), vec3(0.25, 0.15, 0.10), step(0.5, h1(id + 7.0))), f.x);
  }
  // The display just behind the glass, on a low plinth.
  vec2 at = (p + safe * (0.75 - p.z) / safe.z).xy;
  c = mix(c, vec3(0.80, 0.77, 0.71) * (0.7 + 0.3 * step(0.3, at.y)), step(at.y, 0.36) * step(kind_(seed), 1.0));
  at.y -= 0.36;
  float kind = shopKind < 0.0 ? h1(seed + 20.0) : shopKind, count = floor(w / 0.95), step_ = w / max(count, 1.0), n = floor(at.x / step_);
  if (kind < 1.0 && at.x > 0.0 && at.x < w && at.y > 0.0) {
    float id = seed * 5.0 + n * 3.0, x = (n + 0.5) * step_;
    if (kind < 0.6) {
      // Mannequins, matte white, dressed.
      vec3 f = figure(at, x, 0.015), hue = vec3(h1(id), h1(id + 1.0), h1(id + 2.0)),
        dress = mix(vec3(dot(hue, vec3(0.3333))), hue, 0.45) * vec3(0.62, 0.54, 0.48) + 0.04;
      c = mix(c, h1(id + 3.0) > 0.5 ? vec3(0.24, 0.21, 0.18) : vec3(0.07, 0.08, 0.12), f.z);
      c = mix(c, dress * (0.75 + 0.35 * smoothstep(0.7, 1.5, at.y)), f.y);
      c = mix(c, vec3(0.86, 0.83, 0.79), f.x);
    } else {
      // Stacked goods on stands of different heights.
      float tall = 0.3 + 0.55 * h1(id), box = 0.13 + 0.1 * h1(id + 5.0);
      c = mix(c, vec3(0.34, 0.25, 0.18), slabs(at, vec2(x, tall * 0.5), vec2(0.24, tall * 0.5)));
      c = mix(c, 0.2 + 0.65 * vec3(h1(id + 6.0), h1(id + 7.0), h1(id + 8.0)), slabs(at, vec2(x, tall + box), vec2(box * 0.9, box)));
    }
  }
  return c;
}`;

const ROOM = /* glsl */ `
varying vec3 vWorld, vAcross, vOut;
varying vec2 vPane;
varying vec4 vRoom;
uniform float uClock;
${INTERIOR}`;

export function shopGlass() {
  const material = new T.MeshStandardMaterial({
    color: 0x101214,
    roughness: 0.06,
    metalness: 0,
    envMapIntensity: 0.9,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.uClock = clock;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
attribute vec4 room;
attribute vec2 along;
varying vec3 vWorld, vAcross, vOut;
varying vec2 vPane;
varying vec4 vRoom;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
vAcross = mat3(modelMatrix) * vec3(along.x, 0.0, along.y);
vOut = mat3(modelMatrix) * normal;
vPane = uv;
vRoom = room;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${ROOM}`)
      .replace("#include <emissivemap_fragment>", `
{
  float w = vRoom.x, h = vRoom.y, seed = vRoom.z;
  // Steel frame: border, transom, and mullions no more than 1.6 m apart.
  float bays = max(1.0, ceil(w / 1.9)), bay = abs(fract(vPane.x / w * bays + 0.5) - 0.5) * w / bays;
  float edge = min(min(vPane.x, w - vPane.x), min(vPane.y, h - vPane.y));
  float frame = max(step(edge, 0.07), max(step(bay, 0.03), h > 2.6 ? step(abs(vPane.y - h * 0.76), 0.035) : 0.0));
  vec3 sight = normalize(vWorld - cameraPosition);
  float range = distance(vWorld, cameraPosition);
  vec3 d = vec3(dot(sight, normalize(vAcross)), sight.y, abs(dot(sight, normalize(vOut))));
  vec3 inside = interior(vec3(vPane.x, vPane.y + vRoom.w, 0.0), d, w, h + vRoom.w, seed, 1.0 - smoothstep(18.0, 60.0, range));
  // One shop in seven has closed for the night.
  float open = h1(seed + 30.0) > 0.14 ? 0.72 : 0.06;
  totalEmissiveRadiance = inside * vec3(1.12, 0.93, 0.70) * open * (1.0 - frame);
  roughnessFactor = mix(roughnessFactor, 0.55, frame);
}`);
  };
  return material;
}
// Call once per drawn frame so shoppers move.
export const shopClock = () => { clock.value = (performance.now() / 1000) % 3600; };
