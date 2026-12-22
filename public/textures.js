import { finishRoad } from "./road-surface.js?v=1";
import { WALK_AGE, WALL_AGE } from "./weather.js?v=age1";
import { VERTEX, signAtlas, street } from "./street-level.js?v=town1";
import { clock } from "./shopfront.js?v=town1";
import * as T from "./three.module.min.js";
// Procedural surfaces at real scale. Facade tiles span 12 m (four 3 m bays)
// by 14 m (four 3.5 m floors). Ground floors use a 4.6 m storefront band.
// Colour maps are light neutrals multiplied by the building colour, so shared
// edits recolour a building without losing its material.

export const BAY = 12,
  FLOOR = 14,
  SHOP = 4.6;

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
// One draw call paints colour, roughness/metalness (G/B) and glow together.
function layers(w, h) {
  const make = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c.getContext("2d");
  };
  const color = make(),
    orm = make(),
    glow = make();
  glow.fillStyle = "#000";
  glow.fillRect(0, 0, w, h);
  return {
    color,
    orm,
    glow,
    rect(x, y, rw, rh, c, rough = 0.9, metal = 0, light) {
      color.fillStyle = c;
      color.fillRect(x, y, rw, rh);
      orm.fillStyle = `rgb(255,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
      orm.fillRect(x, y, rw, rh);
      if (light) {
        glow.fillStyle = light;
        glow.fillRect(x, y, rw, rh);
      }
    },
  };
}
const gray = (v) => {
  v = Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${v},${v},${v})`;
};
function grain(ctx, w, h, rand, amount, size = 1) {
  const img = ctx.getImageData(0, 0, w, h),
    d = img.data;
  for (let y = 0; y < h; y += size)
    for (let x = 0; x < w; x += size) {
      const n = (rand() - 0.5) * amount;
      for (let j = 0; j < size && y + j < h; j++)
        for (let i = 0; i < size && x + i < w; i++) {
          const k = ((y + j) * w + x + i) * 4;
          d[k] += n;
          d[k + 1] += n;
          d[k + 2] += n;
        }
    }
  ctx.putImageData(img, 0, 0);
}
function stains(ctx, w, h, rand, count, alpha) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = 6 + rand() * 40,
      g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(30,28,26,${alpha * rand()})`);
    g.addColorStop(1, "rgba(30,28,26,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
// Glass reads the sky: a vertical gradient with a soft diagonal sheen.
function pane(L, x, y, w, h, rand, lit, metal = 0.1) {
  const g = L.color.createLinearGradient(x, y, x + w * 0.4, y + h);
  const top = 105 + rand() * 45;
  g.addColorStop(0, gray(top));
  g.addColorStop(0.55, gray(top * 0.7));
  g.addColorStop(1, gray(top * 0.55));
  L.rect(x, y, w, h, "#000", 0.08, metal);
  L.color.fillStyle = g;
  L.color.fillRect(x, y, w, h);
  if (rand() < 0.22) {
    // Blinds or curtains drawn partway.
    const drop = h * (0.15 + rand() * 0.45);
    L.rect(x, y, w, drop, gray(115 + rand() * 40), 0.7, 0);
  }
  if (lit) {
    const warm = ["#b88f55", "#c9a06a", "#a8783e", "#9aa4b4"][
      Math.floor(rand() * 4)
    ];
    L.glow.fillStyle = warm;
    L.glow.fillRect(x, y, w, h);
    L.color.fillStyle = "rgba(255,225,180,.3)";
    L.color.fillRect(x, y, w, h);
  }
}
const SIZE = 512,
  PX = SIZE / 4; // pixels per bay and per floor

function brick(seed, fireEscape) {
  const rand = seeded(seed),
    L = layers(SIZE, SIZE);
  L.rect(0, 0, SIZE, SIZE, gray(190), 0.92);
  // Running bond: 1 px mortar, 3 px courses, staggered headers.
  for (let y = 0; y < SIZE; y += 4) {
    const shift = (y / 4) % 2 ? 0 : 5;
    for (let x = -shift; x < SIZE; x += 10)
      L.color.fillStyle = gray(200 + (rand() - 0.5) * 46),
        L.color.fillRect(x, y, 9, 3);
  }
  for (let f = 0; f < 4; f++)
    for (let b = 0; b < 4; b++) {
      const x = b * PX + 38,
        y = f * PX + 26,
        w = 52,
        h = 78;
      L.rect(x - 6, y - 10, w + 12, 9, gray(236), 0.8); // stone lintel
      L.rect(x - 5, y + h, w + 10, 6, gray(228), 0.8); // sill
      L.rect(x - 3, y - 2, w + 6, h + 3, gray(240), 0.6); // frame
      pane(L, x, y, w, h / 2 - 2, rand, rand() < 0.16);
      pane(L, x, y + h / 2 + 1, w, h / 2 - 1, rand, rand() < 0.12);
    }
  if (fireEscape) {
    const ink = "rgb(32,32,36)";
    for (let f = 0; f < 4; f++) {
      const y = f * PX + 104;
      L.rect(PX + 20, y, PX * 2 - 40, 5, ink, 0.6, 0.6);
      L.rect(PX + 20, y - 26, PX * 2 - 40, 2, ink, 0.6, 0.6);
      for (let x = PX + 20; x < PX * 3 - 20; x += 8)
        L.rect(x, y - 26, 1, 26, ink, 0.6, 0.6);
      for (let s = 0; s < 22; s++)
        L.rect(PX + 60 + s * 3, y - 4 - s * 5.6, 8, 2, ink, 0.6, 0.6);
    }
  }
  stains(L.color, SIZE, SIZE, rand, 26, 0.18);
  grain(L.color, SIZE, SIZE, rand, 16);
  return L;
}
function limestone(seed) {
  const rand = seeded(seed),
    L = layers(SIZE, SIZE);
  L.rect(0, 0, SIZE, SIZE, gray(222), 0.85);
  for (let y = 0; y < SIZE; y += 16)
    for (let x = (y / 16) % 2 ? -20 : 0; x < SIZE; x += 40) {
      L.color.fillStyle = gray(222 + (rand() - 0.5) * 18);
      L.color.fillRect(x + 1, y + 1, 39, 15);
    }
  for (let f = 0; f < 4; f++) {
    L.rect(0, f * PX + PX - 10, SIZE, 7, gray(240), 0.8); // belt course
    L.rect(0, f * PX + PX - 3, SIZE, 3, gray(150), 0.9);
    for (let b = 0; b < 4; b++) {
      const x = b * PX + 30,
        y = f * PX + 18,
        w = 68,
        h = 84;
      L.rect(x - 4, y - 4, w + 8, h + 8, gray(205), 0.7);
      for (const [px, pw] of [
        [x, w / 2 - 2],
        [x + w / 2 + 2, w / 2 - 2],
      ])
        pane(L, px, y, pw, h, rand, rand() < 0.14);
    }
  }
  stains(L.color, SIZE, SIZE, rand, 40, 0.12);
  grain(L.color, SIZE, SIZE, rand, 10);
  return L;
}
function curtain(seed) {
  const rand = seeded(seed),
    L = layers(SIZE, SIZE);
  for (let f = 0; f < 4; f++) {
    const y = f * PX;
    L.rect(0, y + PX - 24, SIZE, 24, gray(85), 0.35, 0.7); // spandrel
    for (let m = 0; m < 8; m++) {
      const x = m * 64;
      pane(L, x + 2, y, 60, PX - 26, rand, rand() < 0.13, 0.45);
      L.rect(x, y, 3, PX, gray(175), 0.3, 0.9); // mullion
    }
    L.rect(0, y + PX - 26, SIZE, 3, gray(175), 0.3, 0.9);
  }
  grain(L.color, SIZE, SIZE, rand, 6);
  return L;
}
function prewar(seed) {
  const rand = seeded(seed),
    L = layers(SIZE, SIZE);
  L.rect(0, 0, SIZE, SIZE, gray(205), 0.9);
  for (let y = 0; y < SIZE; y += 4)
    for (let x = (y / 4) % 2 ? -4 : 0; x < SIZE; x += 9)
      L.color.fillStyle = gray(205 + (rand() - 0.5) * 30),
        L.color.fillRect(x, y, 8, 3);
  for (let b = 0; b < 4; b += 2) L.rect(b * PX + 120, 0, 16, SIZE, gray(232), 0.8); // pilasters
  for (let f = 0; f < 4; f++)
    for (let b = 0; b < 4; b++) {
      const x = b * PX + 34,
        y = f * PX + 24,
        w = 56,
        h = 80;
      L.rect(x - 10, y - 16, w + 20, 12, gray(238), 0.8); // window hood
      L.rect(x - 7, y - 4, w + 14, 2, gray(160), 0.9);
      L.rect(x - 6, y + h, w + 12, 8, gray(236), 0.8);
      L.rect(x - 3, y - 2, w + 6, h + 3, gray(248), 0.6);
      pane(L, x, y, w, h * 0.55, rand, rand() < 0.15);
      pane(L, x, y + h * 0.55 + 2, w, h * 0.45 - 2, rand, rand() < 0.1);
    }
  stains(L.color, SIZE, SIZE, rand, 30, 0.16);
  grain(L.color, SIZE, SIZE, rand, 14);
  return L;
}
function roof(seed) {
  const rand = seeded(seed),
    n = 512,
    L = layers(n, n);
  L.rect(0, 0, n, n, gray(150), 0.95);
  grain(L.color, n, n, rand, 60, 2);
  for (let i = 0; i < 9; i++) {
    const x = rand() * n,
      y = rand() * n,
      w = 30 + rand() * 90,
      h = 30 + rand() * 90,
      v = rand();
    if (v < 0.4) L.rect(x, y, w, h, gray(175), 0.8); // patched membrane
    else if (v < 0.7) {
      L.rect(x, y, w * 0.5, h * 0.4, gray(215), 0.4, 0.8); // HVAC
      L.rect(x + 3, y + 3, w * 0.5 - 6, 3, gray(120), 0.4, 0.8);
    } else L.rect(x, y, 36, 36, gray(95), 0.9); // water tank base
  }
  stains(L.color, n, n, rand, 50, 0.25);
  return L;
}
function concrete(seed) {
  // Sidewalk flags are 5 ft (1.52 m). This tile spans 6.1 m.
  const rand = seeded(seed),
    n = 512,
    L = layers(n, n);
  L.rect(0, 0, n, n, gray(200), 0.9);
  const f = n / 4;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      L.color.fillStyle = gray(196 + (rand() - 0.5) * 22);
      L.color.fillRect(i * f + 2, j * f + 2, f - 3, f - 3);
    }
  grain(L.color, n, n, rand, 26);
  for (let i = 0; i < 140; i++) {
    L.color.fillStyle = `rgba(40,40,40,${0.2 + rand() * 0.4})`;
    L.color.beginPath();
    L.color.arc(rand() * n, rand() * n, 1 + rand() * 2.5, 0, 7);
    L.color.fill(); // gum and stains
  }
  stains(L.color, n, n, rand, 20, 0.15);
  return L;
}
function asphalt(seed) {
  // Spans 8 m, sampled in world space so segments join without seams.
  const rand = seeded(seed),
    n = 512,
    L = layers(n, n);
  L.rect(0, 0, n, n, gray(72), 0.85);
  grain(L.color, n, n, rand, 34);
  grain(L.color, n, n, rand, 14, 4);
  for (let i = 0; i < 6; i++) {
    const x = rand() * n,
      y = rand() * n;
    L.color.fillStyle = gray(rand() < 0.5 ? 58 : 84);
    L.color.fillRect(x, y, 40 + rand() * 140, 30 + rand() * 90); // patches
  }
  L.color.strokeStyle = "rgba(25,25,28,.7)";
  for (let i = 0; i < 10; i++) {
    let x = rand() * n,
      y = rand() * n;
    L.color.lineWidth = 0.6 + rand();
    L.color.beginPath();
    L.color.moveTo(x, y);
    for (let k = 0; k < 8; k++)
      L.color.lineTo((x += (rand() - 0.5) * 40), (y += (rand() - 0.5) * 40));
    L.color.stroke(); // cracks
  }
  stains(L.color, n, n, rand, 30, 0.3);
  return L;
}

export function surfaces(renderer, asphaltMap) {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const texture = (canvas, srgb = true) => {
    const t = new T.CanvasTexture(canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const bake = (L) => ({
    map: texture(L.color.canvas),
    orm: texture(L.orm.canvas, false),
    glow: texture(L.glow.canvas),
  });
  const styles = [
    { ...bake(brick(11, true)), tints: ["#b4644e", "#9c5444", "#c58a6a", "#8a4c3c"] },
    { ...bake(limestone(23)), tints: ["#e2d6bf", "#d4c7ae", "#cfc6b8"] },
    { ...bake(curtain(37)), tints: ["#9fb4c6", "#8c9aa6", "#b7c4cc"] },
    { ...bake(prewar(41)), tints: ["#d2b294", "#c9a27e", "#e0cfb8", "#b78a6c"] },
    { ...bake(brick(53, false)), tints: ["#e4ded3", "#c47a5c", "#a8735a"] },
  ];
  const signs = signAtlas(aniso),
    top = bake(roof(71)),
    walk = bake(concrete(83)),
    road = asphaltMap ? { map: asphaltMap } : bake(asphalt(97));

  // Walls sample by world height so stacked tiers keep true 3.5 m floors.
  function wall(style, color) {
    const s = styles[style];
    const m = new T.MeshStandardMaterial({
      color,
      map: s.map,
      roughnessMap: s.orm,
      metalness: 1,
      emissive: 0xffffff,
      emissiveMap: s.glow,
      emissiveIntensity: 0.75,
      envMapIntensity: 0.8,
    });
    m.map.repeat.set(1 / BAY, 1);
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        signs: { value: signs },
        uClock: clock,
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vFacadeY;\nvarying vec3 vAge;\n" + VERTEX.head)
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvAge = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFacadeY = vAge.y;\n" + VERTEX.body,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying float vFacadeY;
varying vec3 vAge;
${street(SHOP)}${WALL_AGE}`,
        )
        .replace(
          "#include <map_fragment>",
          `bool shop = vFacadeY < ${SHOP.toFixed(2)};
// Fit whole windows and whole storeys to each wall, under a plain parapet.
float from = max(${SHOP.toFixed(2)}, vSpan.x), cap = min(1.1, (vSpan.y - from) * 0.3), span = vSpan.y - from - cap;
// Keep these dimensions in step with flatiron-detail's physical window fittings.
float bayWidth = 2.48 + .17 * mod(vEdge.w,8.), storey = 3.13 + .13 * mod(vEdge.w,7.);
float across = max(1.0, floor(vEdge.y / bayWidth + 0.5)), rows = max(1.0, floor(span / storey + 0.5));
vec2 fUv = vec2(vEdge.x / max(vEdge.y, 0.1) * across + floor(mod(vEdge.w, 4.0)), (vFacadeY - from) / max(span, 0.1) * rows) / 4.0;
bool plain = !shop && (vFacadeY > vSpan.y - cap || span < 2.2 || vEdge.y < 1.4);
vec3 tone = diffuseColor.rgb;
Front front = Front(vec3(0.0), 0.0, 0.9, 0.0, vec3(0.0));
if (shop) {
  front = groundFloor(vec2(vEdge.x, vFacadeY), vEdge.y, vSpan.y, vEdge.w, vAge, vWallOut, tone * 0.66);
  diffuseColor.rgb = front.color;
} else if (plain) {
  // Cornice: a shadow line, a projecting band, then coping.
  float down = vSpan.y - vFacadeY;
  diffuseColor.rgb = tone * (down < 0.16 ? 0.95 : down < 0.24 ? 0.34 : down < 0.62 ? 0.80 : down < 0.7 ? 0.42 : 0.66);
} else {
  diffuseColor *= texture2D(map, fUv);
  // Weathered string courses break up tall walls at different levels.
  float level = (vFacadeY - from) * rows / max(span,.1);
  float band = abs(level - floor(rows * (.49 + .09 * mod(vEdge.w,4.))));
  float belt = 1. - smoothstep(.065,.10 + min(.09,fwidth(level)),band);
  diffuseColor.rgb = mix(diffuseColor.rgb, tone * (.64 + .23 * step(.025,band)), belt * step(5.,rows));
}
float shade = mix(0.55, 1.0, smoothstep(0.0, 9.0, vFacadeY));
diffuseColor.rgb = ageWall(diffuseColor.rgb * mix(shade, 1.0, front.cover), vAge, .8 - .55 * front.cover);`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `vec4 ormTex = shop ? vec4(1.0, front.rough, front.metal, 1.0) : plain ? vec4(1.0, 0.88, 0.0, 1.0) : texture2D(roughnessMap, fUv);
float roughnessFactor = roughness * ormTex.g;`,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          "float metalnessFactor = metalness * ormTex.b;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          `vec2 roomCell = floor(fUv * 4.);
float tenant = ageHash(roomCell + vec2(vEdge.w, 0.));
vec3 temperature = mix(vec3(.92,.75,.54),vec3(.79,.95,1.18),tenant);
totalEmissiveRadiance *= shop ? front.glow : plain ? vec3(0.) :
  texture2D(emissiveMap, fUv).rgb * temperature * smoothstep(.18,.54,tenant);`,
        );
    };
    m.customProgramCacheKey = () => "facade";
    return m;
  }
  function roofMaterial(color) {
    const m = new T.MeshStandardMaterial({
      color,
      map: top.map,
      roughness: 0.95,
      envMapIntensity: 0.4,
    });
    m.map.repeat.set(1 / 18, 1 / 18);
    return m;
  }
  // Planar mapping in world XZ for the ground plane.
  function ground(color) {
    const m = new T.MeshLambertMaterial({ color, map: walk.map });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vWXZ;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvWXZ = (modelMatrix * vec4(transformed, 1.0)).xz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vWXZ;${WALK_AGE}`)
        .replace(
          "#include <map_fragment>",
          "vec2 slab = slabs(vWXZ);\ndiffuseColor *= texture2D(map, slab / 6.096);\ndiffuseColor.rgb = ageWalk(diffuseColor.rgb, slab);",
        );
    };
    m.customProgramCacheKey = () => "ground";
    return m;
  }
  // Roads carry their surveyed width, lane count and direction per vertex.
  // Markings follow NYC practice: white 10 ft dashes with 30 ft gaps between
  // same-direction lanes, double yellow between opposing traffic.
  const roadMaterials = [];
  function roadMaterial(rank) {
    if (roadMaterials[rank]) return roadMaterials[rank];
    const m = new T.MeshStandardMaterial({
      map: road.map,
      polygonOffset: true,
      polygonOffsetFactor: -1 - rank,
      polygonOffsetUnits: -2 - rank * 2,
    });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
attribute vec2 lane;
attribute vec4 spec;
varying vec2 vWXZ, vLane;
varying vec4 vSpec;`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
vWXZ = (modelMatrix * vec4(transformed, 1.0)).xz;
vLane = lane;
vSpec = spec;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec2 vWXZ, vLane;
varying vec4 vSpec;
float stripe(float d, float w) {
  float f = fwidth(d) * 0.75;
  return 1.0 - smoothstep(w * 0.5 - f, w * 0.5 + f, abs(d));
}`,
        )
        .replace(
          "#include <map_fragment>",
          `vec3 surface = texture2D(map, vWXZ / ${asphaltMap ? "12.0" : "8.0"}).rgb;
float W = vSpec.x, Lg = vSpec.y, lanes = max(1.0, mod(vSpec.z, 16.0));
float park = floor(vSpec.z / 16.0), oneWay = vSpec.w;
float x = vLane.x, y = vLane.y;
float edge = min(x, W - x);
surface *= mix(0.72, 1.0, smoothstep(0.2, 0.55, edge));
surface = mix(surface, vec3(0.62, 0.6, 0.57), 1.0 - smoothstep(0.1, 0.2, edge));
float clear = 9.0;
float body = step(clear, y) * step(y, Lg - clear);
float left = park > 0.5 ? 2.44 : 0.0;
float right = park > 1.5 ? 2.44 : 0.0;
float tw = max(2.0, W - left - right);
float dash = step(fract(y / 12.192), 0.25);
float white = 0.0, yellow = 0.0;
if (oneWay > 0.5) {
  float lw = tw / lanes;
  float k = clamp(floor((x - left) / lw + 0.5), 1.0, max(1.0, lanes - 1.0));
  white = lanes > 1.5 ? stripe(x - left - k * lw, 0.15) * dash : 0.0;
} else {
  float c = left + tw * 0.5;
  yellow = stripe(x - c - 0.13, 0.12) + stripe(x - c + 0.13, 0.12);
  float per = max(1.0, floor(lanes * 0.5 + 0.01));
  float lw = tw * 0.5 / per;
  float side = x < c ? -1.0 : 1.0;
  float k = clamp(floor(abs(x - c) / lw + 0.5), 1.0, max(1.0, per - 1.0));
  white = per > 1.5 ? stripe(abs(x - c) - k * lw, 0.15) * dash : 0.0;
}
float wear = 0.65 + 0.35 * smoothstep(0.15, 0.4, surface.r);
surface = mix(surface, vec3(0.86, 0.86, 0.82), clamp(white * body * wear, 0.0, 1.0));
surface = mix(surface, vec3(0.93, 0.68, 0.12), clamp(yellow * body * wear, 0.0, 1.0));
diffuseColor.rgb *= surface;`,
        );
    };
    finishRoad(m, true);
    return (roadMaterials[rank] = m);
  }
  function roadGeometry(a, b, width, lanes, park, oneWay) {
    const [x, z] = a,
      [u, v] = b,
      len = Math.hypot(u - x, v - z),
      ax = (u - x) / len,
      az = (v - z) / len,
      nx = az,
      nz = -ax,
      ext = 3,
      h = width / 2;
    const corners = [
      [-ext, -h],
      [-ext, h],
      [len + ext, -h],
      [len + ext, h],
    ];
    const pos = [],
      lane = [],
      spec = [];
    for (const [s, l] of corners) {
      pos.push(x + ax * s + nx * l, 0.02, z + az * s + nz * l);
      lane.push(l + h, s);
      spec.push(width, len, lanes + 16 * park, oneWay ? 1 : 0);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(lane, 2));
    g.setAttribute("lane", new T.Float32BufferAttribute(lane, 2));
    g.setAttribute("spec", new T.Float32BufferAttribute(spec, 4));
    g.setAttribute(
      "normal",
      new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3),
    );
    g.setIndex([0, 1, 2, 2, 1, 3]);
    // Wind upward-facing.
    const p = g.attributes.position;
    const e1 = [p.getX(1) - p.getX(0), p.getZ(1) - p.getZ(0)],
      e2 = [p.getX(2) - p.getX(0), p.getZ(2) - p.getZ(0)];
    if (e1[0] * e2[1] - e1[1] * e2[0] > 0) g.setIndex([0, 2, 1, 2, 3, 1]);
    g.computeBoundingSphere();
    return g;
  }
  return {
    styles,
    wall,
    roofMaterial,
    ground,
    roadMaterial,
    roadGeometry,
  };
}
