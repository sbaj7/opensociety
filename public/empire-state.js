import * as T from "./three.module.min.js";
import { straight } from "./masonry.js?v=town1";
import { shopClock, shopGlass } from "./shopfront.js?v=town1";
import { weathered } from "./weather.js?v=age1";
// The Empire State Building (1931), lot 778052, in metres.
// Lot and mast roof: the city survey. Tier outlines: OpenStreetMap building
// parts, recentred on the lot. Levels: 1,050 ft to the 86th floor, 1,250 ft to
// the mast roof and 1,454 ft to the tip are published; 3.63 m a floor between
// the terraces fits them. Bays were counted on photographs.
export const LOT = 778052;
export const LEVEL = { base: 24.2, f21: 78.9, f25: 93.4, f30: 111.5, f72: 264, f81: 296.6, f85: 313, deck: 320, mast: 332.4, roof: 381, tip: 443.2 };
const FLOOR = 3.63, BAY = 1.5, STREET = 128.4, AVENUE = 58.27;
const Y = LEVEL;

// Local axes: x along 34th Street toward Fifth, z toward 33rd, from the
// surveyed corner of Fifth and 34th.
const CORNER = [437.22, -820.78], EAST = [0.8752, 0.4838];
const world = (x, z) => [CORNER[0] + x * EAST[0] - z * EAST[1], CORNER[1] + x * EAST[1] + z * EAST[0]];
const CENTRE = [-STREET / 2, AVENUE / 2];
const line = (a, b) => straight(world(...a), world(...b));

// ---- Materials -----------------------------------------------------------
const rand = ((s) => () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296)(1931);
const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}
// Smooth limestone ashlar with tight joints, 4.84 m by one storey.
function ashlar(g, w, h) {
  const rows = 4, r = h / rows;
  for (let i = 0; i < rows; i++)
    for (let k = -1; k < 4; k++) {
      const x = (k + (i % 2) / 2) * (w / 4);
      g.fillStyle = grey(222 + rand() * 22);
      g.fillRect(x, i * r, w / 4, r);
      g.fillStyle = grey(150, 0.55);
      g.fillRect(x, i * r, 1.4, r);
      g.fillRect(x, i * r, w / 4, 1.4);
    }
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = grey(rand() < 0.5 ? 190 : 250, 0.16);
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 2);
  }
}
// One window and its cast aluminium spandrel. Glass is half transparent so
// the shader can tell it from metal.
const SILL = 0.24, HEAD = 0.8;
function bay(g, w, h) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#6d6a69";
  g.fillRect(0, 0, w, h);
  const top = (1 - HEAD) * h, low = (1 - SILL) * h;
  // Spandrel relief: flutes behind a stepped chevron.
  const relief = (y0, y1) => {
    for (let x = 6; x < w - 6; x += 10) {
      g.fillStyle = grey(148);
      g.fillRect(x, y0, 3, y1 - y0);
      g.fillStyle = grey(64);
      g.fillRect(x + 4, y0, 3, y1 - y0);
    }
  };
  relief(low + 8, h);
  relief(0, top - 6);
  for (const [o, tone] of [[0, 60], [5, 172], [14, 96]]) {
    g.strokeStyle = grey(tone);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(w * 0.12, low + 16 + o);
    g.lineTo(w * 0.5, low + 44 + o);
    g.lineTo(w * 0.88, low + 16 + o);
    g.stroke();
  }
  g.fillStyle = grey(176);
  g.fillRect(0, low, w, 6);
  // Steel sash, painted the building's dull red.
  g.fillStyle = "#6e2f29";
  g.fillRect(4, top, w - 8, low - top);
  const mid = (top + low) / 2, pane = (y0, y1) => {
    g.clearRect(12, y0, w - 24, y1 - y0);
    g.fillStyle = "rgba(40,48,58,.5)";
    g.fillRect(12, y0, w - 24, y1 - y0);
  };
  pane(top + 7, mid - 3);
  pane(mid + 4, low - 8);
}
// A marble lobby seen through the doors: gilt centre, book-matched walls.
function hall(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#f7d9a0");
  sky.addColorStop(0.7, "#a87650");
  sky.addColorStop(1, "#5a3b2c");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = `rgba(70,34,26,${0.12 + 0.2 * (i % 2)})`;
    g.fillRect((i * w) / 9, h * 0.12, w / 9, h * 0.66);
  }
  g.fillStyle = "rgba(255,226,150,.8)";
  for (let i = -6; i <= 6; i++) {
    g.beginPath();
    g.moveTo(w / 2, h * 0.7);
    g.lineTo(w / 2 + i * 9 - 2, h * 0.2);
    g.lineTo(w / 2 + i * 9 + 2, h * 0.2);
    g.fill();
  }
}
// Plain names, all invented apart from the building's own.
const NAMES = ["EMPIRE STATE", "350 FIFTH AVENUE", "HALYARD COFFEE", "MERIDIAN BOOKS", "TILDEN & ROWE", "NORTHLIGHT OPTICS", "THE LUNCH COUNTER", "KEEL OUTFITTERS", "PAPER & TWINE", "OBSERVATORY"];
function names(g, w, h) {
  const r = h / NAMES.length;
  g.clearRect(0, 0, w, h);
  g.textAlign = "center";
  g.textBaseline = "middle";
  NAMES.forEach((text, i) => {
    g.fillStyle = i === 0 || i === 9 ? "#e2b355" : "#e9e4d8";
    g.font = `600 ${r * 0.72}px Futura, Century Gothic, Avenir Next, sans-serif`;
    g.fillText(text.split("").join("\u200a"), w / 2, (i + 0.54) * r, w * 0.96);
  });
}

// Floodlights stand on the terraces from the 72nd floor up, so each tier is
// brightest at its foot. The haze lies low and the tower stands out of it.
const FLOOD = `
float flood(float y){
  float t=y<${Y.f81.toFixed(1)}?(y-${Y.f72.toFixed(1)})/${(Y.f81 - Y.f72).toFixed(1)}:y<${Y.f85.toFixed(1)}?(y-${Y.f81.toFixed(1)})/${(Y.f85 - Y.f81).toFixed(1)}:y<322.?(y-${Y.f85.toFixed(1)})/9.:y<366.?(y-${Y.mast.toFixed(1)})/48.:.4;
  return step(${Y.f72.toFixed(1)},y)*(.38+.62*exp(-2.6*max(t,0.)))*(1.-.7*smoothstep(.93,.96,t));
}
float bayHash(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}`;
const HAZE = `
#ifdef USE_FOG
  float haze=fogDensity*mix(1.,.2,smoothstep(25.,250.,vAge.y));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-haze*haze*vFogDepth*vFogDepth));
#endif`;
const WINDOWS = `
  float glass=clamp((1.-sampledDiffuseColor.a)*2.,0.,1.);
  vec2 cell=floor(vMapUv),pane=fract(vMapUv);
  // Beyond the size of a pixel, windows settle to their average.
  float blur=smoothstep(.3,1.1,max(fwidth(vMapUv.x),fwidth(vMapUv.y)));
  float pick=bayHash(cell),kind=bayHash(cell+71.);
  float drawn=mix(step(${HEAD.toFixed(2)}-.5*kind*kind,pane.y),.2,blur);
  float lamp=mix(step(.7,pick)*(.45+.75*kind),.26,blur);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.035,.045,.06),vec3(.5,.47,.42),drawn),glass);
  vec3 lampGlow=mix(vec3(1.,.72,.4),vec3(.95,.9,.78),step(.6,kind))*lamp*glass*(.55+.45*pane.y)*(1.-.45*drawn);`;
