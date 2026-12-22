import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";
import { sign } from "./facade-parts.js?v=row1";
import { INTERIOR, clock, shopClock } from "./shopfront.js?v=town1";
// Two glass towers, and the curtain wall they are made of.
//   One Bryant Park (2009), lot 1213537, and 620 Eighth Avenue (2007), 996686.
// `glazing()` at the top knows nothing about either: any tower can use it.

// ---------------------------------------------------------------- the glass
export const OFFICE = 0, CROWN = 1, DOUBLE = 2, STONE_HALL = 3, GARDEN_HALL = 4;
const SUN = new T.Vector3(-5, 4, 2).normalize();
const GLASS = /* glsl */ `
varying vec3 vAt, vOutward;
varying vec2 vPane;
varying vec4 vWall, vStorey;
varying vec2 vModule;
uniform float uClock;
uniform vec3 uSun;
${INTERIOR}
vec3 gGlow, gTilt;
float gRough, gPaint;
// A painted line of half-width w, never thinner than the pixel that shows it.
float rule(float d, float w, float blur) { return (1.0 - smoothstep(w - blur * 0.5, w + blur * 0.5 + 1e-4, d)) * min(1.0, w * 2.0 / max(blur, 1e-4) + 0.12); }
float smoothHash(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + 1.0), f.x), f.y);
}
// The same sunset the dome paints, with softer clouds.
vec3 skyward(vec3 p) {
  float a = max(dot(p, uSun), 0.0), up = max(0.0, p.y);
  vec3 c = mix(vec3(1.0, 0.49, 0.31), vec3(0.075, 0.23, 0.52), pow(up, 0.53));
  c += vec3(1.0, 0.62, 0.24) * pow(a, 14.0) * 0.63;
  vec2 sheet = p.xz / (up + 0.09) * 1.5;
  float cloud = smoothstep(0.5, 0.78, smoothHash(sheet) * 0.6 + smoothHash(sheet * 2.7 + 5.0) * 0.4) * smoothstep(0.02, 0.2, p.y);
  return mix(c, mix(vec3(0.72, 0.47, 0.48), vec3(1.4, 0.8, 0.45), pow(a, 2.5)), cloud * 0.6);
}
// What stands across the way: two ranks of buildings at true distances, so
// the mirrored city slides over the panes as you move and thins out higher up.
vec3 mirrored(vec3 at, vec3 r, vec3 outward, float seed) {
  vec2 o = normalize(outward.xz), side = vec2(o.y, -o.x);
  float ahead = max(dot(r.xz, o), 0.02);
  vec3 haze = vec3(1.0, 0.62, 0.48) * 0.8;
  for (int k = 0; k < 2; k++) {
    float far = k == 0 ? 31.0 : 120.0, t = far / ahead;
    vec3 hit = at + r * t;
    float wide = k == 0 ? 23.0 : 41.0, a = dot(hit.xz, side), lot = floor(a / wide), id = h2(vec2(lot, seed + float(k) * 7.0));
    float tall = k == 0 ? 16.0 + 70.0 * id * id : 45.0 + 150.0 * id * id;
    if (hit.y > tall || hit.y < 0.0) continue;
    vec3 wall = mix(vec3(0.30, 0.21, 0.15), vec3(0.34, 0.35, 0.37), h1(id * 9.0 + 2.0)) * (0.45 + 0.5 * h1(id * 5.0));
    wall *= 0.55 + 1.5 * max(0.0, dot(-o, normalize(uSun.xz))) * smoothstep(8.0, 60.0, hit.y);
    vec2 g = vec2(a / 3.1, hit.y / 3.7), w = fwidth(g), f = fract(g), n = floor(g);
    float seen = 1.0 - smoothstep(0.35, 0.9, max(w.x, w.y));
    float hole = mix(0.4, step(0.28, f.x) * step(f.x, 0.80) * step(0.25, f.y) * step(f.y, 0.82), seen);
    vec3 pane = mix(vec3(0.10, 0.13, 0.18), vec3(0.85, 0.58, 0.30), step(0.72, h2(n + id * 50.0)) * seen + 0.24 * (1.0 - seen));
    wall = mix(wall, pane, hole);
    return mix(wall, haze, 1.0 - exp(-t * t * 1.6e-6));
  }
  if (r.y < 0.0) return mix(vec3(0.075, 0.075, 0.085), haze, 1.0 - exp(-pow(at.y / max(-r.y, 0.02), 2.0) * 1.6e-6));
  return skyward(r);
}
// One office floor seen through the glass. q: metres along the wall and up
// from the floor; d: line of sight as (along, up, in).
vec3 office(vec2 q, vec3 d, float level, float seed, float tall, float lit, float detail, out float on) {
  const float BAY = 9.14;
  float cell = floor(q.x / BAY), key = h2(vec2(cell + seed * 3.0, level * 1.7 + seed)), own = step(0.62, key),
    top = tall - 1.0, style = h1(seed + 3.0);
  if (q.y > top) { on = 0.0; return vec3(0.13, 0.125, 0.12); }
  vec3 s = vec3(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y, max(d.z, 1e-3)), p = vec3(q, 0.0);
  float deep = own > 0.5 ? 4.6 : 8.5 + 4.0 * h2(vec2(level, seed)), wall = own > 0.5 ? ((s.x > 0.0 ? cell + 1.0 : cell) * BAY - q.x) / s.x : 1e5;
  vec3 end = vec3(wall, ((s.y > 0.0 ? top : 0.0) - q.y) / s.y, deep / s.z);
  float t = min(end.x, min(end.y, end.z));
  vec3 h = p + s * t, c;
  float zone = own > 0.5 ? cell : floor(h.x / BAY);
  on = step(h2(vec2(zone * 1.3 + 7.0, level + seed * 5.0)), lit * (0.55 + 0.9 * h2(vec2(level, seed + 2.0))));
  if (t == end.y && s.y > 0.0) {
    // Lines of light running into the building, or square troffers.
    vec2 g = style > 0.5 ? vec2(abs(fract(h.x / 3.05) - 0.5) * 3.05, abs(fract(h.z / 1.6) - 0.5) * 1.6) : vec2(abs(fract(h.x / 2.44) - 0.5) * 2.44, abs(fract(h.z / 2.44) - 0.5) * 2.44);
    float strip = style > 0.5 ? step(g.x, 0.075) * step(g.y, 0.68) : step(g.x, 0.3) * step(g.y, 0.3);
    c = vec3(0.52, 0.50, 0.46) + vec3(3.2, 2.7, 1.9) * mix(style > 0.5 ? 0.045 : 0.06, strip, detail);
  } else if (t == end.y) c = mix(vec3(0.13, 0.135, 0.15), vec3(0.20, 0.15, 0.11), h1(level + seed)) * (0.85 + 0.3 * detail * h2(floor(h.xz / 0.6)));
  else {
    float x = t == end.z ? h.x : h.z + 31.0, n = floor(x / 3.05), f = fract(x / 3.05) * 3.05, id = h2(vec2(n + seed, level));
    c = mix(vec3(0.66, 0.60, 0.50), id > 0.75 ? vec3(0.36, 0.20, 0.10) : vec3(0.55, 0.57, 0.58), 0.6);
    // Doors, pin-boards and shelving along the core.
    c = mix(c, id < 0.35 ? vec3(0.24, 0.15, 0.09) : vec3(0.16, 0.2, 0.26), detail * step(0.5, f) * step(f, id < 0.35 ? 1.45 : 2.5) * step(h.y, 2.15) * step(id < 0.35 ? 0.0 : 0.95, h.y));
  }
  c *= (0.62 + 0.4 * h.y / top) * (1.0 - 0.035 * h.z);
  // Structural columns a stride behind the glass.
  float tz = 1.3 / s.z;
  if (tz < t) {
    vec2 a = (p + s * tz).xy; float x = abs(fract(a.x / BAY + 0.5) - 0.5) * BAY;
    c = mix(c, vec3(0.56, 0.54, 0.50) * (0.95 - 0.5 * x), step(x, 0.4));
  }
  // A row of desks, screens and the people still at them.
  tz = 2.3 / s.z;
  if (tz < t && detail > 0.0) {
    vec2 a = (p + s * tz).xy; float n = floor(a.x / 1.7), f = fract(a.x / 1.7) * 1.7, id = h2(vec2(n + seed * 9.0, level));
    float desk = step(a.y, 0.74) * step(0.68, a.y) + step(a.y, 0.70) * step(f, 0.06), screen = slabs(vec2(f, a.y), vec2(0.85, 1.05), vec2(0.29, 0.18)) * step(0.3, id);
    c = mix(c, vec3(0.30, 0.27, 0.23), clamp(desk, 0.0, 1.0) * detail);
    c = mix(c, vec3(0.05, 0.06, 0.08) + step(0.8, id) * vec3(0.25, 0.45, 0.7), screen * detail);
    if (id > 0.86) c = mix(c, vec3(0.10, 0.09, 0.10) + 0.2 * h1(id * 77.0), detail * max(disc(vec2(f, a.y), vec2(1.3, 1.28), vec2(0.1, 0.13)), slabs(vec2(f, a.y), vec2(1.3, 0.85), vec2(0.21, 0.3))));
  }
  // Rooms switched off still get the last daylight near the glass.
  return c * mix(vec3(0.10, 0.12, 0.16) * exp(-0.16 * h.z), vec3(1.0, 0.83, 0.66), on);
}
// A public hall several storeys high.
vec3 hall(vec2 q, vec3 d, float tall, float seed, float kind, float detail) {
  vec3 s = vec3(abs(d.x) < 1e-4 ? 1e-4 : d.x, abs(d.y) < 1e-4 ? 1e-4 : d.y, max(d.z, 1e-3)), p = vec3(q, 0.0);
  float deep = kind < 3.5 ? 11.0 : 13.0;
  vec2 end = vec2(((s.y > 0.0 ? tall : 0.0) - q.y) / s.y, deep / s.z);
  float t = min(end.x, end.y);
  vec3 h = p + s * t, c;
  if (kind < 3.5) {
    // Split-faced honey stone washed with light, slatted timber above.
    if (t == end.x && s.y > 0.0) c = vec3(0.50, 0.27, 0.12) * mix(0.8, 0.45 + 0.6 * step(0.22, fract(h.x / 0.42)), detail) + vec3(2.4, 1.8, 1.0) * detail * (1.0 - smoothstep(0.08, 0.12, length(fract(h.xz / 2.6) * 2.6 - 1.3)));
    else if (t == end.x) c = vec3(0.30, 0.25, 0.20) * (0.9 + 0.15 * h2(floor(h.xz / 1.2)));
    else {
      float row = floor(h.y / 0.31), id = h2(vec2(floor(h.x / 0.92 + 0.5 * mod(row, 2.0)), row) + seed);
      c = vec3(1.0, 0.50, 0.20) * mix(0.8, 0.66 + 0.3 * id, detail) * (0.36 + 0.75 * exp(-0.24 * (tall - h.y)));
      c = mix(c, vec3(0.10, 0.055, 0.03), step(abs(fract(h.x / 18.0) - 0.5) * 18.0, 1.6) * step(h.y, 3.1));
    }
  } else {
    if (t == end.x && s.y > 0.0) c = vec3(0.58, 0.55, 0.50) + vec3(2.6, 2.1, 1.4) * detail * (1.0 - smoothstep(0.07, 0.1, length(fract(h.xz / 1.9) * 1.9 - 0.95)));
    else if (t == end.x) c = vec3(0.46, 0.29, 0.15) * (0.82 + 0.3 * detail * h2(vec2(floor(h.x / 0.14), floor(h.z / 1.9))));
    else {
      // Marigold plaster either side of a glazed court with birches in it.
      float m = abs(fract(h.x / 24.0) - 0.5) * 24.0;
      vec3 leaf = mix(vec3(0.10, 0.19, 0.05), vec3(0.55, 0.62, 0.22), smoothHash(h.xy * 2.3) * smoothHash(h.xy * 0.6 + 4.0) * 1.6) * smoothstep(0.0, 4.0, h.y) + vec3(0.05, 0.06, 0.03);
      float trunk = 1.0 - smoothstep(0.05, 0.09, abs(fract(h.x / 2.3 + 0.06 * sin(h.y)) - 0.5) * 2.3);
      leaf = mix(leaf, vec3(0.72, 0.70, 0.64) * (0.7 + 0.3 * step(0.3, h2(vec2(1.0, floor(h.y * 6.0))))), trunk * detail);
      c = mix(vec3(0.95, 0.37, 0.05) * (0.7 + 0.03 * h.y), leaf, step(m, 5.5));
    }
  }
  float tz = 3.4 / s.z;
  if (tz < t) {
    vec2 a = (p + s * tz).xy; float x = abs(fract(a.x / 9.14 + 0.5) - 0.5) * 9.14;
    c = mix(c, vec3(0.62, 0.55, 0.45) * (1.0 - 0.6 * x), step(x, 0.42));
  }
  for (int k = 0; k < 2; k++) {
    float z = 2.2 + 3.0 * float(k), id;
    if (z / s.z > t || detail <= 0.0) continue;
    vec2 a = (p + s * z / s.z).xy; float n = floor(a.x / 5.0); id = h2(vec2(n, seed + float(k)));
    if (id < 0.4) continue;
    vec3 f = figure(vec2(fract(a.x / 5.0) * 5.0, a.y), 2.5 + 1.8 * sin(uClock * 0.12 * id + id * 40.0), 0.04 * sin(uClock * 3.0 * id));
    c = mix(mix(mix(c, vec3(0.05, 0.05, 0.07), f.z * detail), 0.06 + 0.3 * vec3(h1(id * 7.0), h1(id * 9.0), h1(id * 11.0)), f.y * detail), vec3(0.45, 0.30, 0.22), f.x * detail);
  }
  return c * vec3(1.0, 0.88, 0.70);
}
vec3 curtainWall(vec3 base) {
  float seed = vWall.z, kind = floor(vWall.w + 0.5), pw = vModule.x, tall = vStorey.y, frit = vStorey.z;
  vec3 outward = normalize(vOutward), flatOut = normalize(vec3(outward.x, 0.0, outward.z)), along = vec3(vWall.x, 0.0, vWall.y), rise = cross(outward, along);
  rise *= sign(rise.y + 1e-5);
  vec3 eye = vAt - cameraPosition; float range = length(eye); vec3 sight = eye / range;
  vec2 pane = vec2(vPane.x / pw, (vPane.y - vStorey.x) / tall), id = floor(pane), f = pane - id;
  float bx = max(fwidth(vPane.x), 1e-4), by = max(fwidth(vPane.y), 1e-4), detail = 1.0 - smoothstep(0.05, 0.24, max(bx, by * 0.6));
  if (id.y < 0.0) id.y = 0.0;
  // Each unit hangs a hair out of true and bows slightly in its frame.
  vec2 lean = vec2(h2(id + seed), h2(id.yx + seed + 40.0)) - 0.5, bow = (f - 0.5) * (0.4 + h2(id + 9.0));
  float calm = 1.0 - 0.75 * smoothstep(0.4, 1.6, bx / pw);
  gTilt = normalize(outward + calm * (along * (lean.x * 0.016 + bow.x * 0.010) + rise * (lean.y * 0.013 + bow.y * 0.013)));
  float facing = clamp(-dot(sight, gTilt), 0.0, 1.0), f0 = 0.17 + 0.05 * h2(id + seed + 3.0), mirror = f0 + (1.0 - f0) * pow(1.0 - facing, 5.0);
  vec3 image = mirrored(vAt, reflect(sight, gTilt), outward, floor(vAt.x * 0.0) + h1(vWall.x + vWall.y * 3.0));
  vec3 d = vec3(dot(sight, along), sight.y, max(abs(dot(sight, flatOut)), 0.02));
  float ex = min(f.x, 1.0 - f.x) * pw, ey = min(f.y, 1.0 - f.y) * tall;
  float bars = rule(ex, 0.032, bx), paint = 0.0; vec3 skin = mix(vec3(0.74, 0.77, 0.76), vec3(0.42, 0.44, 0.46), vStorey.w), inside;
  if (kind == 1.0) {
    // Screen above the roof: daylight comes through past a steel lattice.
    inside = skyward(normalize(vec3(sight.x, abs(sight.y) * 0.8 + 0.03, sight.z))) * 0.62;
    for (int k = 0; k < 2; k++) {
      vec2 b = vec2(vPane.x, vPane.y - vStorey.x) + d.xy / d.z * (0.7 + 1.5 * float(k));
      float post = rule(abs(fract(b.x / (pw * 2.0)) - 0.5) * pw * 2.0, 0.09, bx), beam = rule(abs(fract(b.y / tall) - 0.5) * tall, 0.10, by);
      inside = mix(inside, vec3(0.34, 0.33, 0.33), max(post, beam) * 0.8);
    }
    paint = 0.34;
    bars = max(bars, rule(ey, 0.03, by));
  } else if (kind >= 3.0) {
    inside = hall(vec2(vPane.x, vPane.y - vStorey.x), d, tall, seed, kind, detail) * 0.62;
    float y = vPane.y - vStorey.x;
    bars = max(bars, max(rule(abs(y - 2.7), 0.045, by), max(rule(abs(fract(y / 3.05 + 0.115) - 0.5) * 3.05, 0.02, by) * 0.7, rule(y, 0.16, by))));
    mirror *= 0.75;
  } else {
    float on; vec2 q = vec2(vPane.x, f.y * tall);
    inside = office(q, d, id.y, seed, tall, vModule.y, detail, on) * 0.46;
    // Roller blinds, each left where somebody stopped pulling.
    float b = h2(id + seed * 13.0), drop = tall - 1.0 - (tall - 1.8) * h1(b * 91.0);
    if (b < 0.2) inside = mix(inside, vec3(0.50, 0.47, 0.42) * mix(0.16, 0.62, on), smoothstep(-by, by, q.y - drop) * 0.9);
    // White ceramic dots fused to the glass, thick at the slab, gone at eye level.
    float low = smoothstep(frit * 0.62, frit * 0.62 - 0.16 * (1.0 - vStorey.w) - 0.01, f.y), high = smoothstep(1.0 - frit * 0.5, 1.0 - frit * 0.5 + 0.1 * (1.0 - vStorey.w) + 0.01, f.y);
    paint = max(low, high) * step(0.001, frit) * mix(0.72, 1.0, vStorey.w);
    bars = max(bars, max(rule(ey, 0.045, by), frit > 0.0 ? rule(abs(f.y - frit * 0.62) * tall, 0.018, by) * 0.7 : 0.0));
    if (kind == 2.0) {
      // The inner of two skins, a metre behind the first.
      vec2 i = q + d.xy / d.z * 0.9;
      inside = mix(inside * 0.9, vec3(0.24, 0.25, 0.25), max(rule(abs(fract(i.x / pw) - 0.5) * pw, 0.05, bx), rule(abs(fract(i.y / tall + 0.5) - 0.5) * tall, 0.16, by)));
    }
  }
  float solid = max(bars, 0.0);
  // Silicone joints and aluminium caps, dulled; the paint sits behind the glass.
  gPaint = max(paint, solid);
  gRough = mix(0.07, 0.42, solid);
  gGlow = inside * vec3(0.90, 0.97, 0.93) * (1.0 - mirror) * (1.0 - gPaint) + image * mirror * (1.0 - 0.8 * solid);
  return base * mix(vec3(0.012), mix(skin, vec3(0.30, 0.31, 0.32), solid), gPaint) * (1.0 - 0.5 * mirror * (1.0 - solid));
}`;

