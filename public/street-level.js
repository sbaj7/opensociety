import * as T from "./three.module.min.js";
import { INTERIOR } from "./shopfront.js?v=town1";
// The ground floor of every ordinary building: shops with real depth behind
// the glass, painted signs, lobbies, roll-down gates and service doors. All of
// it is worked out per pixel from the wall's own length, so nothing is cut at
// a corner and a new building needs no artwork.
export const NAMES = [
  // Clothing first: these windows get mannequins.
  "TAILOR", "MENSWEAR", "VINTAGE", "SHOES & REPAIR", "BRIDAL", "KNITS & YARN", "HATS", "UNIFORMS",
  "SAMPLE SALE", "LEATHER GOODS", "DENIM", "FORMALWEAR",
  "DELI & GROCERY", "PHARMACY", "DRY CLEANERS", "HARDWARE", "PIZZA", "COFFEE", "WINE & SPIRITS", "BAGELS",
  "FLOWERS", "BOOKS", "OPTICIAN", "LOCKSMITH", "NOODLES", "BAKERY", "LAUNDROMAT", "FABRICS & TRIM",
  "LIGHTING", "RUGS", "FRAMES", "PRINT SHOP", "CAMERAS", "PIANOS", "NAILS", "BARBER",
  "TOYS", "FISH MARKET", "FRUIT & VEG", "SALAD BAR", "ART SUPPLIES", "BICYCLES", "RECORDS", "STATIONERY",
  "PET SUPPLY", "TEA HOUSE", "BUTTONS", "KITCHENWARE",
];
const COLS = 4, ROWS = NAMES.length / COLS;
export function signAtlas(anisotropy = 1) {
  const c = document.createElement("canvas"), W = 512, H = 64;
  c.width = W * COLS;
  c.height = H * ROWS;
  const x = c.getContext("2d");
  x.fillStyle = "#000";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  const faces = ["700 46px Helvetica, Arial, sans-serif", "600 46px Georgia, serif", "italic 700 46px Georgia, serif", "700 44px 'Arial Narrow', Arial, sans-serif"];
  NAMES.forEach((name, i) => {
    x.font = faces[(i * 7) % 4];
    x.fillText(name, ((i % COLS) + 0.5) * W, (Math.floor(i / COLS) + 0.54) * H, W - 40);
  });
  const t = new T.CanvasTexture(c);
  t.anisotropy = anisotropy;
  return t;
}
// Per-vertex wall facts: metres along this wall as read from outside, the
// wall's length, the building's own height, and a seed.
export function measure(geometry, id, height) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, edge = new Float32Array(p.count * 4);
  const seed = (id % 997) + 1;
  for (let i = 0; i + 2 < p.count; ) {
    if (Math.abs(n.getY(i)) > 0.5) { i += 3; continue; }
    const ax = n.getZ(i), az = -n.getX(i);
    let low = Infinity, high = -Infinity;
    const u = [];
    for (let k = 0; k < 6; k++) {
      u[k] = p.getX(i + k) * ax + p.getZ(i + k) * az;
      low = Math.min(low, u[k]);
      high = Math.max(high, u[k]);
    }
    for (let k = 0; k < 6; k++) edge.set([u[k] - low, high - low, height, seed], (i + k) * 4);
    i += 6;
  }
  geometry.setAttribute("edge", new T.Float32BufferAttribute(edge, 4));
  return geometry;
}
const f = (v) => v.toFixed(2);
export const VERTEX = {
  head: "attribute vec4 edge;\nvarying vec4 vEdge;\nvarying vec2 vSpan;\nvarying vec3 vWallOut;",
  body: `vEdge = edge;
vSpan = vec2(modelMatrix[3].y, modelMatrix[3].y + length(modelMatrix[1].xyz) * edge.z);
vWallOut = mat3(modelMatrix) * normal;`,
};
export const street = (SHOP) => /* glsl */ `
varying vec4 vEdge;
varying vec2 vSpan;
varying vec3 vWallOut;
uniform sampler2D signs;
uniform float uClock;
${INTERIOR}
struct Front { vec3 color; float cover, rough, metal; vec3 glow; };
float inside(vec2 p, vec2 a, vec2 b) { vec2 s = step(a, p) * step(p, b); return s.x * s.y; }
// q: metres along the wall and up from the pavement.
Front groundFloor(vec2 q, float len, float top, float id, vec3 at, vec3 outward, vec3 stone) {
  Front o = Front(stone, 0.0, 0.88, 0.0, vec3(0.0));
  // Narrow returns stay plain masonry.
  if (len < 2.6) return o;
  float tall = step(62.0, top), unit = mix(5.2 + 2.6 * h1(id), 7.6, tall), n = max(1.0, floor(len / unit + 0.5)),
    w = len / n, i = min(n - 1.0, floor(q.x / w)), x = q.x - i * w, key = id * 1.37 + i * 7.31 + floor(len) * 0.61,
    pick = h1(key), wide = w - 0.7, range = distance(at, cameraPosition), near = 1.0 - smoothstep(35.0, 95.0, range),
    blur = max(fwidth(q.y), 0.004);
  vec2 p = vec2(x - 0.35, q.y);
  vec3 sight = normalize(at - cameraPosition), across = normalize(vec3(outward.z, 0.0, -outward.x));
  vec3 d = vec3(dot(sight, across), sight.y, abs(dot(sight, normalize(outward))));
  // Stone course over the shops, and a plinth along the pavement.
  o.color *= 1.0 - 0.45 * smoothstep(blur, 0.0, abs(q.y - ${f(SHOP - 0.36)}) - 0.02) + 0.08 * step(${f(SHOP - 0.3)}, q.y);
  o.color *= mix(1.0, 0.62, step(q.y, 0.42));
  // Ashlar joints, each block a slightly different cut.
  vec2 block = vec2(q.x / 0.92 + 0.5 * mod(floor(q.y / 0.46), 2.0), q.y / 0.46), gap = (0.5 - abs(fract(block) - 0.5)) * vec2(0.92, 0.46);
  float fine = 1.0 - smoothstep(0.02, 0.09, blur);
  o.color *= mix(1.0, (0.9 + 0.18 * h2(floor(block) + id)) * (1.0 - 0.38 * (1.0 - smoothstep(0.004, 0.012 + blur, min(gap.x, gap.y)))), fine);
  stone = o.color;
  if (p.x < 0.0 || p.x > wide) return o;
  bool lobby = n > 1.5 ? i == floor(n * 0.5) : pick > 0.7;
  if (lobby) {
    // A framed entrance: stone reveal, pair of glazed doors, warm hall.
    float mid = abs(p.x - wide * 0.5), half_ = min(1.25 + tall * 0.7, wide * 0.42), head = 3.05 + tall * 0.6;
    o.color = stone * mix(1.12, 0.7, smoothstep(0.0, 0.05, abs(mid - half_ - 0.24) - 0.2));
    if (mid < half_ && q.y < head) {
      float frame = max(step(half_ - 0.08, mid), max(step(mid, 0.035), max(step(head - 0.09, q.y), max(step(abs(q.y - 2.3), 0.04), step(q.y, 0.2)))));
      float bar = step(abs(mid - 0.13), 0.015) * step(0.8, q.y) * step(q.y, 1.5);
      shopKind = 2.0;
      vec3 hall = near > 0.0 ? interior(vec3(p.x, q.y, 0.0), d, wide, head, key, 0.0) : vec3(0.5, 0.42, 0.32);
      o = Front(mix(vec3(0.02), vec3(0.09, 0.075, 0.05), frame), 1.0, mix(0.06, 0.4, frame), frame * 0.5, hall * vec3(0.95, 0.74, 0.5) * 0.5 * (1.0 - frame));
      o.color = mix(o.color, vec3(0.5, 0.42, 0.28), bar);
    } else o.cover = 0.0;
    return o;
  }
  float head = 3.35, kind = h1(key + 3.0);
  bool gate = pick < 0.13, service = pick > 0.93 && tall < 0.5;
  if (service) {
    // Loading bay or party door.
    float door = inside(p, vec2(wide * 0.5 - 1.3, 0.0), vec2(wide * 0.5 + 1.3, 3.0));
    float slat = smoothstep(0.35, 0.5, abs(fract(q.y / 0.5) - 0.5));
    o.color = mix(stone, vec3(0.12, 0.15, 0.16) * (1.0 - 0.5 * slat * near), door);
    o.cover = door;
    o.rough = mix(0.88, 0.6, door);
    return o;
  }
  // Signs: one name per shop, on its own ground colour.
  float name = floor(h2(vec2(id * 0.731 + i * 3.17, len * 1.93 + 0.7)) * ${f(NAMES.length)});
  vec3 board = h1(key + 8.0) < 0.34 ? vec3(0.018, 0.02, 0.024) : h1(key + 8.0) < 0.5 ? vec3(0.60, 0.57, 0.50)
    : h1(key + 8.0) < 0.62 ? vec3(0.20, 0.02, 0.025) : h1(key + 8.0) < 0.76 ? vec3(0.015, 0.075, 0.05)
    : h1(key + 8.0) < 0.9 ? vec3(0.02, 0.05, 0.14) : vec3(0.42, 0.22, 0.03);
  vec3 ink = dot(board, vec3(0.33)) > 0.4 ? vec3(0.03) : h1(key + 9.0) < 0.6 ? vec3(0.85, 0.82, 0.74) : vec3(0.86, 0.60, 0.22);
  vec3 steel = kind < 0.5 ? vec3(0.02, 0.022, 0.025) : kind < 0.75 ? board * 0.7 : vec3(0.2, 0.19, 0.17);
  if (q.y > head + 0.08) {
    float edge = max(step(q.y, head + 0.13), step(${f(SHOP - 0.46)}, q.y));
    if (q.y > ${f(SHOP - 0.4)}) return o;
    vec2 cell = vec2((p.x - wide * 0.5) / 3.4 + 0.5, (q.y - head - 0.15) / 0.52);
    vec2 slot = vec2(mod(name, ${f(COLS)}), ${f(ROWS - 1)} - floor(name / ${f(COLS)}));
    vec2 grid = vec2(${f(COLS)}, ${f(ROWS)}), uv = (slot + clamp(cell, 0.02, 0.98)) / grid;
    float ink_ = textureGrad(signs, uv, dFdx(q) / vec2(3.4, 0.52) / grid, dFdy(q) / vec2(3.4, 0.52) / grid).r;
    ink_ *= inside(cell, vec2(0.0), vec2(1.0)) * (gate ? 0.55 : 1.0);
    o = Front(mix(board, ink, ink_) * (1.0 - 0.4 * edge), 1.0, 0.45, 0.0, vec3(0.0));
    // Two shops in five light their letters.
    if (!gate && h1(key + 12.0) > 0.6) o.glow = ink * ink_ * 0.9;
    return o;
  }
  if (gate) {
    float rib = abs(fract(q.y / 0.11) - 0.5) * 2.0, tag = h2(vec2(floor(p.x * 3.0), floor(q.y * 3.0)) + key);
    o = Front(vec3(0.21, 0.215, 0.22) * mix(0.82, 0.55 + 0.55 * rib, near), 1.0, 0.5, 0.35, vec3(0.0));
    o.color *= 0.9 + 0.1 * tag;
    return o;
  }
  // Glass over a low bulkhead, with the shop door at one end.
  float side = h1(key + 14.0) < 0.5 ? p.x : wide - p.x, door = step(side, 1.15), sill = mix(0.48, 0.16, door);
  float rail = max(1.0, ceil((wide - 1.15) / 1.9)), pane = (wide - 1.15) / rail,
    post = door > 0.5 ? min(side, 1.15 - side) : abs(fract((side - 1.15) / pane + 0.5) - 0.5) * pane;
  float frame = max(step(post, 0.04), max(step(head - 0.08, q.y), max(step(abs(q.y - 2.6), 0.035), step(q.y, sill))));
  if (door > 0.5) frame = max(frame, step(abs(side - 0.2), 0.02) * step(0.85, q.y) * step(q.y, 1.35));
  shopKind = door > 0.5 ? 2.0 : name < 12.0 ? 0.3 : 0.9;
  vec3 room = near > 0.0 ? interior(vec3(p.x, q.y, 0.0), d, wide, head, key, near) : vec3(0.55, 0.47, 0.37);
  if (near > 0.0 && near < 1.0) room = mix(vec3(0.55, 0.47, 0.37), room, near);
  float lit = h1(key + 30.0) > 0.12 ? 0.62 : 0.05;
  o = Front(mix(vec3(0.012), steel, frame), 1.0, mix(0.06, 0.5, frame), 0.0, room * vec3(1.12, 0.93, 0.70) * lit * (1.0 - frame));
  return o;
}`;