function tower(material, { age = 0.55, wash = 0, windows = false } = {}) {
  weathered(material, age);
  const inner = material.onBeforeCompile;
  material.onBeforeCompile = (s) => {
    inner(s);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${FLOOD}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\n${windows ? WINDOWS : ""}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${windows ? "metalnessFactor=mix(.45,0.,glass);roughnessFactor=mix(.5,.12,glass);" : ""}`)
      .replace("#include <emissivemap_fragment>", `
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.96,.88)*flood(vAge.y)*${wash.toFixed(2)};
        ${windows ? "totalEmissiveRadiance+=lampGlow;" : ""}`)
      .replace("#include <fog_fragment>", HAZE);
  };
  material.customProgramCacheKey = () => `empire${age}|${wash}|${windows}`;
  return material;
}
function materials(renderer) {
  const texture = (canvas, srgb = true) => {
    const t = new T.CanvasTexture(canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const std = (o) => new T.MeshStandardMaterial(o);
  const signs = texture(paint(1024, 640, names)), lobby = texture(paint(256, 256, hall));
  return {
    stone: tower(std({ vertexColors: true, color: 0xd9ccb3, map: texture(paint(512, 512, ashlar)), roughness: 0.88, envMapIntensity: 0.6 }), { wash: 0.62 }),
    bays: tower(std({ map: texture(paint(128, 256, bay)), envMapIntensity: 0.9 }), { age: 0.3, wash: 0.55, windows: true }),
    metal: tower(std({ vertexColors: true, color: 0xbfc3c7, roughness: 0.36, metalness: 0.7 }), { age: 0.25, wash: 0.36 }),
    roof: tower(std({ color: 0x83584a, roughness: 0.95 }), { age: 0.5 }),
    dark: tower(std({ color: 0x565b60, roughness: 0.6, metalness: 0.4 }), { age: 0.2, wash: 0.5 }),
    // The mast's glazed faces are lit from inside.
    lantern: tower(std({ color: 0xb8c0c4, emissive: 0xfff1d6, emissiveIntensity: 1.1, roughness: 0.3 }), { age: 0 }),
    beacon: tower(std({ color: 0x300000, emissive: 0xff2a18, emissiveIntensity: 2.4 }), { age: 0 }),
    granite: std({ color: 0x0e0f11, roughness: 0.2, envMapIntensity: 0.8 }),
    chrome: std({ color: 0xc9cbcd, roughness: 0.28, metalness: 0.75 }),
    lobby: std({ map: lobby, emissive: 0xffffff, emissiveMap: lobby, emissiveIntensity: 0.75, roughness: 0.15 }),
    signs: std({ map: signs, emissive: 0xffffff, emissiveMap: signs, emissiveIntensity: 0.55, alphaTest: 0.35, roughness: 0.5 }),
    shop: shopGlass(),
  };
}

// ---- Geometry ------------------------------------------------------------
function builder(mats) {
  // Reveals, grooves and soffits are painted darker than the faces beside them,
  // which keeps the carving legible on the shaded fronts.
  let tone = 1;
  const dim = (k, draw) => { const was = tone; tone *= k; draw(); tone = was; };
  const buffers = {}, P = (f, u, off, y) => {
    const [x, z] = f.at(u, off);
    return [x, y, z];
  };
  // A quad seen counter-clockwise from outside: a low, a high, b high, b low.
  function quad(mat, p, uv, extra) {
    const b = (buffers[mat] ??= { pos: [], nor: [], uv: [], tone: [], room: [], along: [] }),
      [a, c, d] = p,
      e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      g = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    const l = Math.hypot(...n) || 1;
    n = [n[0] / l, n[1] / l, n[2] / l];
    for (const i of p.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
      b.pos.push(p[i][0], p[i][1], p[i][2]);
      b.nor.push(n[0], n[1], n[2]);
      b.uv.push(uv[i][0], uv[i][1]);
      b.tone.push(tone, tone, tone);
      if (extra) {
        b.room.push(...extra.room);
        b.along.push(...extra.along);
      }
    }
  }
  const metres = (u, y) => [-u / 4.84, (y - Y.base) / FLOOR];
  const wall = (mat, f, u0, u1, y0, y1, off = 0) => {
    if (u1 - u0 > 1e-3 && y1 - y0 > 1e-3)
      quad(mat, [P(f, u0, off, y0), P(f, u0, off, y1), P(f, u1, off, y1), P(f, u1, off, y0)],
        [metres(u0, y0), metres(u0, y1), metres(u1, y1), metres(u1, y0)]);
  };
  // A side facing back along the wall (dir 1) or on along it (dir -1).
  const cheek = (mat, f, u, o0, o1, y0, y1, dir) => {
    const [a, b] = dir > 0 ? [o1, o0] : [o0, o1];
    dim(0.66, () => quad(mat, [P(f, u, a, y0), P(f, u, a, y1), P(f, u, b, y1), P(f, u, b, y0)],
      [metres(a, y0), metres(a, y1), metres(b, y1), metres(b, y0)]));
  };
  const shelf = (mat, f, u0, u1, o0, o1, y, up = true) => {
    const p = up
      ? [P(f, u0, o1, y), P(f, u0, o0, y), P(f, u1, o0, y), P(f, u1, o1, y)]
      : [P(f, u0, o0, y), P(f, u0, o1, y), P(f, u1, o1, y), P(f, u1, o0, y)];
    dim(up ? 1 : 0.5, () => quad(mat, p, [[0, 0], [0, 0.1], [0.1, 0.1], [0.1, 0]]));
  };
  // A block standing out from the wall between two offsets; no back.
  const block = (mat, f, u0, u1, y0, y1, o0, o1) => {
    wall(mat, f, u0, u1, y0, y1, o1);
    cheek(mat, f, u0, o0, o1, y0, y1, -1);
    cheek(mat, f, u1, o0, o1, y0, y1, 1);
    shelf(mat, f, u0, u1, o0, o1, y1);
    shelf(mat, f, u0, u1, o0, o1, y0, false);
  };
  // A strip of windows; every run starts in its own part of the pattern.
  let runs = 0;
  const strip = (f, u0, n, y0, y1, off, w = BAY) => {
    const s = (runs = (runs * 5 + 7) % 509) * 8, v = (y) => (y - Y.base) / FLOOR;
    quad("bays", [P(f, u0, off, y0), P(f, u0, off, y1), P(f, u0 + n * w, off, y1), P(f, u0 + n * w, off, y0)],
      [[s + n, v(y0)], [s + n, v(y1)], [s, v(y1)], [s, v(y0)]]);
  };
  const pane = (f, u0, u1, y0, y1, off) => {
    const s = (runs = (runs * 5 + 7) % 509) * 8, k = 40 + (runs % 7);
    quad("bays", [P(f, u0, off, y0), P(f, u0, off, y1), P(f, u1, off, y1), P(f, u1, off, y0)],
      [[s + 0.98, k + SILL], [s + 0.98, k + HEAD], [s + 0.02, k + HEAD], [s + 0.02, k + SILL]]);
  };
  // Art deco sunburst: ridged rays spreading over a half circle.
  const sunburst = (mat, f, c, y, across, up, rays, off = 0.02, out = 0.16) => {
    for (let i = 0; i < rays; i++) {
      const t = ((i + 0.5) / rays) * Math.PI, d = (Math.PI / rays) * 0.46,
        at = (a, r) => [c - Math.cos(a) * across * r, y + Math.sin(a) * up * r],
        [l, m, h] = [at(t - d, 0.93), at(t, 1), at(t + d, 0.93)],
        o = P(f, c, off, y), L = P(f, l[0], off, l[1]), M = P(f, m[0], off + out, m[1]), H = P(f, h[0], off, h[1]);
      quad(mat, [o, L, M], [[0, 0], [0, 0.1], [0.1, 0.1]]);
      quad(mat, [o, M, H], [[0, 0], [0, 0.1], [0.1, 0.1]]);
    }
  };
  // Tall fluted lancet above the biggest bays.
  const lancet = (f, c, y, width, height) => {
    for (let i = 0; i < 8; i++) {
      const t = (i - 3.5) / 4, u = c + (t * width) / 2, h = height * (Math.abs(t) > 0.6 ? 0.32 : 1 - 0.5 * Math.abs(t) ** 1.3), d = width / 16;
      const top = (o) => h - (o * Math.sign(t) > 0 ? 0.3 : 0);
      quad("metal", [P(f, u - d, 0.04, y), P(f, u - d, 0.04, y + top(-1)), P(f, u, 0.26, y + h), P(f, u, 0.26, y)], [[0, 0], [0, 1], [1, 1], [1, 0]]);
      quad("metal", [P(f, u, 0.26, y), P(f, u, 0.26, y + h), P(f, u + d, 0.04, y + top(1)), P(f, u + d, 0.04, y)], [[0, 0], [0, 1], [1, 1], [1, 0]]);
    }
  };
  // One face of a tier: limestone piers, recessed bays, steel mullions.
  function face(f, y0, y1, bays, { head = 2.6, sill = y0, open = false, fan = "small", ribs = 0 } = {}) {
    const top = open ? y1 : y1 - head, deep = 0.32;
    let u = 0;
    const pier = (a, b) => {
      wall("stone", f, a, b, y0, y1);
      const w = b - a;
      if (ribs && w > 1.2)
        for (const t of [0.22, 0.41, 0.59, 0.78]) block("stone", f, a + w * t - 0.09, a + w * t + 0.09, y0, y1 - 1.3, 0, 0.1);
    };
    for (const [c, n] of bays.toSorted((a, b) => a[0] - b[0])) {
      const a = c - (n * BAY) / 2, b = c + (n * BAY) / 2;
      pier(u, a);
      wall("stone", f, a, b, top, y1);
      wall("stone", f, a, b, y0, sill);
      strip(f, a, n, sill, top, -deep);
      cheek("stone", f, a, -deep, 0, sill, top, 1);
      cheek("stone", f, b, -deep, 0, sill, top, -1);
      if (!open) shelf("stone", f, a, b, -deep, 0, top, false);
      if (sill > y0) shelf("stone", f, a, b, -deep, 0, sill);
      else for (let k = 0; k <= n; k++) {
        const m = a + k * BAY, s = k === 0 ? 0.08 : k === n ? -0.08 : 0;
        block("metal", f, m + s - 0.08, m + s + 0.08, y0, top, -deep, 0.1);
      }
      if (!open && fan === "small") for (let k = 0; k < Math.max(1, n - 1); k++) sunburst("metal", f, a + (n > 1 ? k + 1 : 0.5) * BAY, top, 0.7, 0.85, 5);
      if (!open && fan === "arch") sunburst("metal", f, c, top, (n * BAY) / 2, 2.1, 9);
      if (!open && fan === "lancet") lancet(f, c, top, n * BAY + 0.5, 5.4);
      u = b;
    }
    pier(u, f.len);
  }
  // Moves a closed outline inward by d.
  function inset(pts, d) {
    return pts.map((p, i) => {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length],
        dir = (s, e) => { const l = Math.hypot(e[0] - s[0], e[1] - s[1]); return [(e[0] - s[0]) / l, (e[1] - s[1]) / l]; },
        q = dir(a, p), r = dir(p, b), k = 1 + q[0] * r[0] + q[1] * r[1];
      return [p[0] - ((q[1] + r[1]) * d) / k, p[1] + ((q[0] + r[0]) * d) / k];
    });
  }
  function cap(mat, pts, y, up = true) {
    const flat = pts.map((p) => new T.Vector2(p[0], p[1]));
    for (const t of T.ShapeUtils.triangulateShape(flat, [])) {
      const v = t.map((i) => { const [x, z] = world(...pts[i]); return [x, y, z]; }),
        rises = (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) > 0;
      if (rises !== up) v.reverse();
      quad(mat, v, v.map((p) => [p[0] / 5, p[2] / 5]));
    }
  }
  // Coping, the inside of the parapet, and the terrace behind it.
  function terrace(pts, y, { rise = 1.1, thick = 0.45, skip = [] } = {}) {
    const inner = inset(pts, thick);
    pts.forEach((p, i) => {
      if (skip[i]) return;
      const j = (i + 1) % pts.length, at = ([x, z], h) => { const [a, b] = world(x, z); return [a, h, b]; }, uv = [[0, 0], [0, 0.1], [0.1, 0.1], [0.1, 0]];
      quad("stone", [at(p, y), at(inner[i], y), at(inner[j], y), at(pts[j], y)], uv);
      quad("stone", [at(inner[j], y - rise), at(inner[j], y), at(inner[i], y), at(inner[i], y - rise)], uv);
    });
    cap("roof", pts, y - rise);
  }
  function prism(mat, pts, y0, y1, top = mat, under = false) {
    pts.forEach((p, i) => { const f = line(p, pts[(i + 1) % pts.length]); wall(mat, f, 0, f.len, y0, y1); });
    if (top) cap(top, pts, y1);
    if (under) cap(mat, pts, y0, false);
  }
  function finish(root, near) {
    for (const [name, { pos, nor, uv, tone, room, along }] of Object.entries(buffers)) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      if (mats[name].vertexColors) g.setAttribute("color", new T.Float32BufferAttribute(tone, 3));
      if (room.length) {
        g.setAttribute("room", new T.Float32BufferAttribute(room, 4));
        g.setAttribute("along", new T.Float32BufferAttribute(along, 2));
      }
      const m = new T.Mesh(g, mats[name]);
      m.name = name;
      if (name === "shop") m.onBeforeRender = shopClock;
      m.castShadow = m.receiveShadow = !["signs", "lobby", "shop", "beacon"].includes(name);
      (STREET_ONLY.has(name) ? near : root).add(m);
    }
  }
  return { P, dim, quad, wall, cheek, shelf, block, strip, pane, sunburst, face, inset, cap, terrace, prism, finish };
}
const STREET_ONLY = new Set(["granite", "chrome", "lobby", "signs", "shop"]);

// ---- The tower -----------------------------------------------------------
// Even piers between groups of windows.
const spread = (...groups) => (len) => {
  const gap = (len - groups.reduce((s, n) => s + n * BAY, 0)) / (groups.length + 1);
  let u = 0;
  return groups.map((n) => { u += gap + n * BAY; return [u - (n * BAY) / 2, n]; });
};
const middle = (step, n = 3) => (len) => Array.from({ length: n }, (_, i) => [len / 2 + (i - (n - 1) / 2) * step, 2]);
const at = (...list) => () => list;
const none = () => [];
const pairs = (n) => spread(...Array(n).fill(2));
// Each tier lists its outline from the middle of the 34th Street side round to
// the middle of the Fifth Avenue side as [x, z, windows, options] from the
// tower's centre; the other three quarters mirror it.
const TIERS = [
  { from: Y.base - 0.3, to: Y.f21, north: [middle(5.3), { open: 1 }], east: [pairs(7)],
    path: [[9.1, -20.6, at([3.6, 2]), { open: 1 }], [14.25, -20.6, at([2.1, 1]), { open: 1 }], [14.25, -25.2, spread(1, 1, 2, 1, 1), { open: 1 }], [35.65, -25.2, at([2.5, 1]), { open: 1 }], [35.65, -20.6, pairs(2)], [47.1, -20.6]] },
  { from: Y.f21, to: Y.f25, north: [middle(5.3), { open: 1 }], east: [middle(5.217), { open: 1 }],
    path: [[9.1, -20.6, at([3.6, 2]), { open: 1 }], [14.25, -20.6, at([2.1, 1])], [14.25, -25.2, spread(1, 1, 2, 1, 1)], [35.65, -25.2, spread(1, 2, 2, 1)], [35.65, -7.4, none], [34.05, -7.4]] },
  { from: Y.f25, to: Y.f30, north: [middle(5.3), { fan: "arch", head: 3.6 }], east: [pairs(5)],
    path: [[9.1, -20.6, spread(2, 3, 2), { open: 1 }], [28, -20.6, at([4.025, 2]), { open: 1 }], [28, -14.15, pairs(1)], [34.05, -14.15]] },
  { from: Y.f30, to: Y.f72, north: [middle(5.3), { open: 1 }], east: [pairs(7)],
    path: [[9.1, -14.35, pairs(1)], [9.1, -20.6, spread(2, 3, 2)], [28, -20.6]] },
  { from: Y.f72, to: Y.f81, north: [middle(5.3), { open: 1, ribs: 1 }], east: [spread(1, 2, 2, 2, 2, 2, 1), { ribs: 1 }],
    path: [[10.5, -14.35, spread(1)], [10.5, -18.65, spread(1, 3, 1), { ribs: 1 }], [25.85, -18.65]] },
  { from: Y.f81, to: Y.f85, east: [middle(6.2), { fan: "lancet", head: 9.5, ribs: 1 }],
    north: [(len) => [...middle(5.3)(len), ...[-1, 1].flatMap((k) => [[len / 2 + k * 12, 2], [len / 2 + k * 18.2, 1]])], { fan: "lancet", head: 7, ribs: 1 }],
    path: [[20.5, -14.35, none], [22.5, -12.35]] },
  { from: Y.f85, to: Y.deck + 1.3, rise: 1.3,
    north: [(len) => [-12, -5.3, 0, 5.3, 12].map((d) => [len / 2 + d, 1]), { sill: 314.6, head: 4.1, fan: "", ribs: 1 }],
    east: [(len) => [-6.2, 0, 6.2].map((d) => [len / 2 + d, 1]), { sill: 314.6, head: 4.1, fan: "", ribs: 1 }],
    path: [[19.7, -13.4, none], [21.5, -11.6]] },
];
export function outline({ path, north, east }) {
  const pts = [], edges = [], n = path.length,
    add = (x, z, windows, options, flip) => { pts.push([CENTRE[0] + x, CENTRE[1] + z]); edges.push({ windows, options, flip }); };
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    const ahead = sx === sz;
    for (let i = 0; i < n; i++) {
      const [x, z] = path[ahead ? i : n - 1 - i],
        last = i === n - 1, own = ahead ? path[i] : path[n - 2 - i],
        [windows, options] = last ? (ahead ? east : north) : [own[2], own[3]];
      add(x * sx, z * sz, windows, options, !last && !ahead);
    }
  }
  return { pts, edges };
}
function shaft(kit) {
  for (const tier of TIERS) {
    const { pts, edges } = outline(tier);
    pts.forEach((p, i) => {
      const f = line(p, pts[(i + 1) % pts.length]), { windows, options, flip } = edges[i];
      let bays = windows(f.len);
      if (flip) bays = bays.map(([c, n]) => [f.len - c, n]);
      kit.face(f, tier.from, tier.to, bays, options);
    });
    kit.terrace(pts, tier.to, { rise: tier.rise, skip: edges.map((e) => e.options?.open) });
  }
}
const chamfered = (x, z, c) => [[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]]
  .map(([a, b]) => [CENTRE[0] + a, CENTRE[1] + b]);

// The 86th floor pavilion, the winged mast and the antenna.
function mast(kit) {
  const { prism, block, wall, quad, P } = kit;
  // Deck fence: posts that lean in at the head, joined by rails.
  const deck = chamfered(20.9, 12.8, 1.6);
  deck.forEach((p, i) => {
    const f = line(p, deck[(i + 1) % 8]), n = Math.max(1, Math.round(f.len / 1.9));
    for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) * f.len) / n;
      block("dark", f, u - 0.03, u + 0.03, Y.deck, Y.deck + 3, -0.06, 0);
      block("dark", f, u - 0.03, u + 0.03, Y.deck + 3, Y.deck + 3.3, -0.5, 0);
    }
    for (const y of [1.7, 2.3, 2.95]) block("dark", f, 0, f.len, Y.deck + y, Y.deck + y + 0.035, -0.05, 0);
  });
  const glazed = (pts, y0, y1) => pts.forEach((p, i) => {
    const f = line(p, pts[(i + 1) % pts.length]), n = Math.max(1, Math.round(f.len / 1.6));
    wall("lantern", f, 0, f.len, y0, y1, -0.1);
    for (let k = 0; k <= n; k++) { const u = (k * f.len) / n; block("metal", f, u - 0.07, u + 0.07, y0, y1, -0.1, 0.03); }
  });
  const hall = chamfered(16.2, 9.9, 3);
  prism("metal", hall, Y.deck, Y.deck + 0.9, null);
  glazed(hall, Y.deck + 0.9, Y.deck + 3.7);
  prism("metal", chamfered(16.7, 10.4, 3.1), 323.7, 325, "metal", true);
  // Corrugated steel attic.
  const attic = chamfered(16, 9.7, 3);
  prism("dark", attic, 325, 327.1, null);
  attic.forEach((p, i) => {
    const f = line(p, attic[(i + 1) % 8]), n = Math.round(f.len / 0.7);
    for (let k = 0; k < n; k++) block("metal", f, ((k + 0.25) * f.len) / n, ((k + 0.7) * f.len) / n, 325, 327.1, 0, 0.14);
  });
  prism("metal", chamfered(16.5, 10.2, 3.1), 327.1, 327.7, "dark", true);
  const upper = chamfered(12.6, 9, 2.6);
  glazed(upper, 327.7, 329.4);
  prism("metal", chamfered(12.9, 9.3, 2.7), 329.4, 330.1, "dark", true);
  prism("metal", chamfered(9.6, 8.6, 2.4), 330.1, Y.mast, "dark");

  // Shaft: glass on the four fronts, stepped wings on the diagonals.
  const spin = (r, half, a) => {
    const c = Math.cos(a), s = Math.sin(a), g = (o, t) => [CENTRE[0] + o * c - t * s, CENTRE[1] + o * s + t * c];
    return line(g(r, -half), g(r, half));
  };
  for (let q = 0; q < 4; q++) {
    const f = spin(4.9, 2.3, (q * Math.PI) / 2);
    wall("lantern", f, 0, f.len, Y.mast, 366.5);
    for (let k = 0; k <= 3; k++) { const u = (k * f.len) / 3; block("metal", f, u - 0.17, u + 0.17, Y.mast, 366.5, -0.2, 0.3); }
    for (let k = 1; k < 11; k++) block("dark", f, 0, f.len, Y.mast + k * 3.1, Y.mast + k * 3.1 + 0.5, 0, 0.1);
    const wing = (q + 0.5) * (Math.PI / 2);
    for (const [r, half, top] of [[8.5, 1.7, 339.2], [7.7, 1.9, 345.2], [6.8, 2.1, 351.8], [5.9, 2.4, 366.5]]) {
      const w = spin(r, half, wing);
      block("metal", w, 0, w.len, Y.mast, top, -r + 3, 0);
      // Fluted feathers with rounded shoulders.
      for (let k = 0; k < 5; k++) {
        const u = ((k + 0.5) * w.len) / 5;
        block("metal", w, u - 0.2, u + 0.2, Y.mast, top + 0.5 - Math.abs(k - 2) * 0.35, -0.25, 0.16);
      }
    }
  }
  // Turned rings around the 102nd floor, then the dome.
  const lathe = (mat, profile, sides = 24) => {
    for (let i = 0; i < sides; i++) {
      const at = (k, r, y) => { const a = (k / sides) * Math.PI * 2, [x, z] = world(CENTRE[0] + r * Math.cos(a), CENTRE[1] + r * Math.sin(a)); return [x, y, z]; };
      for (let j = 1; j < profile.length; j++) {
        const [r0, y0] = profile[j - 1], [r1, y1] = profile[j];
        quad(mat, [at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), at(i + 1, r0, y0)], [[0, y0 / 4], [0, y1 / 4], [0.2, y1 / 4], [0.2, y0 / 4]]);
      }
    }
  };
  lathe("metal", [[4.8, 366], [5.6, 366.4], [5.7, 367.2], [5.2, 367.6], [5.2, 368]]);
  lathe("lantern", [[5, 368], [5, 370]]);
  lathe("metal", [[5.2, 370], [5.7, 370.4], [5.7, 371.4], [4.6, 372], [4.2, 372.3], [4.2, 374.4]]);
  lathe("lantern", [[4.1, 374.4], [4.1, 375.1]]);
  lathe("metal", [[4.2, 375.1], [4.4, 376], [5, 376.4], [5, 376.9], [3.4, 377], [3.1, 378.2], [2.5, 380.2], [1.5, Y.roof], [0.01, Y.roof]]);
  for (let k = 0; k < 24; k++) {
    const f = spin(5.05, 0.09, (k / 24) * Math.PI * 2);
    block("metal", f, 0, f.len, 368, 370, -0.1, 0.12);
  }
  // Antenna: two lattice stages and a pole.
  const beam = (a, b, t) => {
    const d = new T.Vector3().subVectors(b, a).normalize(), s = new T.Vector3(d.y, d.z, d.x).cross(d).normalize().multiplyScalar(t), r = new T.Vector3().crossVectors(d, s),
      ring = (c) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => c.clone().addScaledVector(s, i).addScaledVector(r, j).toArray()), A = ring(a), B = ring(b);
    for (let i = 0; i < 4; i++) quad("dark", [A[(i + 1) % 4], B[(i + 1) % 4], B[i], A[i]], [[0, 0], [0, 1], [1, 1], [1, 0]]);
  };
  const stage = (half, y0, y1, step, t) => {
    const leg = (i, y) => { const [sx, sz] = [[1, 1], [1, -1], [-1, -1], [-1, 1]][i % 4], [x, z] = world(CENTRE[0] + sx * half, CENTRE[1] + sz * half); return new T.Vector3(x, y, z); },
      n = Math.round((y1 - y0) / step), h = (y1 - y0) / n;
    for (let i = 0; i < 4; i++) {
      beam(leg(i, y0), leg(i, y1), t);
      for (let k = 0; k < n; k++) {
        beam(leg(i, y0 + k * h), leg(i + 1, y0 + (k + 1) * h), t * 0.55);
        beam(leg(i, y0 + (k + 1) * h), leg(i + 1, y0 + (k + 1) * h), t * 0.55);
      }
    }
  };
  stage(1.15, 380.4, 402.7, 1.9, 0.14);
  stage(0.7, 402.7, 419.6, 1.7, 0.1);
  lathe("dark", [[0.55, 380], [0.5, 402.7], [0.3, 419.6], [0.24, 432], [0.14, Y.tip - 0.4]], 6);
  for (const [y, r] of [[386, 1.9], [393, 1.9], [402.7, 1.6], [411, 1.2], [419.6, 1.1], [428, 0.6]])
    lathe("dark", [[0.3, y], [r, y], [r, y + 0.35], [0.3, y + 0.35]], 8);
  for (let i = 0; i < 4; i++) {
    const f = spin(1.75, 0.16, (i + 0.5) * (Math.PI / 2));
    block("metal", f, 0, f.len, 384, 391.5, -0.3, 0);
    block("metal", f, 0, f.len, 394.5, 401, -0.3, 0);
  }
  lathe("beacon", [[0.01, Y.tip - 0.5], [0.3, Y.tip - 0.3], [0.3, Y.tip - 0.1], [0.01, Y.tip]], 6);
}

// ---- The five-storey base ------------------------------------------------
const TOP = 25.3, SHOPS = 5.2,
  // Sill and head of storeys two to five.
  STOREYS = [[6.3, 10.3], [11.5, 14.3], [15.7, 18.4], [20.2, 22.5]];
const PAIR = 1.225, WIDE = 1.6, PITCH = 5.6;
function street(kit, f, { singles = [], groups, piers, u0, u1 }) {
  const { wall, cheek, shelf, block, pane, sunburst, dim } = kit,
    holes = [...singles, ...groups.flatMap((c) => [c - PAIR, c + PAIR])].sort((a, b) => a - b);
  let u = u0;
  for (const c of holes) {
    const a = c - WIDE / 2, b = c + WIDE / 2, deep = 0.32;
    wall("stone", f, u, a, SHOPS, TOP);
    let y = SHOPS;
    for (const [sill, head] of STOREYS) {
      wall("stone", f, a, b, y, sill);
      pane(f, a, b, sill, head, -deep);
      cheek("stone", f, a, -deep, 0, sill, head, 1);
      cheek("stone", f, b, -deep, 0, sill, head, -1);
      shelf("stone", f, a, b, -deep, 0, sill);
      shelf("stone", f, a, b, -deep, 0, head, false);
      y = head;
    }
    wall("stone", f, a, b, y, TOP);
    // Fluted panels between the storeys.
    for (const [lo, hi] of [[10.5, 11.3], [14.5, 15.5]])
      for (let k = 0; k < 4; k++) block("stone", f, a + 0.16 + k * 0.38, a + 0.3 + k * 0.38, lo, hi, 0, 0.05);
    u = b;
  }
  wall("stone", f, u, u1, SHOPS, TOP);
  // Reeded piers rise through three storeys to a carved palmette.
  for (const c of piers) {
    dim(0.74, () => block("stone", f, c - 0.66, c + 0.66, SHOPS, 18.5, 0, 0.2));
    for (const d of [-0.54, -0.18, 0.18, 0.54]) block("stone", f, c + d - 0.12, c + d + 0.12, SHOPS + 0.45, 18.3, 0.2, 0.36);
    dim(0.8, () => sunburst("stone", f, c, 18.2, 0.74, 1.15, 7, 0.12, 0.3));
  }
  for (const c of groups) block("stone", f, c - 0.17, c + 0.17, SHOPS + 0.3, 18.6, 0, 0.12);
  bands(kit, f, u0, u1);
}
function bands({ block }, f, u0, u1) {
  block("stone", f, u0, u1, SHOPS - 0.05, SHOPS + 0.45, 0, 0.14);
  block("stone", f, u0, u1, 19.35, 19.65, 0, 0.12);
  block("stone", f, u0, u1, 23.3, 23.6, 0, 0.12);
  block("stone", f, u0, u1, 23.6, 24, 0, 0.26);
}
let shopSeed = 40;
function shopfront(kit, f, a, b, { door = false, name = 0 } = {}) {
  const { P, quad, wall, block, shelf, cheek } = kit,
    d = [f.at(1, 0)[0] - f.at(0, 0)[0], f.at(1, 0)[1] - f.at(0, 0)[1]], seed = shopSeed++ * 7;
  const glass = (u0, u1, y0, y1, off) => quad("shop", [P(f, u0, off, y0), P(f, u0, off, y1), P(f, u1, off, y1), P(f, u1, off, y0)],
    [[0, 0], [0, y1 - y0], [u1 - u0, y1 - y0], [u1 - u0, 0]], { room: [u1 - u0, y1 - y0, seed, y0], along: d });
  const front = (u0, u1) => {
    block("granite", f, u0, u1, 0, 0.42, 0, 0.24);
    block("chrome", f, u0, u1, 0.42, 0.48, 0, 0.26);
    glass(u0, u1, 0.48, 3.72, 0.16);
  };
  if (door) {
    const c = (a + b) / 2, l = c - 1.15, r = c + 1.15, back = -0.95;
    front(a, l);
    front(r, b);
    glass(l, r, 0.03, 3.72, back);
    for (const [u, dir] of [[l, 1], [r, -1]]) cheek("chrome", f, u, back, 0.24, 0, 3.72, dir);
    shelf("granite", f, l, r, back, 0.24, 0.03);
    shelf("granite", f, l, r, back, 0.24, 3.72, false);
    for (const u of [l + 0.06, c, r - 0.06]) block("chrome", f, u - 0.05, u + 0.05, 0, 2.5, back, back + 0.08);
    for (const y of [0.04, 2.35]) block("chrome", f, l, r, y, y + 0.14, back, back + 0.07);
    for (const s of [-1, 1]) block("chrome", f, c + s * 0.18 - 0.02, c + s * 0.18 + 0.02, 0.85, 1.45, back + 0.08, back + 0.14);
  } else front(a, b);
  // Black fascia under three bright rails.
  block("granite", f, a, b, 3.72, 4.62, 0, 0.22);
  wall("granite", f, a, b, 4.62, SHOPS, 0.14);
  for (const [y, h, o] of [[3.7, 0.08, 0.27], [4.62, 0.09, 0.3], [4.82, 0.09, 0.27], [5.02, 0.12, 0.33]]) block("chrome", f, a, b, y, y + h, 0, o);
  if (name) letters(kit, f, (a + b) / 2, 4.17, 0.5, name, 0.235);
}
// Each name fills a strip sixteen times as wide as it is tall.
function letters({ P, quad }, f, c, y, h, row, off) {
  const w = h * 16, v1 = 1 - row / NAMES.length, v0 = 1 - (row + 1) / NAMES.length, a = c - w / 2, b = c + w / 2;
  quad("signs", [P(f, a, off, y - h / 2), P(f, a, off, y + h / 2), P(f, b, off, y + h / 2), P(f, b, off, y - h / 2)], [[1, v0], [1, v1], [0, v1], [0, v0]]);
}
// Aluminium lamp poles stand at every shop division.
const pole = ({ block }, f, u) => {
  block("chrome", f, u - 0.08, u + 0.08, 0, 5.45, 0.2, 0.44);
  block("chrome", f, u - 0.13, u + 0.13, 5.45, 5.7, 0.16, 0.52);
};
// Revolving door between u0 and u1: a drum of glass with four leaves.
function revolving({ block, wall }, f, c, off) {
  wall("lobby", f, c - 0.95, c + 0.95, 0.03, 2.35, off);
  for (const d of [-0.95, -0.42, 0, 0.42, 0.95]) block("chrome", f, c + d - 0.035, c + d + 0.035, 0, 2.4, off, off + (d ? 0.1 : 0.55));
  block("chrome", f, c - 1, c + 1, 2.35, 2.62, off, off + 0.3);
  block("chrome", f, c - 0.95, c + 0.95, 0.9, 0.96, off, off + 0.12);
}
// Fifth Avenue: three storeys of leaded glass between eagle-topped piers.
function portal(kit, f, c) {
  const { wall, block, cheek, shelf, quad, P, pane, dim } = kit,
    half = 5.45, gap = 2.85, back = -0.9, crown = 27.2;
  for (const s of [-1, 1]) {
    const o = c + s * (half + gap) / 2, w = (half - gap) / 2;
    wall("stone", f, o - w, o + w, SHOPS, TOP + 0.6);
    // Moulded pier, stepped in plan and reeded.
    block("granite", f, o - w, o + w, 0, SHOPS, 0, 0.62);
    block("stone", f, o - w, o + w, SHOPS, 19, 0, 0.55);
    dim(0.7, () => block("stone", f, o - 0.92, o + 0.92, SHOPS, 20.6, 0.55, 0.8));
    for (const d of [-0.6, -0.2, 0.2, 0.6]) block("stone", f, o + d - 0.13, o + d + 0.13, SHOPS + 0.6, 20.3, 0.8, 1.02);
    eagle(kit, f, o, 20.6);
  }
  const l = c - gap, r = c + gap;
  // Recess, transom and the cut black granite round the doors.
  for (const [u, dir] of [[l, 1], [r, -1]]) {
    cheek("stone", f, u, back, 0.55, SHOPS, 18, dir);
    cheek("granite", f, u, back, 0.62, 0, SHOPS, dir);
  }
  shelf("stone", f, l, r, back, 0.35, 18, false);
  wall("granite", f, l, r, 0, SHOPS + 0.35, back);
  wall("granite", f, l, r, SHOPS + 0.35, 18, back + 0.02);
  const third = (2 * gap) / 3;
  for (let k = 0; k <= 3; k++) { const u = l + k * third; block("metal", f, u - 0.14, u + 0.14, SHOPS + 0.35, 18, back, back + 0.42); }
  const stroke = (u0, y0, u1, y1, t = 0.05) => {
    const n = Math.hypot(u1 - u0, y1 - y0), a = (-(y1 - y0) / n) * t, b = ((u1 - u0) / n) * t, o = back + 0.12;
    let p = [P(f, u0 + a, o, y0 + b), P(f, u1 + a, o, y1 + b), P(f, u1 - a, o, y1 - b), P(f, u0 - a, o, y0 - b)];
    quad("metal", p, [[0, 0], [0, 1], [1, 1], [1, 0]]);
  };
  for (let k = 0; k < 3; k++) {
    const a = l + k * third + 0.14, b = a + third - 0.28, m = (a + b) / 2;
    for (let y = SHOPS + 0.35; y < 17.5; y += 2.07) {
      block("metal", f, a, b, y - 0.05, y + 0.05, back, back + 0.2);
      // Lozenges within lozenges, leaded.
      for (const s of [1, 0.62, 0.3]) {
        const x = ((b - a) / 2) * s, h = 1.03 * s, q = y + 1.03;
        stroke(m - x, q, m, q + h);
        stroke(m, q + h, m + x, q);
        stroke(m + x, q, m, q - h);
        stroke(m, q - h, m - x, q);
      }
    }
  }
  // Doors: a pair between two revolving doors.
  revolving(kit, f, c - 1.85, back + 0.05);
  revolving(kit, f, c + 1.85, back + 0.05);
  wall("lobby", f, c - 0.82, c + 0.82, 0.03, 2.35, back + 0.05);
  for (const d of [-0.82, -0.04, 0.04, 0.82]) block("chrome", f, c + d - 0.05, c + d + 0.05, 0, 2.4, back, back + 0.14);
  block("chrome", f, c - 0.82, c + 0.82, 2.35, 2.62, back, back + 0.2);
  letters(kit, f, c, 4.1, 0.5, 1, back + 0.02);
  block("chrome", f, l, r, 4.75, 4.85, back, back + 0.2);
  // Lintel, the two small windows, the gilded name and the stepped top.
  block("stone", f, l, r, 18, 19.6, back, 0.35);
  let u = l;
  for (const d of [-1.25, 1.25]) {
    wall("stone", f, u, c + d - 0.75, 19.6, TOP, 0.2);
    wall("stone", f, c + d - 0.75, c + d + 0.75, 19.6, 20.2, 0.2);
    wall("stone", f, c + d - 0.75, c + d + 0.75, 22.5, TOP, 0.2);
    pane(f, c + d - 0.75, c + d + 0.75, 20.2, 22.5, -0.05);
    cheek("stone", f, c + d - 0.75, -0.05, 0.2, 20.2, 22.5, 1);
    cheek("stone", f, c + d + 0.75, -0.05, 0.2, 20.2, 22.5, -1);
    shelf("stone", f, c + d - 0.75, c + d + 0.75, -0.05, 0.2, 20.2);
    shelf("stone", f, c + d - 0.75, c + d + 0.75, -0.05, 0.2, 22.5, false);
    u = c + d + 0.75;
  }
  wall("stone", f, u, r, 19.6, TOP, 0.2);
  letters(kit, f, c, 24.05, 0.95, 0, 0.24);
  block("stone", f, c - half, c + half, TOP, 26.2, -0.7, 0.3);
  block("stone", f, c - half + 0.8, c + half - 0.8, 26.2, crown, -0.7, 0.2);
  for (let k = -6; k <= 6; k++) block("stone", f, c + k * 0.62 - 0.1, c + k * 0.62 + 0.1, TOP + 0.1, crown - 0.15, 0.2, 0.36);
  // Flagpole on the roof behind.
  block("metal", f, c - 0.08, c + 0.08, crown, crown + 13, -1.6, -1.44);
}
// A folded-wing eagle reduced to stepped planes.
function eagle({ block, dim }, f, c, y) {
  dim(0.8, () => block("stone", f, c - 0.72, c + 0.72, y, y + 0.35, 0, 1.25));
  block("stone", f, c - 0.42, c + 0.42, y + 0.35, y + 2.1, 0, 1.15);
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) {
      const u = c + s * (0.5 + k * 0.17);
      dim(k % 2 ? 1 : 0.72, () => block("stone", f, u - 0.1, u + 0.1, y + 0.35 + k * 0.2, y + 2.6 - k * 0.36, 0, 1 - k * 0.16));
    }
  block("stone", f, c - 0.24, c + 0.24, y + 2.1, y + 2.75, 0.2, 1.2);
  block("stone", f, c - 0.09, c + 0.09, y + 2.2, y + 2.48, 1.2, 1.5);
}
// 33rd and 34th Street entrances: a steel canopy with round ends below three
// columns of windows divided by aluminium.
function sideEntrance(kit, f, c) {
  const { P, quad, wall, block, cheek, shelf, pane, dim } = kit, half = 4.8, w = 1.9, a = c - 1.5 * w, b = c + 1.5 * w, back = -1.9;
  for (const [p, q] of [[c - half, a], [b, c + half]]) {
    block("stone", f, p, q, SHOPS, 26.4, 0, 0.3);
    for (let k = 0; k < 3; k++) { const e = p === c - half ? p + 0.15 + k * 0.3 : q - 0.15 - k * 0.3; block("stone", f, e - 0.1, e + 0.1, SHOPS + 0.6, 26.1, 0.3, 0.42); }
  }
  let y = SHOPS;
  STOREYS.forEach(([sill, head], i) => {
    const last = i === 3;
    dim(last ? 1 : 0.7, () => wall(last ? "stone" : "metal", f, a, b, y, sill, last ? 0.2 : 0));
    for (let k = 0; k < 3; k++) pane(f, a + k * w + 0.1, a + (k + 1) * w - 0.1, sill, head, -0.05);
    if (!last) for (let k = 0; k < 18; k++) block("metal", f, a + (k + 0.25) * (w / 6), a + (k + 0.65) * (w / 6), Math.max(y, 5.8), sill, 0, 0.07);
    y = head;
  });
  wall("stone", f, a, b, y, 26.4, 0.2);
  for (let k = 0; k <= 3; k++) block("metal", f, a + k * w - 0.12, a + k * w + 0.12, SHOPS, 22.5, -0.05, k % 3 ? 0.26 : 0.34);
  shelf("stone", f, c - half, c + half, -0.6, 0.2, 26.4);
  block("stone", f, c - half, c + half, 23.6, 24, 0.2, 0.48);
  // Black granite vestibule with two revolving doors, one step up.
  const l = c - 3, r = c + 3;
  for (const [p, q] of [[c - half, l], [r, c + half]]) {
    block("granite", f, p, q, 0, SHOPS, 0, 0.3);
    for (let k = 0; k < 4; k++) { const m = (p + q) / 2 + (k - 1.5) * 0.26; block("granite", f, m - 0.07, m + 0.07, 0.5, 3.9, 0.3, 0.38); }
  }
  for (const [u, dir] of [[l, 1], [r, -1]]) cheek("granite", f, u, back, 0.3, 0, 4, dir);
  wall("granite", f, l, r, 0, 4, back);
  shelf("granite", f, l, r, back, 0.3, 4, false);
  block("granite", f, l, r, 4, SHOPS, 0, 0.3);
  block("granite", f, l, r, 0, 0.14, back, -0.3);
  revolving(kit, f, c - 1.45, back + 0.05);
  revolving(kit, f, c + 1.45, back + 0.05);
  letters(kit, f, c, 3.3, 0.36, 1, back + 0.02);
  // Lamp over the threshold.
  block("lobby", f, c - 0.13, c + 0.13, 2.95, 3.45, -0.6, -0.34);
  // Canopy: alternating bright and dark bands swept round the ends.
  const reach = 2.1, round = 1.3, edge = [[-half, 0]];
  for (let k = 0; k <= 6; k++) { const t = (k / 6) * (Math.PI / 2); edge.push([-half + round * (1 - Math.cos(t)), reach - round + round * Math.sin(t)]); }
  edge.push(...edge.map(([x, o]) => [-x, o]).reverse());
  const levels = [[4.05, 0], [4.05, 0.05], [4.3, 0.05], [4.3, -0.05], [4.42, -0.05], [4.42, 0.05], [4.64, 0.05], [4.64, -0.05], [4.76, -0.05], [4.76, 0.05], [4.98, 0.05], [4.98, -0.05], [5.1, -0.05], [5.1, 0.08], [5.35, 0.08], [5.4, 0]];
  const flat = [[0, 0], [0, 0.1], [0.1, 0.1], [0.1, 0]];
  for (let i = 1; i < edge.length; i++) {
    const [p, q] = [edge[i - 1], edge[i]], at = ([x, o], [h, e]) => P(f, c + x * (1 + e / half), o + (o ? e : 0) + 0.3, h);
    for (let j = 1; j < levels.length; j++) {
      const dark = levels[j][1] < 0 && levels[j - 1][1] < 0;
      quad(dark ? "granite" : "chrome", [at(p, levels[j - 1]), at(p, levels[j]), at(q, levels[j]), at(q, levels[j - 1])], flat);
    }
    quad("chrome", [P(f, c, 0.3, 5.4), at(q, [5.4, 0]), at(p, [5.4, 0])], flat);
    quad("granite", [P(f, c, 0.3, 4.05), at(p, [4.05, 0]), at(q, [4.05, 0])], flat);
  }
  for (const o of [1, 1.8]) for (let k = -3; k <= 3; k++) shelf("lobby", f, c + k * 1.15 - 0.08, c + k * 1.15 + 0.08, o, o + 0.16, 4.04, false);
}
function base(kit) {
  const { block, wall, terrace, face, prism } = kit, W = -STREET, D = AVENUE,
    fifth = line([0, 0], [0, D]), n34 = line([W, 0], [0, 0]), s33 = line([0, D], [W, D]), west = line([W, D], [W, 0]);
  // Fifth Avenue: a single and three pairs each side, one more by the portal.
  const mid = D / 2, side = mid - 5.45;
  const wing = (m) => ({ singles: [m(2.6), m(side - 1.25)], groups: [0, 1, 2].map((k) => m(6.95 + k * PITCH)), piers: [m(4.15), ...[0, 1, 2].map((k) => m(9.75 + k * PITCH))] });
  for (const flip of [false, true]) {
    const m = (u) => (flip ? D - u : u), [u0, u1] = flip ? [D - side, D] : [0, side];
    street(kit, fifth, { ...wing(m), u0, u1 });
    const cuts = [1.2, 6.95, 12.55, 18.15, side];
    for (let i = 1; i < cuts.length; i++) {
      const [a, b] = [m(cuts[i - 1]), m(cuts[i])].sort((x, y) => x - y);
      shopfront(kit, fifth, a, b, { door: i === 2, name: i === 2 ? (flip ? 3 : 2) : 0 });
      if (i < cuts.length - 1) pole(kit, fifth, m(cuts[i]));
    }
  }
  portal(kit, fifth, mid);
  // The two streets share a plan, mirrored about the tower's axis.
  [n34, s33].forEach((f, s) => {
    const L = STREET, gate = 24.95, c1 = L / 2 - gate, c2 = L / 2 + gate, h = 4.8;
    for (const flip of [false, true]) {
      const m = (u) => (flip ? L - u : u), end = c1 - h, [u0, u1] = flip ? [L - end, L] : [0, end];
      street(kit, f, { singles: [m(2.6)], groups: [0, 1, 2, 3, 4].map((k) => m(6.95 + k * PITCH)), piers: [4.15, ...[0, 1, 2, 3].map((k) => 9.75 + k * PITCH)].map(m), u0, u1 });
      const cuts = [1.2, 6.95, 12.55, 18.15, 23.75, 29.35, end];
      for (let i = 1; i < cuts.length; i++) {
        const [a, b] = [m(cuts[i - 1]), m(cuts[i])].sort((x, y) => x - y), door = i === 2 || i === 5;
        shopfront(kit, f, a, b, { door, name: door ? [[4, 5], [6, 7]][s][+flip] * (i === 2) || (i === 5 ? 8 - s * 5 : 0) : 0 });
        if (i < cuts.length - 1) pole(kit, f, m(cuts[i]));
      }
    }
    const a = c1 + h, b = c2 - h, first = L / 2 - 3 * PITCH;
    street(kit, f, { groups: Array.from({ length: 7 }, (_, k) => first + k * PITCH), piers: Array.from({ length: 6 }, (_, k) => first + (k + 0.5) * PITCH), u0: a, u1: b });
    const cuts = [a, ...Array.from({ length: 6 }, (_, k) => first + (k + 0.5) * PITCH), b];
    for (let i = 1; i < cuts.length; i++) {
      shopfront(kit, f, cuts[i - 1], cuts[i], { door: i % 3 === 1, name: i === 4 ? (s ? 3 : 9) : 0 });
      if (i < cuts.length - 1) pole(kit, f, cuts[i]);
    }
    sideEntrance(kit, f, c1);
    sideEntrance(kit, f, c2);
  });
  // Black granite corners tie the shop fronts together.
  for (const [f, u0, u1] of [[fifth, 0, 1.2], [fifth, D - 1.2, D], [n34, STREET - 1.2, STREET], [n34, 0, 1.2], [s33, 0, 1.2], [s33, STREET - 1.2, STREET]]) {
    const a = u0 ? u0 : f === n34 ? 0 : -0.24, b = u0 ? (f === s33 ? u1 : u1 + 0.24) : u1;
    block("granite", f, a, b, 0, SHOPS, 0, 0.24);
    for (const [y, o] of [[4.62, 0.3], [4.82, 0.27], [5.02, 0.33]]) block("chrome", f, a, b, y, y + 0.1, 0, o);
  }
  // Party wall and the rear wing of the survey, against the neighbours.
  wall("stone", west, 0, D, 0, TOP);
  const rear = [[-148.97, 32.9], [W, 32.9], [W, 55.1], [-148.97, 55.1]], roof = 22;
  rear.forEach((p, i) => { if (i !== 1) face(line(p, rear[(i + 1) % 4]), 0, roof, i === 3 ? pairs(4)(22.2) : pairs(3)(20.57), { sill: 5, fan: "" }); });
  terrace(rear, roof, { skip: [0, 1] });
  terrace([[W, 0], [0, 0], [0, D], [W, D]], TOP);
}

let near;
export function build(renderer) {
  const kit = builder(materials(renderer)), root = new T.Group();
  near = new T.Group();
  base(kit);
  shaft(kit);
  mast(kit);
  kit.finish(root, near);
  root.add(near);
  return root;
}
// Shop rooms, doors and lettering are dropped once they are too small to see.
export function tick(seconds, at) {
  if (near) near.visible = Math.hypot(at.x - 367, at.z + 826) < 520;
}