/** The shared curtain-wall material. One copy serves every glass building. */
let shared;
export function curtainWall() {
  if (shared) return shared;
  shared = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0 });
  shared.onBeforeCompile = (s) => {
    s.uniforms.uClock = clock;
    s.uniforms.uSun = { value: SUN };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
attribute vec4 wall, storey;
attribute vec2 bays;
varying vec3 vAt, vOutward;
varying vec2 vPane, vModule;
varying vec4 vWall, vStorey;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vAt = (modelMatrix * vec4(position, 1.0)).xyz;
vOutward = mat3(modelMatrix) * normal;
vPane = uv; vWall = wall; vStorey = storey; vModule = bays;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${GLASS}`)
      .replace("#include <map_fragment>", "diffuseColor.rgb = curtainWall(diffuseColor.rgb);")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = gRough;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(gTilt, 0.0)).xyz);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = gGlow;")
      // The city mirrored above stands in for the blurred probe.
      .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\nradiance *= 0.0;");
  };
  shared.customProgramCacheKey = () => "curtain-wall";
  return shared;
}

/**
 * Collects flat pieces of curtain wall into one mesh.
 *   const g = glazing();
 *   g.face([[x,y,z], ...], { floor: 4.2, panel: 1.52 });   // any convex, planar, non-horizontal outline
 *   g.wall([x0,z0], [x1,z1], y0, y1, { ... });             // upright; outside is on the right of a -> b
 *   group.add(g.mesh());
 * Options, all in metres: base (height of the lowest floor), floor (storey
 * height), panel (mullion spacing), frit (0..1 of each storey that is opaque),
 * metal (0 white ceramic, 1 grey panel), lit (share of rooms with lights on),
 * seed, kind (OFFICE, CROWN, DOUBLE, STONE_HALL, GARDEN_HALL). For a hall,
 * floor is the height of the room.
 */
export function glazing(defaults = {}) {
  const data = { position: [], normal: [], uv: [], wall: [], storey: [], bays: [] };
  function face(points, options = {}) {
    const { base = 0, floor = 4.2, panel = 1.524, frit = 0, metal = 0, lit = 0.62, seed = 1, kind = OFFICE, outward } = { ...defaults, ...options };
    let nx = 0, ny = 0, nz = 0;
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    });
    const size = Math.hypot(nx, ny, nz), flat = Math.hypot(nx, nz);
    if (size < 1e-4 || flat / size < 1e-3) return;
    if (outward && nx * outward[0] + ny * outward[1] + nz * outward[2] < 0) {
      points = [...points].reverse();
      [nx, ny, nz] = [-nx, -ny, -nz];
    }
    // Left to right as seen from outside.
    const ax = nz / flat, az = -nx / flat, us = points.map((p) => p[0] * ax + p[2] * az), low = options.from ?? Math.min(...us);
    for (let i = 2; i < points.length; i++)
      for (const k of [0, i - 1, i]) {
        data.position.push(...points[k]);
        data.normal.push(nx / size, ny / size, nz / size);
        data.uv.push(us[k] - low, points[k][1]);
        data.wall.push(ax, az, seed, kind);
        data.storey.push(base, floor, frit, metal);
        data.bays.push(panel, lit);
      }
  }
  const wall = (a, b, y0, y1, options) =>
    face([[a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]]], options);
  function mesh() {
    const g = new T.BufferGeometry();
    for (const [name, list] of Object.entries(data))
      g.setAttribute(name, new T.Float32BufferAttribute(list, { uv: 2, bays: 2, position: 3, normal: 3 }[name] ?? 4));
    const m = new T.Mesh(g, curtainWall());
    m.castShadow = m.receiveShadow = true;
    m.onBeforeRender = shopClock;
    return m;
  }
  return { face, wall, mesh };
}

/**
 * Faces of the solid inside a set of half-spaces { n:[x,y,z], d } (n.p <= d).
 * Folded towers are a box with a few leaning cuts, so every facet stays flat.
 */
export function facets(planes, reach = 600) {
  return planes.map(({ n, d }, k) => {
    const l = Math.hypot(...n), u = n.map((v) => v / l), at = u.map((v) => (v * d) / l),
      a = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let e = cross(a, u);
    const m = Math.hypot(...e);
    e = e.map((v) => v / m);
    const f = cross(u, e);
    let ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => at.map((v, i) => v + (e[i] * p + f[i] * q) * reach));
    planes.forEach((o, j) => {
      if (j === k || !ring.length) return;
      const next = [], over = (p) => o.n[0] * p[0] + o.n[1] * p[1] + o.n[2] * p[2] - o.d;
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length], s = over(p), t = over(q);
        if (s <= 1e-7) next.push(p);
        if ((s < -1e-7 && t > 1e-7) || (s > 1e-7 && t < -1e-7)) next.push(p.map((v, c) => v + ((q[c] - v) * s) / (s - t)));
      });
      ring = next;
    });
    return ring.length > 2 ? ring : null;
  });
}

// ------------------------------------------------------- white ceramic rods
// A flat sheet drawn as rods 41 mm thick, five feet long, on slim uprights.
function rods() {
  const m = new T.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.5, transparent: true, depthWrite: false, side: T.DoubleSide, envMapIntensity: 0.6 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vRod; varying vec3 vAt, vOutward;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRod = uv; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vOutward = mat3(modelMatrix) * normal;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec2 vRod; varying vec3 vAt, vOutward;
float gCurve;`)
      .replace("#include <map_fragment>", `
{
  vec3 sight = normalize(vAt - cameraPosition), o = normalize(vOutward);
  float y = vRod.y - ${NYT.first.toFixed(2)}, f = fract(y / ${NYT.floor.toFixed(2)}) * ${NYT.floor.toFixed(2)};
  // Three inches apart low down, opening up over the top ninety metres.
  float pitch = vRod.y > 228.0 ? 0.152 : vRod.y > 137.0 ? 0.102 : 0.076, blur = max(fwidth(vRod.y), 1e-5);
  // Most rods are left out at eye level on every floor.
  float gap = smoothstep(0.95 - blur, 0.95 + blur, f) * (1.0 - smoothstep(1.8 - blur, 1.8 + blur, f)) * step(vRod.y, 227.0) * step(18.0, vRod.y);
  // Looked at from below, the same rods close up like a blind.
  float across = max(length(vec2(dot(sight, o), 0.0)) / max(length(vec2(dot(sight, o), sight.y)), 1e-3), 0.05);
  float thick = min(0.0205 / across, pitch * 0.5), at = (fract(y / pitch) - 0.5) * pitch;
  float fine = 1.0 - smoothstep(0.25, 0.7, blur / pitch);
  float rod = mix(min(thick * 2.0 / pitch, 1.0), 1.0 - smoothstep(thick - blur * 0.5, thick + blur * 0.5, abs(at)), fine);
  gCurve = clamp(at / thick, -1.0, 1.0) * fine;
  float ux = abs(fract(vRod.x / 1.524 + 0.5) - 0.5) * 1.524, bx = max(fwidth(vRod.x), 1e-5);
  float post = (1.0 - smoothstep(0.028 - bx * 0.5, 0.028 + bx * 0.5, ux)) * min(1.0, 0.056 / bx);
  rod *= 1.0 - gap * 0.93;
  diffuseColor.a = max(rod, post);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.35, 0.36), post);
}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
normal = normalize(normal + (viewMatrix * vec4(0.0, gCurve * 0.9, 0.0, 0.0)).xyz);`);
  };
  m.customProgramCacheKey = () => "ceramic-rods";
  return m;
}

