import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";
import { INTERIOR, clock } from "./shopfront.js?v=town1";
import { weathered } from "./weather.js?v=age1";
import { CLOCK, carve } from "./grand-central-figures.js";
// Grand Central Terminal (1913) and the Park Avenue Viaduct (1919), lot 49507.
// Modelled square to the building and turned onto the survey at the end:
// x runs east along the 42nd Street front, z south from it, y up, in metres.
export const LOT = 49507;
export const SURVEY = [
  [1094.38, -1243.25], [1019.44, -1285.16], [1029.2, -1302.63], [1026.5, -1304.14],
  [1059.16, -1362.54], [1138.87, -1317.96], [1106.37, -1259.8], [1104.28, -1260.97],
];
const [P0, P1] = SURVEY, SPAN = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]),
  EAST = [(P0[0] - P1[0]) / SPAN, (P0[1] - P1[1]) / SPAN], MID = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2];
export const local = ([x, z]) => [
  (x - MID[0]) * EAST[0] + (z - MID[1]) * EAST[1],
  (z - MID[1]) * EAST[0] - (x - MID[0]) * EAST[1],
];
export const ROOF = 46; // surveyed
const Y = { deck: 7, base: 11.4, order: 26.6, attic: 31.3, top: 37.6 },
  RECESS = 2.2, ARCHES = [23.5, 0, -23.5], WIDE = 9.15; // the viaduct deck is 60 ft
// Stations along the viaduct, metres south of the facade: terrace edge, the
// piers either side of the middle span, the abutment, and grade at 40th Street.
const FRONT = 17.2, KERB = 24.4, STOPS = [[-300, 7], [17.2, 7], [45, 6.95], [51.5, 6.9], [100, 6.65], [107, 6.6], [135, 6], [185.6, 0]];
export function deck(s) {
  let i = 1;
  while (i < STOPS.length - 1 && s > STOPS[i][0]) i++;
  const [a, p] = STOPS[i - 1], [b, q] = STOPS[i];
  return p + ((q - p) * Math.min(b - a, s - a)) / (b - a);
}
// [from, to, girder depth at the piers, depth at the crown]. 12 ft at the piers.
export const SPANS = [[17.2, 45, 3.66, 1.55], [51.5, 100, 3.66, 1.6], [107, 135, 2.9, 1.4]];
export const soffit = ([a, b, spring, crown], s) => deck(s) - crown - (spring - crown) * ((2 * s - a - b) / (b - a)) ** 2;

// Clock hands as New York reads them, without a formatter in the frame loop.
let zone = 0, zoned = -1;
export function newYork(ms) {
  const hour = Math.floor(ms / 900000);
  if (hour !== zoned) {
    const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit" }).format(ms).split(":");
    zone = (+h * 60 + +m) - Math.floor(ms / 60000) % 1440;
    zoned = hour;
  }
  return (((ms / 60000 + zone) % 1440) + 1440) % 1440;
}
let hands, shown = -1;
export function tick() {
  if (!hands) return;
  const now = Math.floor(newYork(Date.now()));
  if (now === shown) return;
  shown = now;
  hands[0].rotation.z = -((now % 720) / 720) * 2 * Math.PI;
  hands[1].rotation.z = -((now % 60) / 60) * 2 * Math.PI;
}