// ----------------------------------------------------------- small joinery
// Steel, timber and stone as coloured blocks and rounds: one draw call each.
function joinery(world) {
  const lists = { block: [], round: [], lamp: [] }, o = new T.Object3D(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), turn = Math.atan2(...((a, b) => [-(b[2] - a[2]), b[0] - a[0]])(world(0, 0, 0), world(1, 0, 0)));
  const push = (kind, color) => {
    o.updateMatrix();
    lists[kind].push([o.matrix.clone(), new T.Color(color)]);
  };
  // Centre and size along (street, up, avenue).
  function box(e, y, n, de, dy, dn, color, kind = "block") {
    o.position.set(...world(e, y, n));
    o.rotation.set(0, turn, 0);
    o.scale.set(de, dy, dn);
    push(kind, color);
  }
  // Between two local points.
  function strut(a, b, w, color, kind = "block") {
    const p = new T.Vector3(...world(...a)), q = new T.Vector3(...world(...b));
    v.subVectors(q, p);
    const l = v.length();
    o.position.addVectors(p, q).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(up, v.divideScalar(l));
    o.scale.set(w, l, w);
    push(kind, color);
  }
  function meshes() {
    const shapes = { block: new T.BoxGeometry(), round: new T.CylinderGeometry(0.5, 0.5, 1, 12), lamp: new T.BoxGeometry() },
      mats = {
        block: new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0.15, envMapIntensity: 0.7 }),
        round: new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0.35 }),
        lamp: new T.MeshBasicMaterial(),
      };
    return Object.entries(lists).filter(([, l]) => l.length).map(([kind, list]) => {
      const m = new T.InstancedMesh(shapes[kind], mats[kind], list.length);
      list.forEach(([matrix, color], i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, color); });
      m.castShadow = m.receiveShadow = kind !== "lamp";
      return m;
    });
  }
  return { box, strut, meshes };
}
// Local metres (east along the street, up, north along the avenue) to world.
const frame = ([x, z], degrees) => {
  const c = Math.cos((degrees * Math.PI) / 180), s = Math.sin((degrees * Math.PI) / 180);
  return (e, y, n) => [x + e * c + n * s, y, z + e * s - n * c];
};
// Flat roofs and decks, coloured per piece and drawn together.
function decks(world) {
  const position = [], color = [], normal = [], tone = new T.Color();
  function deck(outline, holes, y, hex) {
    const path = (list) => list.map(([e, n]) => { const [x, , z] = world(e, 0, n); return new T.Vector2(x, -z); }),
      shape = new T.Shape(path(outline));
    shape.holes = holes.map((h) => new T.Path(path(h)));
    const g = new T.ShapeGeometry(shape), p = g.attributes.position;
    tone.set(hex);
    for (const i of g.index.array) {
      position.push(p.getX(i), y, -p.getY(i));
      normal.push(0, 1, 0);
      color.push(tone.r, tone.g, tone.b);
    }
  }
  function mesh() {
    const g = new T.BufferGeometry();
    for (const [name, list] of Object.entries({ position, color, normal })) g.setAttribute(name, new T.Float32BufferAttribute(list, 3));
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  return { deck, mesh };
}
const STEEL = 0x8f979d, PALE = 0xc4c8c9, DARK = 0x34383b, TIMBER = 0x8a5230, STONE = 0xc9bfae;

// ---------------------------------------------------------- One Bryant Park
export const BRYANT = { lot: 1213537, origin: [376.82, -1625.9], turn: 29.4, east: 129.86, north: 57.66, south: -3.46, floor: 4.42, lobby: 12.6, peak: 288, shoulder: 258.5, tip: 365.8, podium: 32.7 };
// The two interlocking crystals: [towards east, towards north, offset, height
// where the lean begins, how far it has moved in at the top].
export function crystals() {
  const { east: E, north: N, south: S, lobby } = BRYANT;
  const make = (cuts, top, slope, west, south) => {
    const planes = [], names = [];
    for (const [e, n, off, from, lean, corner] of cuts) {
      if (!corner) planes.push({ n: [e, 0, n], d: off }), names.push("side");
      const k = lean / (top - from);
      planes.push({ n: [e, k, n], d: off + k * from });
      names.push("side");
    }
    planes.push({ n: [0, -1, 0], d: -lobby }, { n: [slope[0], 1, slope[1]], d: 0 });
    names.push("floor", "crown");
    // Slide the sloping crown until its highest corner is the published height.
    const c = planes.at(-1);
    let lo = 0, hi = 900;
    for (let i = 0; i < 30; i++) {
      c.d = (lo + hi) / 2;
      const ring = facets(planes)[planes.length - 1], y = ring ? Math.max(...ring.map((p) => p[1])) : 999;
      if (y > top) hi = c.d; else lo = c.d;
    }
    return { planes, names, west, south };
  };
  const unit = (a) => [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)],
    corner = (a, e, n, from, lean) => { const [x, y] = unit(a); return [x, y, x * e + y * n, from, lean, true]; };
  return [
    // South: the tall one, its crown climbing east to the point.
    make([[1, 0, E, 130, 5], [0, -1, -S, 40, 7], [-1, 0, -72, 34, 13], [0, 1, 32, 150, 2],
      corner(-38, E, S, 92, 13), corner(-140, 72, S, 34, 21), corner(28, E, 32, 110, 8), corner(140, 72, 32, 60, 14)],
    BRYANT.peak, [-0.74, 0.16]),
    // North: lower, leaning away from Sixth Avenue and 43rd Street.
    make([[1, 0, E, 34, 13], [0, 1, N, 34, 9], [-1, 0, -70, 120, 4], [0, -1, -27, 200, 1],
      corner(52, E, N, 56, 27), corner(135, 70, N, 100, 18)],
    BRYANT.shoulder, [0.2, -0.05]),
  ];
}
function oneBryant(renderer, group) {
  const { origin, turn, east: E, north: N, south: S, floor, lobby, podium } = BRYANT,
    W = frame(origin, turn), glass = glazing({ base: lobby, floor, frit: 0.42, lit: 0.5 }), { box, strut, meshes } = joinery(W), { deck, mesh: deckMesh } = decks(W),
    pt = (e, n) => { const [x, , z] = W(e, 0, n); return [x, z]; },
    pane = (a, b, y0, y1, o) => glass.wall(pt(...b), pt(...a), y0, y1, o); // a -> b runs anticlockwise from above
  // The tower, sliced by height so each part keeps one treatment.
  const LOUVRE = [lobby + floor * 5, lobby + floor * 5 + 2.2], ROOF = lobby + floor * 52;
  crystals().forEach(({ planes, names }, which) => {
    const slice = (y0, y1, kind, extra = {}) => {
      const cut = planes.map((p, i) => (names[i] === "floor" ? { n: [0, -1, 0], d: -y0 } : p));
      cut.push({ n: [0, 1, 0], d: y1 });
      facets(cut).forEach((ring, i) => {
        if (!ring || names[i] !== "side") return;
        const n = planes[i].n, o = W(...n).map((v, k) => v - W(0, 0, 0)[k]);
        // The south wall is two skins of glass with a walkway between.
        const k = kind === OFFICE && n[2] < -0.95 && !which ? DOUBLE : kind,
          at = ring.map((p) => W(...p));
        glass.face(at, { kind: k, seed: 11 + which * 7 + i, outward: o, ...extra });
        if (kind === CROWN) glass.face(at.map((p) => p.map((v, c) => v - o[c] * 0.35)), { kind: k, seed: 31 + i, outward: o.map((v) => -v), ...extra });
      });
    };
    slice(lobby, LOUVRE[0], OFFICE, { frit: 0.34, lit: 0.62 });
    slice(LOUVRE[1], ROOF, OFFICE);
    slice(ROOF, 300, CROWN);
    // Coping along the sloping top edges.
    const top = facets(planes)[planes.length - 1];
    top.forEach((p, i) => strut(p, top[(i + 1) % top.length], 0.4, PALE));
    const flat = facets([...planes.map((p, i) => (names[i] === "floor" ? { n: [0, -1, 0], d: -lobby } : p)), { n: [0, 1, 0], d: ROOF }]).at(-1);
    deck(flat.map((p) => [p[0], p[2]]), [], ROOF, 0x77736d);
  });
  // Plant room louvres where the tower meets its base.
  const y = (LOUVRE[0] + LOUVRE[1]) / 2;
  box((72 + E) / 2, y, (N + S) / 2, E - 72 - 0.7, LOUVRE[1] - LOUVRE[0], N - S - 0.7, DARK);
  for (let k = 0; k < 5; k++) box((72 + E) / 2, LOUVRE[0] + 0.25 + k * 0.42, (N + S) / 2, E - 72 - 0.3, 0.06, N - S - 0.3, STEEL);
  // Plant behind the crown.
  box(100, ROOF + 4, 14, 34, 8, 18, 0x8d9092);
  box(104, ROOF + 3, 41, 30, 6, 14, 0x9b9d9d);

  // Spire: a tapering lattice from the south roof to 365.8 m.
  const tip = BRYANT.tip, foot = [102, 14], wide = (h) => 1.75 * (1 - (h - ROOF) / (tip - ROOF)) + 0.16,
    ring = (h) => [0, 1, 2].map((k) => { const a = (k * 2 * Math.PI) / 3; return [foot[0] + Math.cos(a) * wide(h), h, foot[1] + Math.sin(a) * wide(h)]; });
  const lifts = Array.from({ length: 27 }, (_, i) => ROOF + (tip - ROOF) * (1 - (1 - i / 26) ** 1.15));
  lifts.slice(1).forEach((h, i) => {
    const a = ring(lifts[i]), b = ring(h), w = 0.1 + 0.2 * (1 - i / 26);
    for (let k = 0; k < 3; k++) {
      strut(a[k], b[k], w, 0xe8e8e4, "round");
      strut(b[k], b[(k + 1) % 3], w * 0.6, 0xe8e8e4, "round");
      strut(a[k], b[(k + 1) % 3], w * 0.6, 0xe8e8e4, "round");
    }
  });

  // --- the seven-storey base along both streets
  const metal = { base: 6.2, frit: 0.5, metal: 1, lit: 0.75, panel: 1.524 }, SE = 84, NE = 106, T0 = 22.6, T1 = 48.8, GAP = 56.5;
  // [from, to] in the order a walker sees them from outside.
  pane([0, S + 3.5], [11, S + 3.5], 6.2, podium, { ...metal, seed: 41 });
  pane([11, S], [SE, S], 6.2, podium, { ...metal, seed: 42 });
  pane([SE, S], [SE, S + 6], lobby, podium, { ...metal, seed: 43 });
  pane([NE, N], [GAP, N], 6.2, podium, { ...metal, seed: 44 });
  pane([GAP, N], [GAP, N - 2.4], 0, podium, { ...metal, seed: 45 });
  pane([GAP, N - 2.4], [T1, N - 2.4], 0, podium, { base: 0, floor: podium / 6, frit: 0, lit: 0.9, seed: 46 });
  pane([T1, N - 2.4], [0, N - 2.4], 15.6, podium, { ...metal, seed: 47 });
  pane([T0, N], [0, N], 6.2, 15.6, { ...metal, seed: 48 });
  pane([NE, N - 5], [NE, N], lobby, podium, { ...metal, seed: 49 });
  pane([0, N], [0, S + 3.5], 0, podium, { ...metal, seed: 50 });
  deck([[0, S + 3.5], [11, S + 3.5], [11, S], [SE, S], [SE, 0], [100, 0], [100, 50], [NE, 50], [NE, N], [GAP, N], [GAP, N - 2.4], [0, N - 2.4]], [], podium, 0x8d8a84);
  deck([[0, N - 2.6], [T1, N - 2.6], [T1, N], [0, N]], [], 15.6, 0x8d8a84);
  for (const [e0, e1, n] of [[11, SE, S], [GAP, NE, N]]) {
    box((e0 + e1) / 2, podium + 0.3, n - Math.sign(n) * 0.2, e1 - e0, 1.1, 0.5, PALE);
    box((e0 + e1) / 2, 6.3, n, e1 - e0, 0.5, 0.3, PALE);
  }
  for (const [e, n] of [[SE, S], [NE, N], [GAP, N]]) box(e, podium / 2 + 3.2, n, 0.55, podium - 5.4, 0.55, PALE);
  // Shops, plant doors and loading docks under the base.
  const street = (e0, e1, n, side, plan) => {
    let at = e0;
    for (const [w, what] of plan) {
      const a = at, b = at + w, c = (a + b) / 2, out = side * 0.06;
      at = b;
      if (b > e1 + 0.01) break;
      // Louvred band, then the bay itself between granite footings.
      box(c, 5.35, n - side * 0.18, w, 1.5, 0.2, DARK);
      for (let k = 0; k < 6; k++) box(c, 4.75 + k * 0.24, n - side * 0.04, w - 0.12, 0.05, 0.2, STEEL);
      box(a, 3.05, n, 0.16, 6.1, 0.34, PALE);
      if (what === "shop") {
        const o = { base: 0, floor: 4.6, panel: w / Math.max(2, Math.round(w / 2.2)), seed: 60 + a, kind: STONE_HALL };
        side < 0 ? pane([a, n + 0.25], [b, n + 0.25], 0, 4.6, o) : pane([b, n - 0.25], [a, n - 0.25], 0, 4.6, o);
        box(c, 0.22, n - side * 0.1, w, 0.44, 0.35, 0x2c2b2a);
      } else {
        box(c, 2.3, n - side * 0.25, w, 4.6, 0.3, what === "dock" ? 0xa19a8c : 0xa9adad);
        for (let k = 0; k < (what === "dock" ? 14 : 24); k++) box(c, 0.6 + k * (what === "dock" ? 0.28 : 0.165), n - side * 0.08, w - 0.3, 0.05, 0.06, what === "dock" ? 0x8c8577 : 0xbfc3c3);
        box(c, 0.25, n + out - side * 0.1, w, 0.5, 0.2, 0x2c2b2a);
        if (what === "door") for (const s of [-0.5, 0.5]) box(c + s, 1.25, n + out, 0.96, 2.35, 0.1, 0x8d9191);
      }
    }
    box(e1, 3.05, n, 0.2, 6.1, 0.34, PALE);
  };
  street(11, SE, S, -1, [[8, "shop"], [5, "door"], [9, "shop"], [9, "shop"], [6, "door"], [9, "shop"], [9, "shop"], [5, "door"], [6.5, "shop"], [6.5, "shop"]]);
  street(GAP, NE, N, 1, [[4.5, "door"], [6.5, "dock"], [6.5, "dock"], [5, "door"], [7, "shop"], [5, "door"], [7.5, "shop"], [7.5, "shop"]]);
  street(0, T0, N, 1, [[7.6, "shop"], [5, "door"], [5, "dock"], [5, "door"]]);
  pane([0, S + 3.5], [11, S + 3.5], 0, 6.2, { base: 0, floor: 6.2, kind: STONE_HALL, seed: 58 });

  // --- lobby and canopy on Sixth Avenue
  const hallway = { base: 0, floor: 11.2, kind: STONE_HALL, panel: 1.524 }, IN = E - 7.6, BOX = 19;
  pane([SE, S], [99, S], 0.35, 11.2, { ...hallway, seed: 3 });
  pane([99, S], [99, S + 5], 0.35, 11.2, { ...hallway, seed: 3 });
  pane([99, S + 5], [IN, S + 5], 0, 11.2, { ...hallway, seed: 3 });
  pane([IN, S + 5], [IN, BOX], 0, 11.2, { ...hallway, seed: 5 });
  pane([IN, BOX], [E - 0.5, BOX], 0.35, 11.2, { ...hallway, seed: 6 });
  pane([E - 0.5, BOX], [E - 0.5, N - 0.5], 0.35, 11.2, { ...hallway, seed: 5 });
  pane([E - 0.5, N - 0.5], [113, N - 0.5], 0.35, 11.2, { ...hallway, seed: 6 });
  pane([113, N - 0.5], [113, N - 5], 0, 11.2, { ...hallway, seed: 6 });
  pane([113, N - 5], [NE, N - 5], 0, 11.2, { ...hallway, seed: 6 });
  pane([NE, N - 5], [NE, N], 0, lobby, { ...hallway, seed: 6 });
  // Granite kerb under the raised glass.
  box((SE + 99) / 2, 0.18, S + 0.1, 99 - SE, 0.36, 0.4, 0x2c2b2a);
  box(E - 0.45, 0.18, (BOX + N) / 2, 0.4, 0.36, N - BOX, 0x2c2b2a);
  box((113 + E) / 2, 0.18, N - 0.45, E - 113, 0.36, 0.4, 0x2c2b2a);
  // Canopy: thin ribbed metal edge, timber beneath, wrapping both corners.
  const OUT = 3.2, c0 = SE + 0.3, eMid = (c0 + E + OUT) / 2, eLen = E + OUT - c0;
  box((100 + E + OUT) / 2, 11.98, (S - 2.2 + N + 0.9) / 2, E + OUT - 100, 1.1, N - S + 3.1, 0x5b5148);
  box((c0 + 101) / 2, 11.98, S + 2, 101 - c0, 1.1, 8.4, 0x5b5148);
  for (let k = 0; k < 5; k++) {
    const h = 11.5 + k * 0.24;
    box(E + OUT, h, (S + N) / 2 - 0.65, 0.16, 0.15, N - S + 3.3, PALE);
    box(eMid, h, S - 2.2, eLen, 0.15, 0.16, PALE);
    box((NE + E + OUT) / 2, h, N + 0.9, E + OUT - NE, 0.15, 0.16, PALE);
  }
  // Soffit boards run out from the lobby, with lights let in between.
  for (let n = S - 1.9; n < N + 0.7; n += 0.42) box((IN + E + OUT) / 2, 11.38, n, OUT + 7.5, 0.1, 0.33, TIMBER);
  for (let e = c0 + 0.2; e < IN; e += 0.42) box(e, 11.38, S + 1.4, 0.33, 0.1, 7, TIMBER);
  for (let e = NE + 0.2; e < IN; e += 0.42) box(e, 11.38, N - 2, 0.33, 0.1, 5.6, TIMBER);
  for (let n = S; n < N; n += 3.4) for (const e of [E + 1.6, E - 3]) box(e, 11.36, n, 0.18, 0.06, 0.18, 0xffe2b0, "lamp");
  for (let e = SE + 3; e < IN; e += 3.4) box(e, 11.36, S - 0.9, 0.18, 0.06, 0.18, 0xffe2b0, "lamp");
  // Glass rooms wear horizontal blades, closer together toward the top.
  const blades = [3.0, 4.6, 6.2, 7.5, 8.5, 9.3, 10.0, 10.6];
  const cage = (a, b, dir) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ew = Math.abs(b[0] - a[0]) > 1, c = [(a[0] + b[0]) / 2 + dir[0] * 0.32, (a[1] + b[1]) / 2 + dir[1] * 0.32];
    for (const h of blades) box(c[0], h, c[1], ew ? len + 0.7 : 0.34, 0.07, ew ? 0.34 : len + 0.7, 0xdfe3e2);
    const n = Math.round(len / 3.05);
    for (let i = 0; i <= n; i++) for (const s of [-0.16, 0.16]) {
      const u = i / n, e = a[0] + (b[0] - a[0]) * u + (ew ? s : 0), m = a[1] + (b[1] - a[1]) * u + (ew ? 0 : s);
      box(e - dir[0] * 0.02, 5.75, m - dir[1] * 0.02, ew ? 0.09 : 0.3, 10.9, ew ? 0.3 : 0.09, 0xdfe3e2);
    }
  };
  cage([E - 0.5, BOX], [E - 0.5, N - 0.5], [1, 0]);
  cage([113, N - 0.5], [E - 0.5, N - 0.5], [0, 1]);
  cage([SE + 0.6, S], [99, S], [0, -1]);
  // Columns in the open corner, and the doors between them.
  for (const [e, n] of [[E - 1.2, S + 1.4], [E - 1.2, S + 11.5], [112, S + 1.4], [101, S + 1.4]]) box(e, 5.7, n, 0.95, 11.4, 0.95, STONE);
  const doors = (e, n, ew, count) => {
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * 2.3, a = e + (ew ? u : 0), b = n + (ew ? 0 : u);
      for (const s of [-1.05, 0, 1.05]) box(a + (ew ? s : 0), 1.3, b + (ew ? 0 : s), 0.07, 2.6, 0.07, 0xd9dcdb);
      box(a, 2.6, b, ew ? 2.2 : 0.3, 0.16, ew ? 0.3 : 2.2, 0xd9dcdb);
      for (const s of [-0.14, 0.14]) box(a + (ew ? s : 0.06), 1.15, b + (ew ? -0.06 : s), 0.035, 0.9, 0.035, 0xe9ecec);
    }
  };
  doors(IN + 0.1, S + 14.5, false, 5);
  doors(109, S + 4.9, true, 4);
  for (let n = S + 1; n < N; n += 3.4) box(E + 3.6, 0.5, n, 0.24, 1, 0.24, 0xc3c7c8, "round");
  for (let e = SE + 1; e < E; e += 3.4) box(e, 0.5, S - 3.4, 0.24, 1, 0.24, 0xc3c7c8, "round");
  // Address on the canopy edge: free-standing would read as a logo, so plain.
  const kit = masonry(renderer, { brick: true, shaft: 0xa4573f, plain: 0xd8cfbd }), edge = straight(pt(E, N), pt(E, S));
  sign(kit, renderer, edge, N - 6, 0.06, 13.1, 6.4, 0.62, "ONE BRYANT PARK", { ground: "#c9cccb", ink: "#35393b" });

  // --- the 1918 theatre front kept on 43rd Street: brick, five bays, marble
  const f = straight(pt(T0, N), pt(T1, N)), g = f.normal()[0] * (W(0, 0, 1)[0] - W(0, 0, 0)[0]) > 0 ? f : straight(pt(T1, N), pt(T0, N)), { wall, stamp } = kit, len = f.len, bay = (len - 2.6) / 5, H = 15.2;
  const holes = (y0, y1, list) => {
    let u = 0;
    for (const [a, b, sill, head] of list) {
      wall(g, u, a, y0, y1, "shaft");
      wall(g, a, b, y0, sill, "shaft");
      wall(g, a, b, head, y1, "shaft");
      // Frame, then dark sash glass with a lit room behind.
      for (const s of [a, b]) stamp("block", g, s, -0.1, (sill + head) / 2, 0.14, head - sill, 0.5);
      stamp("block", g, (a + b) / 2, 0.04, sill - 0.08, b - a + 0.5, 0.18, 0.34);
      stamp("block", g, (a + b) / 2, 0.03, head + 0.2, 0.36, 0.5, 0.2);
      stamp("block", g, (a + b) / 2, -0.05, head, b - a, 0.12, 0.4);
      for (const s of [1 / 3, 2 / 3]) stamp("block", g, a + (b - a) * s, -0.2, (sill + head) / 2, 0.05, head - sill, 0.06);
      for (let h = sill + 0.55; h < head - 0.2; h += 0.55) stamp("block", g, (a + b) / 2, -0.2, h, b - a, 0.05, 0.06);
      const p = g.at(a, -0.28), q = g.at(b, -0.28);
      glass.wall(p, q, sill, head, { base: y0, floor: y1 - y0 + 1, panel: b - a, lit: 0.9, seed: 80 + a, outward: [g.normal()[0], 0, g.normal()[1]] });
      u = b;
    }
    wall(g, u, len, y0, y1, "shaft");
  };
  const mid = (i) => 1.3 + bay * (i + 0.5);
  holes(0, 4.3, [0, 1, 2, 3, 4].map((i) => [mid(i) - 1.05, mid(i) + 1.05, 0.02, 2.9]));
  holes(4.3, 7.9, [0, 1, 2, 3, 4].map((i) => [mid(i) - 0.7, mid(i) + 0.7, 5.2, 7.2]));
  holes(7.9, 12.6, [1, 2, 3].map((i) => [mid(i) - 0.85, mid(i) + 0.85, 8.9, 11.6]));
  wall(g, 0, len, 12.6, H, "shaft");
  stamp("block", g, len / 2, 0.05, 0.35, len, 0.7, 0.24);
  stamp("block", g, len / 2, 0.12, 4.45, len, 0.36, 0.4);
  stamp("block", g, len / 2, 0.14, 13.1, len, 0.95, 0.42);
  stamp("block", g, len / 2, 0.3, 13.75, len + 0.3, 0.28, 0.85);
  stamp("block", g, len / 2, 0.04, H + 0.1, len, 0.3, 0.5);
  for (let i = 0; i <= 5; i++) {
    stamp("block", g, 1.3 + bay * i, 0.06, 8.6, 0.72, 8.1, 0.2, "shaft");
    stamp("block", g, 1.3 + bay * i, 0.1, 12.35, 0.95, 0.6, 0.36);
    stamp("block", g, 1.3 + bay * i, 0.1, 5.1, 0.95, 1, 0.42);
  }
  for (const i of [0, 4]) stamp("ball", g, mid(i), 0, 10.3, 1.5, 1.5, 0.24);
  // Marquee over the doors.
  stamp("block", g, len / 2, 1.5, 3.75, bay * 4.2, 0.5, 3, "metal");
  stamp("block", g, len / 2, 1.5, 3.47, bay * 4.2 - 0.3, 0.06, 2.8);
  for (const i of [0, 1, 2, 3, 4]) {
    for (const s of [-0.53, 0.53]) stamp("block", g, mid(i) + s, -0.12, 1.25, 0.98, 2.45, 0.1, "metal");
  }
  for (const i of [1, 2, 3, 4]) stamp("block", g, 1.3 + bay * i, 0.05, 1.75, 0.95, 1.5, 0.12, "granite");
  kit.finish();
  group.add(kit.group, glass.mesh(), deckMesh(), ...meshes());
}