const canvas = (w, h, draw) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  return c;
};
// Behind every great window is one concourse: a barrel vault painted with
// stars, stone piers, a cornice of bare bulbs, chandeliers and lit galleries.
// Sight lines are followed into it from wherever the camera stands.
const HALL = /* glsl */ `
varying vec3 vSpot, vEye, vSide, vFace;
varying vec2 vPane;
varying vec4 vRoom;
uniform float uClock;
${INTERIOR}
float bar(float d, float r, float aa) { return 1.0 - smoothstep(r - aa, r + aa, d); }
vec3 concourse(vec3 p, vec3 d) {
  const vec3 lo = vec3(-44.0, 1.0, -41.0), hi = vec3(44.0, 24.0, -3.0);
  d = vec3(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y, abs(d.z) < 1e-4 ? 1e-4 : d.z);
  vec3 to = (mix(lo, hi, step(0.0, d)) - p) / d;
  float tx = to.x, tz = to.z, t = min(tx, tz);
  if (d.y < 0.0) t = min(t, to.y);
  bool sky = false;
  vec3 q = p + d * t;
  // The vault springs 24 m up and rises to 37.
  vec2 o = (p.yz - vec2(24.0, -22.0)) / vec2(13.0, 19.0), v = d.yz / vec2(13.0, 19.0);
  float a = dot(v, v), b = dot(o, v), k = b * b - a * (dot(o, o) - 1.0);
  if (k > 0.0) {
    float s = (-b + sqrt(k)) / a;
    vec3 h = p + d * s;
    if (h.y > 24.0 && s < tx) { t = s; q = h; sky = true; }
  }
  vec3 c;
  if (sky) {
    float turn = atan((q.y - 24.0) / 13.0, (q.z + 22.0) / 19.0);
    vec2 g = vec2(q.x, turn * 16.0), cell = floor(g / 2.1);
    float r = h2(cell), blur = fwidth(g.x) + fwidth(g.y);
    vec2 at = fract(g / 2.1) - 0.2 - 0.6 * vec2(h1(r + 1.0), h1(r + 2.0));
    c = vec3(0.10, 0.27, 0.25) * (0.65 + 0.5 * smoothstep(1.2, 0.2, abs(turn - 1.57)));
    c += vec3(1.5, 1.15, 0.55) * step(0.35, r) * (1.0 - smoothstep(0.03, 0.07 + blur * 0.3, length(at)));
    // Gold bands of the zodiac, and lunettes over the side walls.
    c += vec3(0.5, 0.36, 0.13) * (bar(abs(g.y - 25.0 - 4.0 * sin(g.x * 0.07)), 0.05, 0.05 + blur) + bar(abs(turn - 0.32), 0.008, 0.01) + bar(abs(turn - 2.82), 0.008, 0.01)) * 0.7;
    float side = min(turn, 3.1416 - turn), bay = abs(fract(q.x / 14.0 + 0.5) - 0.5) * 14.0;
    if (side < 0.3 && length(vec2(bay, side * 13.0)) < 3.4) c = vec3(0.95, 0.70, 0.36) * (0.5 + 0.5 * step(0.12, abs(fract(q.x / 1.1) - 0.5)));
  } else if (t == to.y) {
    c = vec3(0.52, 0.42, 0.30);
  } else {
    bool end = t == tx;
    float u = end ? q.z + 22.0 : q.x, bay = abs(fract(u / 14.0 + 0.5) - 0.5) * 14.0;
    c = vec3(0.80, 0.60, 0.38) * (0.62 + 0.38 * smoothstep(2.0, 24.0, q.y));
    // Fluted piers between the bays, and tall lit openings within them.
    if (bay > 5.0) c *= 0.82 + 0.25 * smoothstep(0.2, 0.5, abs(fract(u / 0.9) - 0.5));
    float top = 17.0 + sqrt(max(0.0, 12.0 - bay * bay));
    if (bay < 3.45 && q.y > 5.0 && q.y < top) {
      float mull = max(bar(abs(fract(u / 1.15) - 0.5) * 1.15, 0.07, 0.05), bar(abs(fract(q.y / 2.4) - 0.5) * 2.4, 0.16, 0.05));
      c = mix(end ? vec3(0.50, 0.55, 0.62) : vec3(1.15, 0.82, 0.44), vec3(0.20, 0.15, 0.09), mull);
    }
    float shelf = abs(q.y - 22.9);
    c = mix(c, vec3(0.95, 0.74, 0.46), bar(shelf, 0.9, 0.1));
    c += vec3(2.4, 1.7, 0.9) * bar(length(vec2((fract(u / 1.2) - 0.5) * 1.2, q.y - 23.4)), 0.16, 0.08);
  }
  c *= 1.0 - 0.006 * t;
  // Gilded chandeliers in two rows between the piers.
  for (int i = 0; i < 2; i++) {
    float z = i == 0 ? -9.0 : -35.0, s = (z - p.z) / d.z;
    if (s < 0.0 || s > t) continue;
    vec3 h = p + d * s;
    if (abs(h.x) > 38.0) continue;
    vec2 at = vec2((fract(h.x / 14.0) - 0.5) * 14.0, h.y - 15.5);
    float globe = 1.0 - smoothstep(0.9, 1.15, length(at));
    c = mix(c, vec3(1.9, 1.25, 0.55) * (0.6 + 0.5 * step(0.4, fract(at.y * 2.2))), globe);
    c = mix(c, vec3(0.10, 0.07, 0.03), bar(abs(at.x), 0.04, 0.03) * step(1.0, at.y));
    c += vec3(0.5, 0.3, 0.12) * exp(-length(at) * 0.8);
  }
  return c;
}
// The passages from the street: pale stone, hanging lamps, people hurrying.
vec3 passage(vec3 p, vec3 d, float w, float h, float seed) {
  float left = -1.2, right = w + 1.2, top = h + 0.7, deep = 24.0, mid = w * 0.5;
  d = vec3(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y, max(d.z, 1e-3));
  vec3 to = (vec3(d.x > 0.0 ? right : left, d.y > 0.0 ? top : 0.0, deep) - p) / d;
  float t = min(to.x, min(to.y, to.z));
  vec3 q = p + d * t, c;
  if (t == to.y && d.y > 0.0) c = vec3(0.82, 0.70, 0.50) + vec3(2.2, 1.6, 0.8) * exp(-3.0 * length(vec2(q.x - mid, (fract(q.z / 4.0) - 0.5) * 4.0)));
  else if (t == to.y) c = vec3(0.50, 0.38, 0.26) + vec3(0.5, 0.36, 0.2) * exp(-1.2 * length(vec2(q.x - mid, (fract(q.z / 4.0) - 0.5) * 4.0)));
  else if (t == to.z) c = vec3(0.95, 0.68, 0.36) * (0.7 + 0.5 * step(abs(q.x - mid), 1.8) * step(q.y, 3.4));
  else {
    c = vec3(0.74, 0.60, 0.42) * (0.75 + 0.3 * h2(floor(vec2(q.z / 1.4, q.y / 0.7))));
    float shop = step(abs(fract(q.z / 5.0) - 0.5), 0.36) * step(q.y, 3.0) * step(0.6, q.y);
    c = mix(c, vec3(1.0, 0.82, 0.58), shop * 0.8);
  }
  c *= 1.0 - 0.02 * q.z;
  for (int i = 0; i < 4; i++) {
    float id = seed * 3.0 + float(i) * 17.0, z = 1.6 + mod(h1(id) * 9.0 + uClock * (h1(id + 1.0) > 0.5 ? 1.1 : -1.1), 9.0);
    if (z > t * d.z) continue;
    vec2 at = (p + d * (z / d.z)).xy;
    vec3 f = figure(at, left + 0.7 + (right - left - 1.4) * h1(id + 3.0), 0.05 * sin(uClock * 6.0 + id));
    c = mix(c, vec3(0.05, 0.055, 0.08), f.z);
    c = mix(c, 0.05 + 0.28 * vec3(h1(id + 4.0), h1(id + 5.0), h1(id + 6.0)), f.y);
    c = mix(c, vec3(0.45, 0.30, 0.21), f.x);
  }
  return c;
}`;
function hallGlass() {
  const m = new T.MeshStandardMaterial({ color: 0x14181a, roughness: 0.08, envMapIntensity: 0.8 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uClock = clock;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
attribute vec4 room;
attribute vec2 along;
varying vec3 vSpot, vEye, vSide, vFace;
varying vec2 vPane;
varying vec4 vRoom;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vSpot = position;
vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
vSide = vec3(along.x, 0.0, along.y);
vFace = normal;
vPane = uv;
vRoom = room;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${HALL}`)
      .replace("#include <emissivemap_fragment>", `
{
  float w = vRoom.x, h = vRoom.y, kind = vRoom.z, x = vPane.x, y = vPane.y;
  float aa = max(fwidth(x), fwidth(y)) * 0.75;
  vec3 sight = normalize(vSpot - vEye), light;
  float frame;
  if (kind < 1.5) {
    // Bronze frame: a border of pierced rings, slim lights, paired transoms.
    float edge = min(min(x, w - x), y), run = y;
    if (vRoom.w > 0.0 && y > h - w * 0.5) {
      vec2 r = vec2(x - w * 0.5, y - h + w * 0.5);
      edge = w * 0.5 - length(r);
      run = atan(r.y, r.x) * w * 0.5;
    } else if (y < min(x, w - x)) run = x;
    float cell = 0.5, hole = length(vec2((fract(run / cell) - 0.5) * cell, edge - 0.3));
    float border = 1.0 - bar(hole, 0.155, aa) + bar(abs(hole - 0.09), 0.012, aa);
    float n = max(3.0, floor((w - 1.2) / 0.62 + 0.5)), pitch = (w - 1.2) / n;
    float tall = step(12.0, h), grille = tall * step(y, 3.9);
    if (grille > 0.5) pitch *= 0.5;
    float up = abs(fract((x - 0.6) / pitch + 0.5) - 0.5) * pitch;
    float cross_ = abs(fract((y - 0.55) / 1.55 + 0.5) - 0.5) * 1.55;
    float inner = max(bar(up, 0.036, aa), bar(abs(cross_ - 0.1), 0.03, aa) * (1.0 - grille));
    float rosette = length(vec2((fract((x - 0.6) / (pitch * 2.0)) - 0.5) * pitch * 2.0, y - 3.45));
    inner = max(inner, grille * max(bar(abs(rosette - 0.2), 0.05, aa), max(bar(abs(y - 3.85), 0.05, aa), max(bar(abs(y - 3.05), 0.04, aa), bar(abs(y - 1.9), 0.04, aa)))));
    frame = clamp(edge < 0.6 ? max(border, bar(abs(edge - 0.58), 0.04, aa)) : inner, 0.0, 1.0);
    vec3 d = sight;
    if (kind < 0.5) light = concourse(vSpot, d) * 0.92;
    else light = vec3(0.80, 0.55, 0.28) * (0.25 + 0.55 * h2(floor(vec2(x / 1.4 + vRoom.w * 7.0, y / 3.1)) + floor(vSpot.xz * 0.2)));
  } else {
    float wide = w / max(1.0, floor(w / 1.05 + 0.5)), post = abs(fract(x / wide + 0.5) - 0.5) * wide;
    float edge = min(min(x, w - x), h - y);
    frame = max(bar(post, 0.05, aa), max(bar(edge, 0.1, aa), max(bar(abs(y - 2.55), 0.09, aa), bar(y, 0.22, aa))));
    frame = max(frame, bar(abs(post - 0.16), 0.014, aa) * step(0.85, y) * step(y, 1.5));
    vec3 d = vec3(dot(sight, normalize(vSide)), sight.y, abs(dot(sight, normalize(vFace))));
    light = passage(vec3(x, y, 0.0), d, w, h, kind * 13.0 + vRoom.w) * 0.85;
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, kind > 1.5 ? vec3(0.16, 0.095, 0.045) : vec3(0.15, 0.17, 0.125), frame);
  totalEmissiveRadiance = light * (1.0 - frame);
  roughnessFactor = mix(roughnessFactor, 0.5, frame);
}`);
  };
  m.customProgramCacheKey = () => "grand-central-hall";
  return m;
}

export async function build(renderer) {
  const stones = await sculptures(), kit = masonry(renderer, { base: 0xc9b3a0, plain: 0xd8cbb4, leaf: 0xcdbfa8 }),
    { mats, put, P, wall, opening, stamp } = kit, aniso = renderer.capabilities.getMaxAnisotropy();
  const texture = (c, srgb = true) => {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  materials();
  const flat = [[0, 0], [0, 1], [1, 1], [1, 0]], quad = (mat, a, b, c, d, uv = flat) => put(mat, [a, b, c, d], uv);
  const both = (mat, a, b, c, d) => { quad(mat, a, b, c, d); quad(mat, d, c, b, a); };
  // A box square to the axes, or turned about y.
  function box(mat, x, y, z, w, h, d, turn = 0) {
    const c = Math.cos(turn), s = Math.sin(turn), at = (i, j, k) => {
      const u = (i * w) / 2, v = (k * d) / 2;
      return [x + u * c + v * s, y + (j * h) / 2, z - u * s + v * c];
    };
    for (const [n, a, b] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const e of [-1, 1]) {
      const corner = (p, q) => { const o = []; o[n] = e; o[a] = p * e; o[b] = q; return at(...o); };
      quad(mat, corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
    }
  }
  function poly(mat, points, y, scale = 1) {
    const pts = points.map(([x, z]) => new T.Vector2(x, -z));
    if (T.ShapeUtils.isClockWise(pts)) pts.reverse();
    for (const t of T.ShapeUtils.triangulateShape(pts, [])) {
      const v = t.map((i) => [pts[i].x, y, -pts[i].y]), uv = t.map((i) => [pts[i].x / scale, pts[i].y / scale]);
      put(mat, [v[0], v[1], v[2], v[2]], [uv[0], uv[1], uv[2], uv[2]]);
    }
  }
  // Sweeps a moulding, [projection, height] pairs, along a mitred path.
  function sweep(path, closed, profile, mat = "plain") {
    const n = path.length, edge = (i) => {
      const a = path[(i + n) % n], b = path[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    };
    const m = path.map((_, i) => {
      const p = !closed && !i ? edge(0) : edge(i - 1), q = !closed && i === n - 1 ? edge(n - 2) : edge(i), k = 1 + p[0] * q[0] + p[1] * q[1];
      return [(p[0] + q[0]) / k, (p[1] + q[1]) / k];
    });
    const at = (i, [o, y]) => [path[i][0] + m[i][0] * o, y, path[i][1] + m[i][1] * o];
    const [tu, tv] = mat === "base" ? [4.8, 3.6] : mat === "leaf" ? [2.2, 2.2] : mat === "shaft" ? [4, 3.6] : [1, 1];
    let run = 0;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n, next = run + Math.hypot(path[j][0] - path[i][0], path[j][1] - path[i][1]);
      for (let k = 1; k < profile.length; k++) {
        const a = profile[k - 1], b = profile[k];
        quad(mat, at(i, a), at(i, b), at(j, b), at(j, a), [[-run / tu, a[1] / tv], [-run / tu, b[1] / tv], [-next / tu, b[1] / tv], [-next / tu, a[1] / tv]]);
      }
      run = next;
    }
  }
  const south = (z, from, to) => straight([from, z], [to, z]);
  // An opening glazed with the hall, square or with a true semicircular head.
  function light(f, { c, w, sill, head, arch = 0, deep = 0.7, off = 0, kind = 0, mat = "plain" }) {
    const a = c - w / 2, b = c + w / 2, r = w / 2, n = arch ? 24 : 1, dir = f.at(1, 0).map((v, i) => v - f.at(0, 0)[i]);
    const us = Array.from({ length: n + 1 }, (_, i) => (arch ? c - Math.cos((i * Math.PI) / n) * r : i ? b : a)),
      top = (u) => (arch ? head - r + Math.sqrt(Math.max(0, r * r - (u - c) ** 2)) : head);
    const room = [w, head - sill, kind, arch ? 1 : 0], at = (u, o, y) => P(f, u, off + o, y);
    for (let i = 1; i <= n; i++) {
      const p = us[i - 1], q = us[i], hp = top(p), hq = top(q);
      quad(mat, at(p, -deep, hp), at(p, 0, hp), at(q, 0, hq), at(q, -deep, hq));
      put("hall", [at(p, -deep, sill), at(p, -deep, hp), at(q, -deep, hq), at(q, -deep, sill)],
        [[p - a, 0], [p - a, hp - sill], [q - a, hq - sill], [q - a, 0]], room, dir);
    }
    quad(mat, at(a, 0, sill), at(a, 0, top(a)), at(a, -deep, top(a)), at(a, -deep, sill));
    quad(mat, at(b, -deep, sill), at(b, -deep, top(b)), at(b, 0, top(b)), at(b, 0, sill));
    quad(mat, at(a, 0, sill), at(a, -deep, sill), at(b, -deep, sill), at(b, 0, sill));
    return { us, top };
  }
  // Wall from y0 to y1 with one opening cut in it.
  function pierced(f, u0, u1, y0, y1, o) {
    const { off = 0, sill, face = "shaft", c, w } = o, { us, top } = light(f, o);
    wall(f, u0, c - w / 2, y0, y1, face, off);
    wall(f, c + w / 2, u1, y0, y1, face, off);
    wall(f, c - w / 2, c + w / 2, y0, sill, face, off);
    for (let i = 1; i < us.length; i++) {
      const p = us[i - 1], q = us[i];
      quad(face, P(f, p, off, top(p)), P(f, p, off, y1), P(f, q, off, y1), P(f, q, off, top(q)),
        [[-p / 4, top(p) / 3.6], [-p / 4, y1 / 3.6], [-q / 4, y1 / 3.6], [-q / 4, top(q) / 3.6]]);
    }
  }
  const columns = [], shields = [], posts = [];
  const spin = (f, u) => { const n = f.normal(u); return Math.atan2(n[0], n[1]); };

  terminal();
  terrace();
  viaduct();
  ground();
  const group = kit.finish();
  // Smooth work: columns, balusters, carved shields, figures and bronze.
  instances(columnShape(), mats.plain, columns);
  instances(balusterShape(), mats.plain, posts);
  instances(solid(stones.cartouche), mats.carved, shields);
  mesh(solid(stones.commerce), mats.carved);
  mesh(join([[solid(stones.commodore), [0, Y.deck + 2.75, 1.9], 0], [solid(stones.eagle), [-54.1, Y.deck + 1.75, 14], -Math.PI / 4]]), mats.bronze);
  // The dial faces the street; its hands sit just proud of the glass.
  hands = [[1.02, 0.17, 0.3], [1.62, 0.115, 0.36]].map(([len, wide, z]) => {
    const g = new T.Shape([[-wide, -0.34], [wide, -0.34], [wide * 0.7, len * 0.72], [0, len], [-wide * 0.7, len * 0.72]].map(([x, y]) => new T.Vector2(x, y))),
      m = mesh(new T.ExtrudeGeometry(g, { depth: 0.05, bevelEnabled: false }), mats.iron);
    m.position.set(CLOCK.x, CLOCK.y, CLOCK.z + z - 0.25);
    return m;
  });
  shown = -1;
  tick();
  group.position.set(MID[0], 0, MID[1]);
  group.rotation.y = -Math.atan2(EAST[1], EAST[0]);
  return group;

  function mesh(geometry, material) {
    const m = new T.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  }
  function instances(geometry, material, list) {
    const m = new T.InstancedMesh(geometry, material, list.length), o = new T.Object3D();
    list.forEach(([x, y, z, turn = 0, w = 1, h = w], i) => {
      o.position.set(x, y, z);
      o.rotation.y = turn;
      o.scale.set(w, h, w);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }

  function materials() {
    // Smooth ashlar for the upper walls: fine joints, each block its own tone.
    let seed = 5;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
    const ashlar = canvas(512, 512, (g) => {
      for (let i = 0; i < 6; i++) for (let k = -1; k < 3; k++) {
        const x = k * 192 + (i % 2) * 96 + 20 * r(), y = (i * 512) / 6;
        g.fillStyle = grey(222 + r() * 22);
        g.fillRect(x, y, 260, 86);
        g.fillStyle = grey(120, 0.55);
        g.fillRect(x, y, 1.6, 86);
      }
      g.fillStyle = grey(120, 0.6);
      for (let i = 0; i < 6; i++) g.fillRect(0, (i * 512) / 6, 512, 2);
    });
    mats.shaft.map = texture(ashlar);
    mats.shaft.bumpMap = texture(ashlar, false);
    mats.shaft.bumpScale = 1;
    mats.shaft.color.set(0xdccfb8);
    mats.metal = weathered(new T.MeshStandardMaterial({ color: 0x74785c, roughness: 0.55, metalness: 0.15 }), 0.7); // the viaduct's olive paint
    mats.iron = new T.MeshStandardMaterial({ color: 0x1b1d1b, roughness: 0.5, metalness: 0.5 });
    mats.bronze = new T.MeshStandardMaterial({ color: 0x3d4238, roughness: 0.5, metalness: 0.55 });
    mats.carved = weathered(new T.MeshStandardMaterial({ color: 0xcbbda5, roughness: 0.9, envMapIntensity: 0.6 }));
    mats.uplit = weathered(new T.MeshStandardMaterial({ color: 0xd8cbb4, roughness: 0.85, emissive: 0x6b3a0c, emissiveIntensity: 0.8 }));
    mats.glow = new T.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb45c, emissiveIntensity: 2 });
    mats.awning = new T.MeshStandardMaterial({ color: 0x7c1518, roughness: 0.85 });
    mats.asphalt = new T.MeshStandardMaterial({ color: 0x3b3b3d, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    mats.walk = weathered(new T.MeshStandardMaterial({ color: 0xa8a297, roughness: 0.95 }), 0.4);
    const seams = canvas(64, 8, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 8); g.fillStyle = "#7a7a7a"; g.fillRect(0, 0, 7, 8); });
    mats.copper = weathered(new T.MeshStandardMaterial({ color: 0x86a68c, roughness: 0.75, map: texture(seams) }), 0.7);
    mats.hall = hallGlass();
    // Iron railing, 2.6 m to a panel: ringed scrolls between slim bars.
    const rail = texture(canvas(256, 128, (g) => {
      g.strokeStyle = g.fillStyle = "#6f7358";
      g.fillRect(0, 0, 256, 14); g.fillRect(0, 110, 256, 18);
      for (const x of [0, 126, 244]) g.fillRect(x, 0, 12, 128);
      for (const x of [68, 190]) {
        g.lineWidth = 8;
        for (const q of [40, 19]) { g.beginPath(); g.arc(x, 62, q, 0, 7); g.stroke(); }
        g.lineWidth = 6;
        for (let a = 0; a < 6.2; a += 0.785) { g.beginPath(); g.moveTo(x + 19 * Math.cos(a), 62 + 19 * Math.sin(a)); g.lineTo(x + 40 * Math.cos(a + 0.4), 62 + 40 * Math.sin(a + 0.4)); g.stroke(); }
        for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(x + p * 50, 62 + q * 38, 12, 0, 7); g.stroke(); }
      }
    }));
    mats.rail = new T.MeshLambertMaterial({ map: rail, alphaTest: 0.4, side: T.DoubleSide });
    // Lettering, 64 px to a line, with the clock dial below it.
    const letters = texture(canvas(1024, 1024, (g) => {
      g.textAlign = "center";
      g.textBaseline = "middle";
      const line = (row, text, ink, font) => { g.fillStyle = ink; g.font = font; g.fillText(text, 512, row * 64 + 34, 1000); };
      line(0, "GRAND  CENTRAL  TERMINAL", "#5d5142", "600 56px Times New Roman, serif");
      line(1, "GRAND   CENTRAL", "#4a4d3a", "600 60px Times New Roman, serif");
      line(2, "PERSHING   SQUARE", "#35382a", "600 58px Times New Roman, serif");
      ["NEWSSTAND", "BAKERY", "FLOWERS", "BOOKS"].forEach((name, i) => line(3 + i, name, "#efe3c8", "600 50px Georgia, serif"));
      dial(g, 256, 768, 250);
    }));
    mats.letters = new T.MeshStandardMaterial({ map: letters, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mats.dial = new T.MeshStandardMaterial({ map: letters, emissive: 0xffffff, emissiveMap: letters, emissiveIntensity: 0.75, roughness: 0.25 });
  }
  // Opal glass: a sunburst, then twelve numerals on dark roundels.
  function dial(g, x, y, r) {
    const ringed = (q, ink) => { g.fillStyle = ink; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); };
    ringed(r, "#8a6a2c"); ringed(r * 0.965, "#e9d9a8"); ringed(r * 0.93, "#5a7f86");
    for (let i = 0; i < 60; i++) {
      const a = (i * Math.PI) / 30, q = i % 5 ? 0.955 : 0.985;
      g.strokeStyle = "#3a2a12"; g.lineWidth = i % 5 ? 2 : 5;
      g.beginPath(); g.moveTo(x + r * 0.93 * Math.cos(a), y + r * 0.93 * Math.sin(a)); g.lineTo(x + r * q * Math.cos(a), y + r * q * Math.sin(a)); g.stroke();
    }
    ringed(r * 0.5, "#c89a3c");
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12, b = Math.PI / 24, q = i % 2 ? 0.5 : 0.47;
      g.fillStyle = i % 2 ? "#e8b44a" : "#b4552a";
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * q * Math.cos(a - b), y + r * q * Math.sin(a - b)); g.lineTo(x + r * q * Math.cos(a + b), y + r * q * Math.sin(a + b)); g.fill();
    }
    ringed(r * 0.17, "#f1d88c");
    g.textAlign = "center";
    ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => {
      const a = (i * Math.PI) / 6;
      g.save(); g.translate(x, y); g.rotate(a); g.translate(0, -r * 0.715);
      g.fillStyle = "#d9b765"; g.beginPath(); g.arc(0, 0, r * 0.185, 0, 7); g.fill();
      g.fillStyle = "#8c2f1b"; g.beginPath(); g.arc(0, 0, r * 0.165, 0, 7); g.fill();
      g.fillStyle = "#fff0c4"; g.font = `700 ${r * 0.2}px Times New Roman, serif`; g.fillText(n, 0, 3, r * 0.28); g.restore();
    });
  }
  // Lettering from one line of the sheet, w metres across, h tall.
  function letter(f, u, off, y, w, h, row, half = 1) {
    const a = u - w / 2, b = u + w / 2, v = 1 - (row + 1) / 16;
    quad("letters", P(f, a, off, y - h / 2), P(f, a, off, y + h / 2), P(f, b, off, y + h / 2), P(f, b, off, y - h / 2),
      [[0.5 + half / 2, v], [0.5 + half / 2, v + 1 / 16], [0.5 - half / 2, v + 1 / 16], [0.5 - half / 2, v]]);
  }

  function terminal() {
    const lot = SURVEY.map(local), W = SPAN / 2, X = (x) => W - x, front = straight(lot[0], lot[1]);
    // Solid ends, and between them an order of columns before a recessed wall.
    function order(f, solids, arches, windows, cols, dim) {
      for (const [a, b] of solids) {
        wall(f, a, b, Y.deck, Y.order, "shaft");
        // Quoined edges to the end pavilions.
        for (const u of [a, b]) if (u > 0.1 && u < f.len - 0.1)
          quad("shaft", ...(u === b ? [[u, -RECESS], [u, 0]] : [[u, 0], [u, -RECESS]]).flatMap(([p, o], i) => (i ? [P(f, p, o, Y.order), P(f, p, o, Y.deck)] : [P(f, p, o, Y.deck), P(f, p, o, Y.order)])),
            [[0, Y.deck / 3.6], [0, Y.order / 3.6], [RECESS / 4, Y.order / 3.6], [RECESS / 4, Y.deck / 3.6]]);
      }
      const spans = [];
      for (const c of arches) spans.push([c - 4.7, c + 4.7, 1, c]);
      for (const [c, w, sill, head] of windows) spans.push([c - w / 2 - 0.6, c + w / 2 + 0.6, 0, c, w, sill, head]);
      spans.sort((p, q) => p[0] - q[0]);
      let u = solids[0][1];
      const flush = (to) => { wall(f, u, to, Y.base, Y.order, "shaft", -RECESS); u = to; };
      for (const [a, b, arch, c, w, sill, head] of spans) {
        flush(a);
        if (arch) {
          pierced(f, a, b, Y.deck, Y.order, { c, w: 8.6, sill: 7.9, head: 24.4, arch: 1, off: -RECESS, deep: 0.9, kind: 0, mat: "uplit" });
          archivolt(f, c, 24.4 - 4.3, 4.3);
        } else {
          pierced(f, a, b, Y.base, Y.order, { c, w, sill, head, off: -RECESS, deep: 0.6, kind: dim(c) });
          // Window case, and the oval light in its wreath above.
          for (const d of [-1, 1]) box2(f, c + d * (w / 2 + 0.24), -RECESS + 0.1, (sill + head) / 2, 0.42, head - sill, 0.3);
          box2(f, c, -RECESS + 0.18, head + 0.28, w + 1.2, 0.5, 0.5);
          if (head < 21) shields.push([...P(f, c, -RECESS + 0.15, 23.2), spin(f, c), 0.72, 1]);
        }
        u = b;
      }
      flush(solids.at(-1)[0]);
      for (const c of cols) columns.push([...P(f, c, -1, Y.base), spin(f, c)]);
      // Impost blocks and beam ends over each column.
      for (const c of cols) box2(f, c, -1, Y.base + 0.12, 2.35, 0.26, 2.2);
    }
    const box2 = (f, u, off, y, w, h, d, mat = "plain") => { const [x, , z] = P(f, u, off, 0); box(mat, x, y, z, w, h, d, spin(f, u)); };
    function archivolt(f, c, y, r) {
      const n = 28, bands = [[r, 0.02], [r + 0.12, 0.28], [r + 0.62, 0.34], [r + 0.72, 0.2], [r + 1.1, 0.2], [r + 1.2, 0.02]];
      for (let i = 0; i < n; i++) for (let k = 1; k < bands.length; k++) {
        const at = (j, [q, o]) => { const a = (j / n) * Math.PI; return P(f, c - Math.cos(a) * q, -RECESS + o, y + Math.sin(a) * q); };
        quad("uplit", at(i, bands[k - 1]), at(i, bands[k]), at(i + 1, bands[k]), at(i + 1, bands[k - 1]));
      }
      for (const d of [-1, 1]) {
        box2(f, c + d * (r + 0.62), -RECESS + 0.12, (y + Y.deck) / 2, 0.95, y - Y.deck, 0.28, "uplit");
        box2(f, c + d * (r + 0.62), -RECESS + 0.22, y - 0.12, 1.3, 0.55, 0.5);
      }
      box2(f, c, -RECESS + 0.42, y + r + 0.75, 1.05, 1.75, 0.85); // keystone
    }
    order(front, [[0, X(33.6)], [X(-33.6), SPAN]], ARCHES.map(X), [11.9, -11.9].map((x) => [X(x), 3.5, 11.9, 19.4]),
      [32.1, 29.2, 17.8, 14.9, 8.9, 6, -6, -8.9, -14.9, -17.8, -29.2, -32.1].map(X), () => 0);
    // Vanderbilt Avenue and Depew Place sides: the end block, then the long
    // concourse block standing three metres further out.
    for (const [a, b, c, d] of [[lot[1], lot[2], lot[3], lot[4]], [lot[7], lot[0], lot[5], lot[6]]]) {
      const end = straight(a, b), long = straight(c, d), L = long.len, n = 6, w = (L - 12) / n;
      const vault = (f) => (u) => (f.at(u, 0)[1] > -39 ? 0 : 1);
      order(end, [[0, 5], [end.len - 5, end.len]], [], [[end.len / 2, 4, 11.9, 19.4]], [end.len / 2 - 3.7, end.len / 2 + 3.7], vault(end));
      order(long, [[0, 6], [L - 6, L]], [], Array.from({ length: n }, (_, i) => [6 + (i + 0.5) * w, 4.6, 11.9, 24.2]),
        Array.from({ length: n + 1 }, (_, i) => 6 + i * w + (i ? (i === n ? -1.1 : 0) : 1.1)), vault(long));
    }
    const north = straight(lot[4], lot[5]);
    wall(north, 0, north.len, Y.deck, Y.order, "shaft");

    // Pedestals: a granite plinth, then panelled limestone broken at the arches.
    const paths = [
      [lot[5], lot[6], lot[7], lot[0], [28.2, 0], [28.2, -RECESS]],
      [[18.8, -RECESS], [18.8, 0], [4.7, 0], [4.7, -RECESS]],
      [[-4.7, -RECESS], [-4.7, 0], [-18.8, 0], [-18.8, -RECESS]],
      [[-28.2, -RECESS], [-28.2, 0], lot[1], lot[2], lot[3], lot[4]],
    ];
    for (const path of paths) {
      sweep(path, false, [[0.5, Y.deck], [0.5, 7.95], [0.42, 8.05]], "base");
      sweep(path, false, [[0.42, 8.05], [0.36, 8.3], [0.2, 8.5], [0.2, 8.95], [0.12, 9.05], [0.12, 9.25], [0.02, 9.35], [0.02, 10.75], [0.14, 10.85], [0.14, 11.1], [0.02, 11.15], [0.02, Y.base], [-RECESS, Y.base]]);
    }
    for (const x of [11.75, -11.75]) for (const y of [9.55, 10.55]) box("plain", x, y, 0.03, 12.4, 0.07, 0.1);
    // Entablature all round, with its soffit over the colonnade.
    sweep(lot, true, [[-RECESS, Y.order], [0.05, Y.order], [0.05, 27.25], [0.12, 27.28], [0.12, 27.95], [0.26, 28.1], [0.26, 28.2], [0.05, 28.25], [0.05, 29.45], [0.25, 29.6], [0.25, 29.95],
      [0.42, 30], [0.42, 30.3], [1.4, 30.35], [1.4, 30.65], [1.65, 31], [1.65, 31.12], [-0.35, Y.attic]]);
    // Attic with a coping, set back a little from the wall below.
    sweep(lot, true, [[-0.35, Y.attic], [-0.1, Y.attic], [-0.1, 32], [-0.35, 32.15], [-0.35, 36.55], [-0.02, 36.75], [-0.02, 37.15], [0.12, 37.35], [0.12, Y.top], [-0.95, Y.top], [-0.95, 36.8]]);
    lot.forEach((p, i) => {
      const f = straight(p, lot[(i + 1) % lot.length]);
      if (f.len < 5 || i === 4) return;
      for (let k = 0, n = Math.round(f.len / 0.52); k < n; k++) box2(f, ((k + 0.5) * f.len) / n, 0.36, 29.8, 0.27, 0.28, 0.26);
      for (let k = 0, n = Math.round(f.len / 1.3); k < n; k++) box2(f, ((k + 0.5) * f.len) / n, 0.9, 30.24, 0.42, 0.24, 0.9);
      // Sunk attic panels between flat strips.
      for (let k = 0, n = Math.max(1, Math.round(f.len / 8.6)); k < n; k++) for (const [y, h] of [[32.75, 0.12], [36.05, 0.12]])
        box2(f, ((k + 0.5) * f.len) / n, -0.32, y, f.len / n - 1.4, h, 0.16);
      for (let k = 0, n = Math.max(1, Math.round(f.len / 8.6)); k <= n; k++) box2(f, Math.min(f.len - 0.5, Math.max(0.5, (k * f.len) / n)), -0.3, 34.4, 0.95, 4.5, 0.3);
    });
    // Round-topped blocks with great shields at the corners, smaller within.
    for (const x of [38.6, -38.6]) {
      crest(x, 0.35, 3.75, 37.2, 2.1);
      shields.push([x, 34.9, 0.42, 0, 1.18]);
    }
    for (const x of [13.2, -13.2]) shields.push([x, 34.3, -0.1, 0, 0.92]);
    // Name tablet on scrolled brackets, below the clock.
    box("plain", 0, 34.25, 0.05, 19.4, 5.95, 1.5);
    box("plain", 0, 36.95, 0.25, 20.2, 0.45, 2.1);
    box("plain", 0, 36.6, 0.2, 19.8, 0.25, 1.8);
    for (const y of [33.15, 35.75]) box("plain", 0, y, 0.82, 13.6, 0.14, 0.14);
    for (const x of [6.8, -6.8]) box("plain", x, 34.45, 0.82, 0.14, 2.7, 0.14);
    for (const x of [8.3, -8.3]) for (const [y, h, z] of [[35.9, 0.9, 1.05], [34.9, 1.2, 0.92], [33.7, 1.3, 0.85]]) box("plain", x, y, z, 1.2, h, 0.5);
    letter(south(0.8, 0, -1), 0, 0.03, 34.45, 12.6, 1.55, 0);
    pediment();
    const D = straight([0, CLOCK.z], [-1, CLOCK.z]);
    put("dial", [P(D, -2, 0, 37.9), P(D, -2, 0, 41.9), P(D, 2, 0, 41.9), P(D, 2, 0, 37.9)], [[0.5, 0], [0.5, 0.5], [0, 0.5], [0, 0]]);

    // Hipped copper roof with standing seams, up to the surveyed ridge.
    const eave = [[44, -2], [-44, -2], [-44, -85.4], [44, -85.4]], ridge = [[29, -17], [-29, -17], [-29, -70.4], [29, -70.4]];
    eave.forEach((a, i) => {
      const b = eave[(i + 1) % 4], c = ridge[(i + 1) % 4], d = ridge[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.75;
      quad("copper", [a[0], 37, a[1]], [d[0], ROOF - 0.5, d[1]], [c[0], ROOF - 0.5, c[1]], [b[0], 37, b[1]], [[0, 0], [20, 1], [l - 20, 1], [l, 0]]);
    });
    sweep(ridge, true, [[-0.4, ROOF - 0.6], [0.25, ROOF - 0.6], [0.25, ROOF - 0.15], [0, ROOF], [-0.4, ROOF]], "copper");
    poly("copper", ridge, ROOF - 0.35, 0.75);
    poly("roof", lot, 36.85);
    // Copper cresting along the front eave.
    for (let x = -42; x <= 42; x += 1.05) if (Math.abs(x) > 10.5 && Math.abs(Math.abs(x) - 38.6) > 4) box("copper", x, 37.82, -0.45, 0.42, 0.46, 0.3);
  }
  // A block whose head is a shallow arc.
  function crest(x, z, half, y, rise) {
    const n = 12, r = (half * half + rise * rise) / (2 * rise), top = (u) => y + rise - r + Math.sqrt(r * r - u * u);
    for (let i = 0; i < n; i++) {
      const a = -half + (2 * half * i) / n, b = a + (2 * half) / n;
      quad("plain", [x + a, Y.attic, z], [x + b, Y.attic, z], [x + b, top(b), z], [x + a, top(a), z]);
      quad("plain", [x + b, Y.attic, z - 1.6], [x + a, Y.attic, z - 1.6], [x + a, top(a), z - 1.6], [x + b, top(b), z - 1.6]);
      quad("plain", [x + a, top(a), z + 0.3], [x + b, top(b), z + 0.3], [x + b, top(b) + 0.35, z + 0.3], [x + a, top(a) + 0.35, z + 0.3]);
      quad("plain", [x + a, top(a) + 0.35, z + 0.3], [x + b, top(b) + 0.35, z + 0.3], [x + b, top(b) + 0.35, z - 1.8], [x + a, top(a) + 0.35, z - 1.8]);
      quad("plain", [x + a, top(a), z], [x + b, top(b), z], [x + b, top(b), z + 0.3], [x + a, top(a), z + 0.3]);
    }
    for (const d of [-1, 1]) both("plain", [x + d * half, Y.attic, z], [x + d * half, y, z], [x + d * half, y, z - 1.6], [x + d * half, Y.attic, z - 1.6]);
  }
  // The broken segmental pediment that the figures recline on.
  function pediment() {
    const at = (x) => 31.4 + Math.sqrt(125.44 - x * x), n = 26;
    for (let i = 0; i < n; i++) {
      const a = -9.6 + (19.2 * i) / n, b = a + 19.2 / n, y = Math.min(at(a), at(b));
      quad("plain", [a, 37, 0.35], [b, 37, 0.35], [b, at(b), 0.35], [a, at(a), 0.35]);
      if (Math.abs((a + b) / 2) < 3) continue;
      const rows = [[-0.75, 0.35], [-0.7, 0.7], [-0.42, 0.75], [-0.36, 1.15], [0, 1.35], [0.02, -1.5]];
      for (let k = 1; k < rows.length; k++) {
        const [p, q] = rows[k - 1], [r, s] = rows[k];
        quad("plain", [a, at(a) + p, q], [b, at(b) + p, q], [b, at(b) + r, s], [a, at(a) + r, s]);
      }
      quad("plain", [b, 37, -1.5], [a, 37, -1.5], [a, at(a), -1.5], [b, at(b), -1.5]);
      if (y) box("plain", (a + b) / 2, (at(a) + at(b)) / 2 - 0.55, 0.85, 0.3, 0.22, 0.35);
    }
  }

  // The street-level front under the terrace, and the drive on top of it.
  function terrace() {
    const C = [-46.3, 6.2], R = 11, bend = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * (Math.PI / 2);
      return [C[0] - Math.sin(a) * R, C[1] + Math.cos(a) * R];
    });
    const E = 62, NORTH = -100, FAR = -203.4, west = straight(bend.at(-1), [bend.at(-1)[0], NORTH]);
    const sw = south(FRONT, -12.4, -46.3), se = south(FRONT, 49.6, 12.4);
    const curve = { len: (R * Math.PI) / 2, normal: (u) => [-Math.sin(u / R), Math.cos(u / R)],
      at: (u, off) => [C[0] - Math.sin(u / R) * (R + off), C[1] + Math.cos(u / R) * (R + off)],
      cuts: (a, b) => { const n = Math.max(1, Math.ceil((b - a) / 0.9)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); } };
    let shop = 3;
    // An olive-painted shopfront: glazed bays, panelled fascia, red awning.
    function store(f, a, b, n, awning, name) {
      const w = (b - a) / n, HEAD = 4.05, TOP = 5.65, back = -0.3;
      for (let i = 0; i < n; i++) {
        opening(f, a + i * w, a + (i + 1) * w, 0, HEAD, { c: a + (i + 0.5) * w, w: w - 0.3, sill: 0.7, head: HEAD - 0.2, mat: "metal", row: 3, off: back, deep: 0.16 });
        const [x, , z] = P(f, a + (i + 0.5) * w, back + 0.04, 0);
        box("metal", x, 0.36, z, w - 0.6, 0.42, 0.08, spin(f, a));
        for (const e of [0.25, 0.75]) { const [p, , q] = P(f, a + (i + e) * w, back + 0.05, 0); box("metal", p, 4.95, q, w / 2 - 0.35, 0.85, 0.1, spin(f, a)); }
      }
      wall(f, a, b, HEAD, TOP, "metal", back);
      for (const [y, o, h] of [[HEAD + 0.2, 0.1, 0.16], [5.6, 0.18, 0.2]]) { const [x, , z] = P(f, (a + b) / 2, back + o, 0); box("metal", x, y, z, b - a, h, 0.36, spin(f, a)); }
      for (const [u, e] of [[a, 0], [b, 1]]) quad("base", P(f, u, e ? back : 0, 0), P(f, u, e ? back : 0, TOP), P(f, u, e ? 0 : back, TOP), P(f, u, e ? 0 : back, 0));
      quad("base", P(f, a, back, TOP), P(f, a, 0, TOP), P(f, b, 0, TOP), P(f, b, back, TOP));
      if (!awning) return;
      const y = 4.75, o = 1.35, low = 3.75;
      both("awning", P(f, a + 0.1, 0, y), P(f, a + 0.1, o, low), P(f, b - 0.1, o, low), P(f, b - 0.1, 0, y));
      both("awning", P(f, a + 0.1, o, low - 0.3), P(f, a + 0.1, o, low), P(f, b - 0.1, o, low), P(f, b - 0.1, o, low - 0.3));
      for (const u of [a + 0.1, b - 0.1]) both("awning", P(f, u, 0, y), P(f, u, o, low), P(f, u, 0, low), P(f, u, 0, low));
      letter(f, (a + b) / 2, o + 0.02, low - 0.15, 4.2, 0.26, name, 1);
    }
    // Stone between the shops, over them, and a side door to the station.
    function run(f, parts) {
      let u = 0;
      const stone = (to) => { wall(f, u, to, 0, 7, "base"); u = to; };
      for (const [a, b, n, name] of parts) {
        stone(a);
        if (n) {
          store(f, a, b, n, name !== undefined, name);
          wall(f, a, b, 5.65, 7, "base");
        } else pierced(f, a, b, 0, 7, { c: (a + b) / 2, w: 2.5, sill: 0.02, head: 3.6, kind: 2 + (shop++ % 3) * 0.1, deep: 0.5, face: "base" });
        u = b;
      }
      stone(f.len);
    }
    run(sw, [[1.6, 13.4, 3, 3], [15.2, 19.2, 0], [21, 32.4, 3, 5]]);
    run(se, [[1.6, 13.2, 3, 6], [15.2, 19.2, 0], [21.6, 35, 3, 4]]);
    for (const [f, u] of [[sw, 17.2], [se, 17.2]]) { // pedimented door cases
      const [x, , z] = P(f, u, 0.15, 0);
      box("base", x, 4, z, 4, 0.5, 0.6); box("base", x, 4.45, z, 3, 0.4, 0.5);
      for (const d of [-1.65, 1.65]) box("base", x + d, 1.9, z, 0.5, 3.8, 0.4);
    }
    // Vanderbilt Avenue: a long run of windows and service doors in granite.
    const bays = Math.floor(west.len / 8.8), step = west.len / bays;
    run(west, Array.from({ length: bays }, (_, i) => [i * step + 1.3, (i + 1) * step - 1.3, 2]));
    // Beyond the building the drive falls to 45th Street.
    const x0 = bend.at(-1)[0], fall = (z) => Math.max(0, 7 * (1 - (NORTH - 25 - z) / (NORTH - 25 - FAR))), high = (z) => Math.min(7, fall(z));
    const zs = [NORTH, -125, -145, -165, -185, FAR];
    for (let i = 1; i < zs.length; i++) {
      const a = zs[i - 1], b = zs[i], p = high(a), q = high(b);
      quad("base", [x0, 0, a], [x0, p + 1.1, a], [x0, q + 1.1, b], [x0, 0, b], [[0, 0], [0, (p + 1.1) / 3.6], [(b - a) / 4.8, (q + 1.1) / 3.6], [(b - a) / 4.8, 0]]);
      quad("base", [x0 + 0.45, q, b], [x0 + 0.45, q + 1.1, b], [x0 + 0.45, p + 1.1, a], [x0 + 0.45, p, a]);
      quad("base", [x0, p + 1.1, a], [x0 + 0.45, p + 1.1, a], [x0 + 0.45, q + 1.1, b], [x0, q + 1.1, b]);
      quad("asphalt", [x0 + 0.45, p, a], [-45.4, p, a], [-45.4, q, b], [x0 + 0.45, q, b]);
    }
    // The rounded corner: doors to the station under a lamplit marquee.
    for (let i = 0, n = 5, w = curve.len / n; i < n; i++) {
      const a = i * w, b = a + w, chord = straight(curve.at(a, 0), curve.at(b, 0));
      pierced(chord, 0, chord.len, 0, 5.2, { c: chord.len / 2, w: chord.len - 0.7, sill: 0.02, head: 4.3, kind: 2 + i * 0.13, deep: 0.35, face: "metal", mat: "metal" });
    }
    wall(curve, 0, curve.len, 5.2, 7, "base");
    const rim = [[0, 4.95], [3.1, 4.7], [3.1, 5.12], [2.9, 5.2], [0, 5.45]];
    for (let i = 0; i < 18; i++) for (let k = 1; k < rim.length; k++) {
      const a = (i * curve.len) / 18, b = a + curve.len / 18;
      quad("metal", P(curve, a, ...rim[k - 1]), P(curve, a, ...rim[k]), P(curve, b, ...rim[k]), P(curve, b, ...rim[k - 1]));
    }
    for (const u of [0, curve.len]) both("metal", P(curve, u, 0, 4.95), P(curve, u, 0, 5.45), P(curve, u, 2.9, 5.2), P(curve, u, 3.1, 4.7));
    for (let u = 0.15; u < curve.len; u += 0.3) {
      const [x, , z] = P(curve, u, 3.13, 0);
      box("glow", x, 4.8, z, 0.09, 0.09, 0.09);
      for (const o of [0.8, 1.9]) if ((u * 10) % 2 < 1) { const [p, , q] = P(curve, u, o, 0); box("glow", p, 4.87 - o * 0.08, q, 0.13, 0.06, 0.13); }
    }

    // Depew Place slips out beneath the terrace through a broad low arch.
    box("base", 60.8, 3.5, FRONT - 1.3, 2.4, 7, 2.6);
    for (let i = 0; i < 12; i++) {
      const a = 49.6 + (i * 10) / 12, b = a + 10 / 12, y = (x) => 4.7 + 0.9 * (1 - ((x - 54.6) / 5) ** 2);
      quad("base", [a, y(a), FRONT], [b, y(b), FRONT], [b, 7, FRONT], [a, 7, FRONT], [[a / 4.8, y(a) / 3.6], [b / 4.8, y(b) / 3.6], [b / 4.8, 7 / 3.6], [a / 4.8, 7 / 3.6]]);
      quad("base", [a, y(a), FRONT - 1.2], [b, y(b), FRONT - 1.2], [b, y(b), FRONT], [a, y(a), FRONT]);
    }
    wall(straight([49.6, FAR], [49.6, FRONT]), 0, FRONT - FAR, 0, 6.3, "base");
    for (let z = 8; z > FAR; z -= 9) { box("metal", 61, 3.1, z, 0.5, 6.2, 0.5); box("metal", 55.4, 6.3, z, 11.6, 0.7, 0.35); }
    quad("metal", [49.6, 6.65, FAR], [E, 6.65, FAR], [E, 6.65, FRONT], [49.6, 6.65, FRONT]);
    wall(straight([E, FAR], [E, FRONT]), 0, FRONT - FAR, 6, 7, "metal");
    // Upper surface: pavement by the building, then the drive.
    poly("walk", [[E, FRONT], ...bend, [x0, NORTH], [-45.4, NORTH], [-45.4, 0], [45, 0], [45, FAR], [E, FAR]], Y.deck);
    const drive = (points) => poly("asphalt", points, Y.deck + 0.012);
    drive([[57.6, 5], [-46, 5], [-46, NORTH], [-56.4, NORTH], [-56.4, 6.2], [-53.6, 13], [-47, 15.6], [57.6, 15.6]]);
    drive([[57.6, 5], [57.6, FAR], [48.6, FAR], [48.6, 5]]);
    for (const [x, z, w, d] of [[24, 4.35, 38, 0.4], [-24, 4.35, 38, 0.4]]) box("base", x, Y.deck + 0.5, z, w, 1, d);
    // Cornice and balustrade, stopping where the viaduct comes in.
    const mould = [[0, 6.15], [0.14, 6.2], [0.14, 6.5], [0.42, 6.7], [0.42, 6.95], [-0.5, 7.02]], lines = [[[E, FAR], [E, FRONT], [WIDE + 0.6, FRONT]], [[-WIDE - 0.6, FRONT], ...bend, [x0, NORTH]]];
    for (const path of lines) {
      sweep(path, false, mould, "plain");
      sweep(path, false, [[0.12, 7], [0.12, 7.28], [-0.3, 7.3]], "plain");
      sweep(path, false, [[-0.3, 7.92], [0.1, 7.92], [0.16, 8], [0.16, 8.12], [-0.3, 8.14], [-0.3, 7.92]], "plain");
    }
    for (const f of [south(FRONT, E, WIDE + 1), sw, curve, west]) {
      const n = Math.max(1, Math.round(f.len / 4.3)), w = f.len / n;
      for (let i = 0; i <= n; i++) { const [x, , z] = P(f, i * w, -0.08, 0); box("plain", x, 7.6, z, 0.95, 1.22, 0.56, spin(f, i * w)); }
      for (let i = 0; i < n; i++) for (let k = 1; k <= 8; k++) posts.push([...P(f, i * w + 0.42 + ((w - 0.84) * k) / 9, -0.08, 7.28), 0]);
    }
    box("base", -54.1, 7.9, 14, 1.7, 1.75, 1.7, -Math.PI / 4);
    // Commodore Vanderbilt's granite pedestal, before the middle window.
    for (const [y, w, h] of [[0.25, 2.5, 0.5], [0.65, 2, 0.3], [1.65, 1.55, 1.75], [2.62, 1.85, 0.25]]) box("base", 0, Y.deck + y, 1.9, w, h, w);
    for (const [x, z] of [[-44, 16.4], [-28, 16.4], [28, 16.4], [46, 16.4], [-56.6, -8], [-56.6, -36], [-56.6, -64], [-56.6, -92]]) lamp(x, 8.2, z);
    // The main doors, in the shade of the first span.
    const inner = south(FRONT - 1.4, WIDE + 0.4, -WIDE - 0.4), third = inner.len / 3;
    for (let i = 0; i < 3; i++) pierced(inner, i * third, (i + 1) * third, 0, 6.6, { c: (i + 0.5) * third, w: 5.1, sill: 0.02, head: 5.35, arch: 1, kind: 2 + i * 0.21, deep: 0.45, face: "base", mat: "metal" });
    for (const d of [-1, 1]) {
      const f = straight([d * 10.9, FRONT + 0.9], [d * 10.9 - 1, FRONT + 0.9]);
      box("base", d * 10.95, 3.5, FRONT - 0.3, 3.2, 7, 2.4);
      box("base", d * 10.95, 0.45, FRONT - 0.2, 3.5, 0.9, 2.7);
      box("plain", d * 10.95, 6.75, FRONT - 0.2, 3.6, 0.5, 2.8);
      box("plain", d * 10.95, 7.6, FRONT - 0.2, 2.9, 1.25, 2.2);
      lamp(d * 10.95, 8.2, FRONT - 0.2);
      for (let i = 0; i < 3; i++) box("glow", d * 5 - d * i * 2.1, 6.05, FRONT + 3 + i * 1.4, 0.16, 0.1, 1.9);
      if (f) box("bronze", d * 10.95, 2.1, FRONT + 0.93, 0.8, 0.55, 0.05);
    }
  }
  // Cast-iron post with a pair of lanterns.
  function lamp(x, y, z) {
    for (const [h, w, up] of [[0.5, 0.52, 0.25], [0.3, 0.38, 0.6], [2.9, 0.15, 2.1], [0.16, 0.3, 1.5], [0.18, 0.28, 3.5]]) {
      box("iron", x, y + up, z, w, h, w);
      box("iron", x, y + up, z, w, h, w, Math.PI / 4);
    }
    box("iron", x, y + 3.55, z, 1.15, 0.09, 0.09);
    for (const d of [-0.55, 0.55]) {
      box("iron", x + d, y + 3.68, z, 0.24, 0.14, 0.24);
      box("glow", x + d, y + 4, z, 0.27, 0.48, 0.27);
      box("iron", x + d, y + 4.3, z, 0.4, 0.09, 0.4);
      box("iron", x + d, y + 4.42, z, 0.2, 0.16, 0.2);
    }
  }

  function viaduct() {
    const sides = [[1, (a, b) => straight([WIDE, a], [WIDE, b]), (f, s) => s], [-1, (a, b) => straight([-WIDE, b], [-WIDE, a])]];
    SPANS.forEach((span, index) => {
      const [a, b] = span, n = index === 1 ? 40 : 28, len = b - a;
      for (const [d, make] of sides) {
        const f = make(a, b), s = (u) => (d > 0 ? a + u : b - u), Q = (u, off, y) => P(f, u, off, y);
        // One course following the arch between two heights.
        const course = (lo, hi, off0, off1 = off0, mat = "metal") => {
          for (let i = 0; i < n; i++) {
            const p = (i * len) / n, q = ((i + 1) * len) / n;
            quad(mat, Q(p, off0, lo(s(p))), Q(p, off1, hi(s(p))), Q(q, off1, hi(s(q))), Q(q, off0, lo(s(q))));
          }
        };
        const arch = (e) => (z) => soffit(span, z) + e, road = (e) => (z) => deck(z) + e;
        course(arch(0), arch(0), -0.5, 0.3);
        course(arch(0), arch(0.12), 0.3);
        course(arch(0.12), arch(0.12), 0.3, 0.12);
        course(arch(0.12), arch(0.78), 0.12);
        course(arch(0.78), arch(0.78), 0.12, 0.26);
        course(arch(0.78), arch(0.9), 0.26);
        course(arch(0.9), arch(0.9), 0.26, -0.1);
        course((z) => Math.min(deck(z) - 0.45, soffit(span, z) + 0.9), road(-0.42), -0.1);
        course(road(-0.42), road(-0.36), -0.1, 0.22);
        course(road(-0.36), road(-0.1), 0.22, 0.3);
        course(road(-0.1), road(0.06), 0.3, 0.5);
        course(road(0.06), road(0.16), 0.5, 0.5);
        course(road(0.16), road(0.18), 0.5, -0.6);
        // Stiffeners with rivets, and rivets along both edges of the rib.
        for (let u = 0.75; u < len; u += 1.62) {
          const lo = soffit(span, s(u)) + 0.9, hi = deck(s(u)) - 0.42;
          if (hi - lo < 0.25) continue;
          const [x, , z] = Q(u, -0.04, 0);
          box("metal", x, (lo + hi) / 2, z, 0.14, hi - lo, 0.26);
          for (let y = lo + 0.12; y < hi; y += 0.3) for (const e of [-0.17, 0.17]) rivet(f, u + e, -0.1, y);
        }
        for (let u = 0.2; u < len; u += 0.42) for (const e of [0.2, 0.7]) rivet(f, u, 0.12, soffit(span, s(u)) + e);
        // Railing between posts.
        for (let u = 0, k = Math.round(len / 2.6), w = len / k, i = 0; i < k; i++, u += w) {
          const p = deck(s(u)) + 0.16, q = deck(s(u + w)) + 0.16;
          quad("rail", Q(u, 0.05, p), Q(u, 0.05, p + 1.12), Q(u + w, 0.05, q + 1.12), Q(u + w, 0.05, q));
          quad("metal", Q(u, 0.13, p + 1.12), Q(u, -0.05, p + 1.16), Q(u + w, -0.05, q + 1.16), Q(u + w, 0.13, q + 1.12));
          const [x, , z] = Q(u, 0.05, 0);
          box("metal", x, p + 0.62, z, 0.2, 1.26, 0.2);
        }
        // Raised lettering on the rib, and a tablet over the crown.
        const text = index ? 2 : 1, wide = index === 1 ? 15 : 13, mid = len / 2;
        if (index !== 2) for (let i = 0; i < 16; i++) {
          const p = mid - wide / 2 + (i * wide) / 16, q = p + wide / 16, v = 1 - (text + 1) / 16, y = (u, e) => soffit(span, s(u)) + e;
          quad("letters", Q(p, 0.13, y(p, 0.16)), Q(p, 0.13, y(p, 0.74)), Q(q, 0.13, y(q, 0.74)), Q(q, 0.13, y(q, 0.16)),
            [[0.86 - (i / 16) * 0.72, v], [0.86 - (i / 16) * 0.72, v + 0.0625], [0.86 - ((i + 1) / 16) * 0.72, v + 0.0625], [0.86 - ((i + 1) / 16) * 0.72, v]]);
        }
        // Cast shoes where the rib meets the stone.
        for (const [u, e] of [[0.35, 0], [len - 0.35, 1]]) {
          const [x, , z] = Q(u, 0.18, 0), y = soffit(span, s(u));
          box("metal", x, y + 0.35, z, 0.75, 1.25, 0.7);
          box("metal", x, y - 0.4, z, 0.5, 0.4, 0.5);
          if (e < 0) rivet(f, u, 0.5, y);
        }
      }
      // Underside: plate, floor beams, and the ribs side by side.
      for (let i = 0; i < n; i++) {
        const p = a + (i * len) / n, q = p + len / n, yp = deck(p), yq = deck(q);
        quad("metal", [-WIDE, yp - 0.75, p], [WIDE, yp - 0.75, p], [WIDE, yq - 0.75, q], [-WIDE, yq - 0.75, q]);
        quad("asphalt", [WIDE - 0.9, yp + 0.03, p], [-WIDE + 0.9, yp + 0.03, p], [-WIDE + 0.9, yq + 0.03, q], [WIDE - 0.9, yq + 0.03, q].map((v) => v), flat);
        if (index !== 1) for (const x of [-6.1, -3.05, 0, 3.05, 6.1]) {
          both("metal", [x, soffit(span, p) + 0.1, p], [x, yp - 0.75, p], [x, yq - 0.75, q], [x, soffit(span, q) + 0.1, q]);
          quad("metal", [x - 0.25, soffit(span, p) + 0.1, p], [x + 0.25, soffit(span, p) + 0.1, p], [x + 0.25, soffit(span, q) + 0.1, q], [x - 0.25, soffit(span, q) + 0.1, q]);
        }
      }
      if (index !== 1) for (let z = a + 1.4; z < b; z += 2.8) box("metal", 0, deck(z) - 0.95, z, WIDE * 2 - 0.5, 0.45, 0.22);
    });
    // The restaurant that fills the middle span: glass between iron pilasters.
    const [a, b] = SPANS[1], bays = 15, w = (b - a) / bays;
    for (const [d, make] of sides) {
      const f = make(a, b), s = (u) => (d > 0 ? a + u : b - u), off = -0.75, dir = [0, d];
      for (let i = 0; i < bays; i++) {
        const p = i * w, q = p + w, y = (u) => soffit(SPANS[1], s(u)) + 0.1, room = [w, 5, 40 + (i % 5) * 3, 0.45];
        put("shop", [P(f, p, off, 0.45), P(f, p, off, y(p)), P(f, q, off, y(q)), P(f, q, off, 0.45)], [[0, 0], [0, y(p) - 0.45], [w, y(q) - 0.45], [w, 0]], room, dir);
        const [x, , z] = P(f, p, off + 0.12, 0);
        if (i) box("metal", x, y(p) / 2, z, i % 3 ? 0.16 : 1.05, y(p), i % 3 ? 0.24 : 0.36, Math.PI / 2);
        if (i && !(i % 3)) for (const [m, e] of [[0.62, 0.05], [0.4, 0.1]]) { const [v, , t] = P(f, p, off + 0.3 + e, 0); box("metal", v, y(p) * 0.62, t, m, m, 0.1, Math.PI / 2); box("metal", v, y(p) * 0.62, t, m, m, 0.1 + 0.02, Math.PI / 2 ); }
      }
      wall(f, 0, f.len, 0, 0.45, "base", off + 0.06);
    }
    // Granite piers: a bold middle block with a carved frieze, and a lamp.
    for (const [p, q] of [[45, 51.5], [100, 107]]) {
      const m = (p + q) / 2, h = deck(m), half = WIDE + 0.55, block = (x, z0, z1, grow, mat, profile) => sweep([[x + grow, z0], [x + grow, z1], [-x - grow, z1], [-x - grow, z0]], true, profile, mat);
      block(half, p, q, 0, "base", [[0.25, 0], [0.25, 0.9], [0, 1], [0, h - 0.3]]);
      block(half, p, q, 0, "plain", [[0, h - 0.3], [0.2, h - 0.2], [0.25, h + 0.05], [0, h + 0.12]]);
      block(half, p, q, 0, "base", [[0, h + 0.12], [0, h + 1.15], [0.1, h + 1.2], [0.1, h + 1.35], [-1, h + 1.4]]);
      for (const d of [-1, 1]) {
        const x = d * (half + 0.45), t = (q - p) * 0.56;
        box("base", x, (h + 1.5) / 2, m, 1.5, h + 1.5, t);
        box("plain", x, h + 1.6, m, 1.9, 0.3, t + 0.4);
        box("base", x, 0.5, m, 1.9, 1, t + 0.4);
        const f = straight([d * (half + 1.24), m - (d * t) / 2], [d * (half + 1.24), m + (d * t) / 2]);
        wall(f, 0.15, t - 0.15, h - 1.35, h - 0.55, "leaf");
        for (const e of [-0.44, -1.45]) box("plain", x, h + e, m, 1.75, 0.16, t + 0.2);
        lamp(d * half, h + 1.75, m);
        // Solid parapet over the pier hides the road's edge.
      }
      quad("asphalt", [WIDE - 0.9, h + 1.41, p], [WIDE - 0.9, h + 1.41, p], [WIDE - 0.9, h + 1.41, q], [WIDE - 0.9, h + 1.41, q]);
    }
    // Stone ramp from 40th Street, falling to grade between parapets.
    const [top, end] = [135, 185.6], x = WIDE + 0.4;
    for (let i = 0, n = 10; i < n; i++) {
      const p = top + ((end - top) * i) / n, q = p + (end - top) / n, yp = deck(p), yq = deck(q);
      for (const d of [1, -1]) {
        const [m, k, ym, yk] = d > 0 ? [p, q, yp, yq] : [q, p, yq, yp], uv = (z, y) => [(-d * z) / 4.8, y / 3.6];
        quad("base", [d * x, 0, m], [d * x, ym + 1.05, m], [d * x, yk + 1.05, k], [d * x, 0, k], [uv(m, 0), uv(m, ym + 1.05), uv(k, yk + 1.05), uv(k, 0)]);
        quad("base", [d * (x - 0.5), yk, k], [d * (x - 0.5), yk + 1.05, k], [d * (x - 0.5), ym + 1.05, m], [d * (x - 0.5), ym, m]);
        quad("plain", [d * (x + 0.1), ym + 1.05, m], [d * (x - 0.6), ym + 1.05, m], [d * (x - 0.6), yk + 1.05, k], [d * (x + 0.1), yk + 1.05, k]);
        quad("plain", [d * (x + 0.1), ym + 0.8, m], [d * (x + 0.1), ym + 1.05, m], [d * (x + 0.1), yk + 1.05, k], [d * (x + 0.1), yk + 0.8, k]);
      }
      quad("asphalt", [x - 0.5, yp + 0.03, p], [0.5 - x, yp + 0.03, p], [0.5 - x, yq + 0.03, q], [x - 0.5, yq + 0.03, q]);
    }
    wall(south(top, -x, x), 0, 2 * x, 0, 5.9, "base");
    for (const d of [-1, 1]) {
      box("base", d * (x + 0.1), 3.6, top + 0.9, 1.6, 7.2, 1.9);
      box("plain", d * (x + 0.1), 7.3, top + 0.9, 1.9, 0.3, 2.2);
      box("base", d * x, 0.7, end, 1.1, 1.4, 1.1);
      lamp(d * (x + 0.1), 7.45, top + 0.9);
    }
    function rivet(f, u, off, y) {
      const r = 0.035, c = P(f, u, off + 0.03, y);
      quad("metal", P(f, u - r, off, y - r), P(f, u - r, off, y + r), c, c);
      quad("metal", P(f, u - r, off, y + r), P(f, u + r, off, y + r), c, c);
      quad("metal", P(f, u + r, off, y + r), P(f, u + r, off, y - r), c, c);
      quad("metal", P(f, u + r, off, y - r), P(f, u - r, off, y - r), c, c);
    }
  }
  // Pavement along 42nd Street and Vanderbilt Avenue with granite kerbs.
  function ground() {
    const y = 0.06, edge = [[49.4, KERB], [-56.6, KERB], [-59.4, 23.2], [-60.7, 20.4], [-61.1, 0], [-62.7, -90], [-62.9, -200]];
    poly("walk", [...edge, [-57, -200], [-57, 5], [-46, FRONT - 1.5], [49.4, FRONT - 1.5]], y);
    sweep(edge, false, [[0, 0], [0, y + 0.005], [-0.18, y + 0.01]], "plain");
    // Steel bollards along the kerb, as on the street today.
    for (let x = -52; x < 48; x += 2.6) if (Math.abs(Math.abs(x) - 13) > 1.4) {
      for (const t of [0, Math.PI / 4]) box("iron", x, 0.5, KERB - 0.75, 0.26, 0.94, 0.26, t);
      box("bronze", x, 0.99, KERB - 0.75, 0.24, 0.05, 0.24, Math.PI / 4);
    }
  }
}
// Fluted shaft with its base and capital, 15.2 m tall and 1.8 m thick.
export function columnShape() {
  const H = Y.order - Y.base, pos = [], normal = [], index = [], flutes = 20, per = 3, around = flutes * per;
  const loop = (n, y, r) => { const at = pos.length / 3; for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * Math.PI, q = r(i); pos.push(Math.sin(a) * q, y, Math.cos(a) * q); normal.push(Math.sin(a), 0, Math.cos(a)); } return at; };
  const skin = (n, a, b) => { for (let i = 0; i < n; i++) index.push(a + i, a + i + 1, b + i, b + i, a + i + 1, b + i + 1); };
  let last;
  for (const [y, r] of [[1.05, 0.9], [H * 0.36, 0.89], [H * 0.7, 0.82], [H - 1.15, 0.755]]) {
    const next = loop(around, y, (i) => r * (i % per ? 0.925 : 1));
    if (last !== undefined) skin(around, last, next);
    last = next;
  }
  for (const rows of [[[0.25, 1.12], [0.3, 1.18], [0.5, 1.18], [0.6, 1.08], [0.68, 1], [0.78, 1.06], [0.92, 1.04], [1.05, 0.9]],
    [[H - 1.15, 0.755], [H - 1.1, 0.83], [H - 1, 0.83], [H - 0.95, 0.77], [H - 0.72, 0.77], [H - 0.6, 0.9], [H - 0.38, 1.06], [H - 0.32, 1.06]]]) {
    last = undefined;
    for (const [y, r] of rows) { const next = loop(20, y, () => r); if (last !== undefined) skin(20, last, next); last = next; }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return join([[g, [0, 0, 0], 0], [new T.BoxGeometry(2.3, 0.32, 2.2), [0, H - 0.16, 0], 0]]);
}
function balusterShape() {
  const rows = [[0, 0.09], [0.08, 0.09], [0.2, 0.115], [0.34, 0.06], [0.52, 0.055], [0.6, 0.09], [0.66, 0.09]];
  return new T.LatheGeometry(rows.map(([y, r]) => new T.Vector2(r, y)), 6);
}
function solid({ position, normal, index }) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(position, 3));
  g.setAttribute("normal", new T.BufferAttribute(normal, 3));
  g.setAttribute("uv", new T.BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}
// Merges indexed shapes, each moved and turned into place.
function join(parts) {
  const pos = [], normal = [], index = [];
  for (const [g, at, turn] of parts) {
    g.rotateY(turn).translate(...at);
    const base = pos.length / 3;
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) normal.push(v);
    for (const v of g.index.array) index.push(base + v);
  }
  return solid({ position: new Float32Array(pos), normal: new Float32Array(normal), index: new Uint32Array(index) });
}
// Carving happens in a worker so nobody's drive stutters; without one, here.
function sculptures() {
  if (typeof Worker === "undefined") return Promise.resolve(carve());
  return new Promise((done) => {
    const w = new Worker(new URL("./grand-central-figures.js", import.meta.url), { type: "module" });
    w.onmessage = ({ data }) => { w.terminate(); done(data); };
    w.onerror = () => { w.terminate(); done(carve()); };
  });
}