// ------------------------------------------------------ 620 Eighth Avenue
export const NYT = { lot: 996686, origin: [-38.89, -1668.58], turn: 28.8, first: 9.3, floor: 4.19, roof: 228, screen: 256, side: 250, tip: 319, podium: 22.6 };
// Surveyed cross: arms toward the streets are 18.4 m wide and stand 5 to 8 m
// proud, leaving a notch at every corner. [e0, e1, n0, n1]
export const CROSS = { west: 0, east: 47.6, south: 0, north: 45.4, armW: 14.5, armE: 32.6, armS: -7.8, armN: 50.78 };
function eighthAvenue(renderer, group) {
  const { origin, turn, first, floor, roof: top, podium } = NYT, { west, east, south, north, armW, armE, armS, armN } = CROSS,
    W = frame(origin, turn), glass = glazing({ base: first, floor, frit: 0, lit: 0.55 }), { box, strut, meshes } = joinery(W), { deck, mesh: deckMesh } = decks(W),
    pt = (e, n) => { const [x, , z] = W(e, 0, n); return [x, z]; },
    pane = (a, b, y0, y1, o) => glass.wall(pt(...b), pt(...a), y0, y1, o),
    I = 0.6, floors = Math.round((top - first) / floor);
  // Glazing line, anticlockwise from above, set back behind the rods.
  const line = [
    [west + I, north - I], [west + I, south + I], [armW + I, south + I], [armW + I, armS + I], [armE - I, armS + I], [armE - I, south + I],
    [east - I, south + I], [east - I, north - I], [armE - I, north - I], [armE - I, armN - I], [armW + I, armN - I], [armW + I, north - I],
  ];
  line.forEach((a, i) => pane(a, line[(i + 1) % line.length], first, top, { seed: 100 + i, frit: [0, 3, 6, 9].includes(i) ? 0.14 : 0.1 }));
  deck(line, [], top, 0x85827d);
  deck(line, [], first, 0x9a9a96);

  // The screens: rods hung 0.6 m out, running on past the roof.
  const sheets = { position: [], normal: [], uv: [] };
  const screen = (a, b, y0, y1) => {
    const p = W(a[0], 0, a[1]), q = W(b[0], 0, b[1]), l = Math.hypot(q[0] - p[0], q[2] - p[2]), n = [-(q[2] - p[2]) / l, 0, (q[0] - p[0]) / l];
    for (const [o, y, u] of [[p, y0, 0], [q, y0, l], [q, y1, l], [p, y0, 0], [q, y1, l], [p, y1, 0]]) {
      sheets.position.push(o[0], y, o[2]);
      sheets.normal.push(...n);
      sheets.uv.push(u, y);
    }
  };
  const low = first + floor + 0.9, strip = 3.05;
  screen([west, north - strip], [west, south + strip], low, NYT.side);
  screen([armW, armS], [armE, armS], low, NYT.screen);
  screen([east, south + strip], [east, north - strip], podium + 1.5, NYT.side);
  screen([armE, armN], [armW, armN], low, NYT.screen);
  const g = new T.BufferGeometry();
  for (const [name, list] of Object.entries(sheets)) g.setAttribute(name, new T.Float32BufferAttribute(list, name === "uv" ? 2 : 3));
  const veil = new T.Mesh(g, rods());
  veil.receiveShadow = true;
  veil.renderOrder = 2;
  group.add(veil);
  // Steel that holds the screens where they run free above the roof.
  const lattice = (a, b, y1, inward) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 4.57);
    for (let i = 0; i <= n; i++) {
      const e = a[0] + ((b[0] - a[0]) * i) / n + inward[0] * 0.5, m = a[1] + ((b[1] - a[1]) * i) / n + inward[1] * 0.5;
      strut([e, top - 1, m], [e, y1 - 0.4, m], 0.2, 0xc9ccca);
      strut([e + inward[0] * 5, top, m + inward[1] * 5], [e, top + 13, m], 0.16, 0xc9ccca);
    }
    for (let y = top + 4.2; y < y1; y += 8.4) strut([a[0] + inward[0] * 0.5, y, a[1] + inward[1] * 0.5], [b[0] + inward[0] * 0.5, y, b[1] + inward[1] * 0.5], 0.14, 0xc9ccca);
  };
  lattice([west, north - strip], [west, south + strip], NYT.side, [1, 0]);
  lattice([east, south + strip], [east, north - strip], NYT.side, [-1, 0]);
  lattice([armW, armS], [armE, armS], NYT.screen, [0, 1]);
  lattice([armW, armN], [armE, armN], NYT.screen, [0, -1]);

  // Exposed steel in the four notches: columns, a beam at every floor and
  // pairs of slender rods crossing over two storeys.
  for (const [e0, e1, n, side] of [[west + I, armW, north - I, 1], [armE, east - I, north - I, 1], [west + I, armW, south + I, -1], [armE, east - I, south + I, -1]]) {
    const plane = n + side * 0.75, outer = e0 < 20 ? e0 + 0.4 : e1 - 0.4, inner = e0 < 20 ? e1 - 0.3 : e0 + 0.3;
    for (const e of [outer, inner]) box(e, top / 2 + 1, plane, 0.76, top + 2, 0.76, STEEL);
    for (let k = 0; k <= floors; k++) {
      const y = first + k * floor;
      if (e0 > 20 && y < podium - 2) continue;
      box((e0 + e1) / 2, y - 0.2, plane, e1 - e0, 0.42, 0.3, STEEL);
      if (k % 2 || k + 2 > floors) continue;
      const a = outer, b = inner;
      for (const o of [-0.13, 0.13]) {
        strut([a, y, plane + o], [b, y + floor * 2, plane + o], 0.075, 0xaab0b3, "round");
        strut([b, y, plane + o], [a, y + floor * 2, plane + o], 0.075, 0xaab0b3, "round");
      }
    }
  }
  // Mast: from the 51st floor to 319 m.
  const mast = new T.Mesh(new T.CylinderGeometry(0.12, 1.2, NYT.tip - top, 14), new T.MeshStandardMaterial({ color: 0xe6e6e2, roughness: 0.4, metalness: 0.2 }));
  mast.position.set(...W(23.6, (NYT.tip + top) / 2, 22.6));
  mast.castShadow = true;
  group.add(mast);
  box(23.6, top + 4.5, 22.6, 22, 9, 24, 0x8e9294);
  box(23.6, top + 9.2, 22.6, 23, 0.4, 25, PALE);
  // Window-washing rig.
  box(12, top + 2, 38, 5, 2.4, 2.4, 0xb9bcbb);
  strut([12, top + 3, 38], [4, top + 11, 42], 0.5, 0xb9bcbb);

  // --- pavement: recessed glass lobby behind free-standing columns
  const hallway = { base: 0, floor: first, kind: GARDEN_HALL, panel: 1.524 }, R = 5.2;
  const base = [
    [west + R, north - 1.4], [west + R, south + 1.4], [armW + 1, south + 1.4], [armW + 1, armS + 2.6], [armE - 1, armS + 2.6], [armE - 1, south + 1.4], [east, south + 1.4],
  ], back = [[east, north - 1.4], [armE - 1, north - 1.4], [armE - 1, armN - 2.6], [armW + 1, armN - 2.6], [armW + 1, north - 1.4], [west + R, north - 1.4]];
  for (const run of [base, back]) for (let i = 1; i < run.length; i++) pane(run[i - 1], run[i], 0, first, { ...hallway, seed: 120 + (run === base ? 0 : 20) + i });
  for (const n of [4.4, 16.6, 28.8, 41]) {
    box(west + 1.1, first / 2, n, 0.76, first, 0.76, STEEL);
    box(west + 1.1, first + floor / 2, n, 0.76, floor, 0.3, STEEL);
    strut([west + 1.1, 6.1, n], [west + R, first - 0.4, n], 0.12, STEEL);
  }
  for (const e of [16.4, 30.8]) for (const n of [armS + 1, armN - 1]) box(e, first / 2, n, 0.76, first, 0.76, STEEL);
  for (const [n0, n1] of [[south, north]]) {
    box(west + 0.45, first - 0.25, (n0 + n1) / 2, 0.4, 0.55, n1 - n0, STEEL);
    box(west + 0.35, first + floor, (n0 + n1) / 2, 0.5, 0.5, n1 - n0, STEEL);
  }
  for (const n of [armS + 0.4, armN - 0.4]) for (const y of [first - 0.25, first + floor]) box((armW + armE) / 2, y, n, armE - armW, 0.5, 0.4, STEEL);
  // Marquee of steel outriggers and slats, with the yellow work-lights.
  const marquee = (a0, a1, face, out, alongN) => {
    const at = (u, y, o, su, sy, so, color, kind) => (alongN ? box(face + o, y, u, so, sy, su, color, kind) : box(u, y, face + o, su, sy, so, color, kind)),
      depth = Math.abs(out), s = Math.sign(out);
    for (let u = a0; u <= a1 + 0.01; u += (a1 - a0) / Math.round((a1 - a0) / 3.05)) at(u, 6.4, out / 2, 0.09, 0.26, depth, STEEL);
    for (let o = 0.15; o < depth; o += 0.38) at((a0 + a1) / 2, 6.58, o * s, a1 - a0, 0.03, 0.12, 0xaeb7ba);
    at((a0 + a1) / 2, 6.45, out, a1 - a0, 0.2, 0.1, PALE);
    for (let u = a0 + 1.5; u < a1; u += 6.1) {
      at(u, 7.25, out - s * 0.5, 0.42, 0.42, 0.36, 0xd99a12);
      at(u, 6.85, out - s * 0.5, 0.08, 0.5, 0.08, DARK);
    }
  };
  marquee(south, north, west + 1, -4.2, true);
  marquee(armW - 13, armE + 14, armN - 0.6, 3.1, false);
  marquee(armW - 13, armE + 14, armS + 0.6, -3.1, false);
  // Entrances: a glazed box round the doors on the avenue and both streets.
  const doors = (e, n, ew, s) => {
    for (const u of [-3.3, -1.1, 1.1, 3.3]) box(e + (ew ? u : 0), 1.4, n + (ew ? 0 : u), 0.12, 2.8, 0.12, PALE);
    box(e + (ew ? 0 : s * 0.5), 2.85, n + (ew ? s * 0.5 : 0), ew ? 6.9 : 1.6, 0.16, ew ? 1.6 : 6.9, PALE);
    for (const u of [-2.2, 0, 2.2]) for (const k of [-0.12, 0.12]) box(e + (ew ? u + k : s * 0.08), 1.15, n + (ew ? s * 0.08 : u + k), 0.035, 1.1, 0.035, 0xe9ecec);
  };
  doors(west + R - 0.1, 22.7, false, -1);
  doors(23.6, armN - 2.5, true, 1);
  doors(23.6, armS + 2.5, true, -1);
  for (let n = 1; n < north; n += 3.05) box(west - 3.6, 0.5, n, 0.26, 1, 0.26, 0xa9adad, "round");
  const plate = { group, P: (l, u, off, y) => { const [x, z] = l.at(u, off); return [x, y, z]; } };
  sign(plate, renderer, straight(pt(west + R, north), pt(west + R, south)), north - 22.7, 0.95, 3.25, 4.6, 0.46, "620 EIGHTH AVENUE", { ground: "#3b4043", ink: "#e4e6e4" });

  // --- the low east wing round an open birch garden
  const X = 121.2, S0 = -8.4, S1 = 49.6, wing = { seed: 140, frit: 0.12, lit: 0.85 }, C = [63, 84.3, 9, 30.3];
  pane([east, S0], [X, S0], first, podium, { ...wing, seed: 141 });
  pane([X, S1], [east, S1], first, podium, { ...wing, seed: 142 });
  pane([east, south], [east, S0], 0, podium, { ...wing, seed: 143 });
  pane([east, S1], [east, north], 0, podium, { ...wing, seed: 144 });
  pane([X - 1, S0], [X, S1], podium - 1, podium, { ...wing });
  box(X - 0.2, podium / 2, (S0 + S1) / 2, 0.3, podium, S1 - S0, 0x9a9d9d);
  pane([east, S0 + 0.8], [74.3, S0 + 0.8], 0, first, { ...hallway, seed: 151 });
  pane([X, S1 - 0.8], [74.3, S1 - 0.8], 0, first, { ...hallway, seed: 152 });
  pane([74.3, S1 - 0.8], [east, S1 - 0.8], 0, first, { ...hallway, seed: 153 });
  // Loading dock and louvres at the back of 40th Street.
  box((74.3 + X) / 2, 7.2, S0 + 0.5, X - 74.3, 4.2, 0.3, 0x6d7478);
  for (let k = 0; k < 14; k++) box((74.3 + X) / 2, 5.4 + k * 0.28, S0 + 0.3, X - 74.3, 0.07, 0.12, STEEL);
  for (let i = 0; i < 6; i++) {
    const e = 74.3 + ((X - 74.3) * (i + 0.5)) / 6;
    box(e, 2.6, S0 + 0.7, (X - 74.3) / 6 - 0.9, 5.1, 0.2, i % 2 ? 0x565c60 : 0x81888b);
    for (let k = 0; k < 16; k++) box(e, 0.4 + k * 0.3, S0 + 0.58, (X - 74.3) / 6 - 1, 0.05, 0.05, 0x9aa1a4);
  }
  for (let e = east; e <= X + 0.1; e += (X - east) / 8) for (const n of [S0 + 0.05, S1 - 0.05]) {
    box(Math.min(e + 0.38, X - 0.38), podium / 2 + 0.4, n, 0.6, podium + 0.8, 0.6, STEEL);
  }
  for (const n of [S0, S1]) for (const y of [first, first + floor, first + floor * 2, podium]) box((east + X) / 2, y, n - Math.sign(n) * 0.05, X - east, 0.42, 0.45, STEEL);
  const [c0, c1, d0, d1] = C, court = [[c0, d0], [c1, d0], [c1, d1], [c0, d1]];
  deck([[east, S0], [X, S0], [X, S1], [east, S1]], [court], podium, 0x8b8a86);
  deck(court, [], 0.25, 0x4f5f33);
  court.forEach((a, i) => { const b = court[(i + 1) % 4]; pane(b, a, 0, podium, { ...wing, base: 0, floor: podium / 5, seed: 160 + i }); });
  box(100, podium + 2, 20, 18, 4, 14, 0x90959a);
  // Seven birches, fifteen metres tall.
  const leaves = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: 0x9aa04e, roughness: 0.9, flatShading: true }), 7 * 14);
  const o = new T.Object3D();
  for (let i = 0; i < 7; i++) {
    const e = 67 + (i % 4) * 4.6 + (i > 3 ? 2 : 0), n = i > 3 ? 24 : 15;
    strut([e, 0, n], [e + 0.5, 14, n + 0.4], 0.2, 0xe6e2d6, "round");
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4 + i, r = 1.7 * (1 - k / 17);
      o.position.set(...W(e + 0.3 + Math.cos(a) * r, 5.5 + k * 0.72, n + Math.sin(a) * r));
      o.scale.set(1.1, 0.75, 1.1).multiplyScalar(1.05 - k * 0.035);
      o.rotation.set(a, a * 2, 0);
      o.updateMatrix();
      leaves.setMatrixAt(i * 14 + k, o.matrix);
    }
  }
  leaves.castShadow = leaves.receiveShadow = true;
  group.add(leaves, glass.mesh(), deckMesh(), ...meshes());
}

export function build(renderer) {
  const group = new T.Group();
  oneBryant(renderer, group);
  eighthAvenue(renderer, group);
  return group;
}
