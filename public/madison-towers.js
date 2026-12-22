import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";
import { weathered } from "./weather.js?v=age1";
// East side of Madison Square, in metres.
// Metropolitan Life Tower (1909, refaced 1964), lot 954036: 75 x 85 ft, 700 ft
// to the tip. The survey's 183 m is the parapet of the lookout above the
// pyramid; levels between come from a camera fit to street photographs.
// New York Life Building (1928), lot 10767: 615 ft. The survey's 143 m is the
// foot of the gilded roof, which with its published 88 ft and the 57 ft
// lantern reaches the published height. Setbacks follow the original plans.
export const LOTS = [954036, 10767];
const MET = [[217.09, -46.6], [239.44, -34.23], [229.51, -14.71], [206.5, -27.46]]; // N, E, S, W
const LIFE = [[303.61, -199.55], [332.47, -251.35], [442.39, -190.24], [413.55, -138.35]]; // W, N, E, S
export const HEIGHTS = { metTip: 213.4, metLookout: 183, clock: 101.5, lifeTip: 187.5, lifeRoof: 143.3 };
export const DIAL = 8.08; // 26 ft 6 in

// Hand angles, clockwise from twelve, for New York at a Unix time in ms.
const zone = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" });
let hourSlot = -1, hourNow = 0;
export function clockAngles(ms, out = [0, 0]) {
  // The offset can only change on the hour, so ask for it once an hour.
  const slot = Math.floor(ms / 3600000);
  if (slot !== hourSlot) {
    hourSlot = slot;
    hourNow = Number(zone.format(ms));
  }
  const past = ms / 3600000 - slot;
  out[0] = ((hourNow % 12) + past) * (Math.PI / 6);
  out[1] = past * Math.PI * 2;
  return out;
}

const canvas = (w, h, draw) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
};
const grey = (v) => `rgb(${v},${v},${v})`;
const rand = ((s) => () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296)(1909);
const FLAT = [[0, 0], [0, 1], [1, 1], [1, 0]];

// Smooth ashlar: six 60 cm courses with fine joints.
function ashlar(g, w, h) {
  const r = h / 6;
  for (let i = 0; i < 6; i++)
    for (let x = i % 2 ? -w / 6 : 0; x < w; x += w / 3) {
      g.fillStyle = grey(226 + Math.floor(rand() * 14));
      g.fillRect(x, i * r, w / 3, r);
      g.fillStyle = grey(186);
      g.fillRect(x, i * r, 2, r);
      g.fillRect(x, i * r, w / 3, 2);
    }
}
// Rows: bronze sash, pale hotel casement, lit bronze grille.
function windows(color, glow) {
  const c = color.getContext("2d"), e = glow.getContext("2d"), S = 128;
  e.fillStyle = "#000";
  e.fillRect(0, 0, 1024, 512);
  for (let row = 0; row < 3; row++)
    for (let v = 0; v < 8; v++) {
      const x = v * S, y = row * S, lit = row === 2 || v === 2 || v === 5;
      const both = (a, b, p, q, tone) => {
        c.fillStyle = tone;
        c.fillRect(x + a, y + b, p, q);
        e.fillStyle = "#000";
        e.fillRect(x + a, y + b, p, q);
      };
      const sky = c.createLinearGradient(x, y, x + 40, y + S);
      sky.addColorStop(0, "#5f7488");
      sky.addColorStop(0.5, "#33404c");
      sky.addColorStop(1, "#1d242b");
      c.fillStyle = sky;
      c.fillRect(x, y, S, S);
      if (lit) {
        const warm = c.createLinearGradient(x, y, x, y + S);
        warm.addColorStop(0, row === 2 ? "#ffd79a" : "#e9c48c");
        warm.addColorStop(1, "#80603c");
        c.fillStyle = e.fillStyle = warm;
        c.fillRect(x, y, S, S);
        e.globalAlpha = row === 2 ? 0.8 : 0.4 + rand() * 0.4;
        e.fillRect(x, y, S, S);
        e.globalAlpha = 1;
      }
      if (row === 0) {
        if (rand() < 0.55) both(0, 0, S, 18 + rand() * 48, "#aca28e");
        for (const [a, b, p, q] of [[0, 0, S, 7], [0, 119, S, 9], [0, 0, 8, S], [120, 0, 8, S], [0, 60, S, 7]]) both(a, b, p, q, "#2d2620");
      } else if (row === 1) {
        if (rand() < 0.7) both(0, 0, S, 34 + rand() * 50, "#c5c8c6");
        for (let k = 10; k < 118 && v % 2; k += 9) both(k, 0, 2, S, "#3d4850");
        for (const [a, b, p, q] of [[0, 0, S, 8], [0, 120, S, 8], [0, 0, 9, S], [119, 0, 9, S]]) both(a, b, p, q, "#c4c6c1");
      } else {
        // Bronze: a grille overhead and a pair of glazed doors with kick plates.
        for (let k = 0; k <= 16; k++) both(k * 7.8, 0, 2, 74, "#2a2018");
        for (let b = 0; b < 74; b += 9) both(0, b, S, 2, "#2a2018");
        both(0, 70, S, 9, "#33271b");
        both(0, 118, S, 10, "#33271b");
        for (const x0 of [0, 30, 61, 93, 122]) both(x0, 70, 6, 58, "#33271b");
        for (const x0 of [55, 70]) both(x0, 94, 2, 14, "#a98c55");
      }
    }
}
// Left half: wheel and scrolls in a sunk panel. Right half: diamond lattice.
function tracery(g, w, h) {
  const s = h;
  g.fillStyle = grey(158);
  g.fillRect(0, 0, w, h);
  const cut = (n, tone, fn) => { g.strokeStyle = grey(tone); g.lineWidth = n; g.beginPath(); fn(); g.stroke(); };
  for (const [d, tone, k] of [[4, 104, 1.25], [0, 236, 1]]) {
    g.save();
    g.beginPath(); g.rect(0, 0, s, s); g.clip();
    g.translate(d, d);
    cut(13 * k, tone, () => g.arc(s / 2, s / 2, s * 0.3, 0, 7));
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2, x = s / 2 + Math.cos(a) * s * 0.145, y = s / 2 + Math.sin(a) * s * 0.145;
      cut(8 * k, tone, () => g.arc(x, y, s * 0.11, a - 2.1, a + 2.1));
      const cx = s / 2 + Math.sign(Math.cos(a)) * s * 0.39, cy = s / 2 + Math.sign(Math.sin(a)) * s * 0.39;
      cut(8 * k, tone, () => { for (let t = 0; t < 9; t += 0.3) g.lineTo(cx + Math.cos(t + a) * t * s * 0.011, cy + Math.sin(t + a) * t * s * 0.011); });
    }
    g.fillStyle = grey(tone);
    g.beginPath(); g.arc(s / 2, s / 2, s * 0.05, 0, 7); g.fill();
    g.restore();
    g.save();
    g.beginPath(); g.rect(s, 0, s, s); g.clip();
    for (let i = -4; i < 9; i++) for (const f of [1, -1])
      cut(9 * k, tone, () => { g.moveTo(s + (i * s) / 4 + d, d + (f > 0 ? 0 : s)); g.lineTo(s + (i * s) / 4 + s + d, d + (f > 0 ? s : 0)); });
    g.restore();
  }
  g.strokeStyle = grey(236);
  g.lineWidth = 14;
  g.strokeRect(0, 0, s, s);
  g.strokeRect(s, 0, s, s);
}
// Concrete dial with mosaic, blue glazed band, 60 dots and 4 ft numerals.
function dial(g, S) {
  const R = S / 2, m = S / DIAL, at = (r, a) => [R + Math.sin(a) * r * m, R - Math.cos(a) * r * m];
  g.fillStyle = "#c9c4b4";
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 6)
    for (let x = 0; x < S; x += 6) {
      g.fillStyle = `rgba(${rand() < 0.5 ? "255,250,235" : "110,104,90"},${rand() * 0.16})`;
      g.fillRect(x, y, 5, 5);
    }
  const ring = (r, w, tone) => {
    g.strokeStyle = tone;
    g.lineWidth = w * m;
    g.beginPath();
    g.arc(R, R, r * m, 0, 7);
    g.stroke();
  };
  ring(3.96, 0.12, "#4f9c98");
  ring(3.42, 0.09, "#5fa9a5");
  ring(3.34, 0.03, "#8fc0ba");
  g.fillStyle = "#1c2322";
  for (let i = 0; i < 60; i++) {
    g.beginPath();
    g.arc(...at(3.69, (i * Math.PI) / 30), 0.115 * m, 0, 7);
    g.fill();
  }
  // Tiled corona of scrolls about the hub.
  g.strokeStyle = g.fillStyle = "#66a5a3";
  g.lineWidth = 0.04 * m;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    g.beginPath();
    g.moveTo(...at(0.7, a));
    g.lineTo(...at(i % 2 ? 1.2 : 1.6, a));
    g.stroke();
    for (const k of [-1, 1]) {
      g.beginPath();
      g.arc(...at(1.05, a + k * 0.16), 0.11 * m, 0, 7);
      g.stroke();
    }
    g.beginPath();
    g.arc(...at(i % 2 ? 1.25 : 1.65, a), 0.07 * m, 0, 7);
    g.fill();
  }
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `600 ${1.22 * m / 0.72}px "Helvetica Neue", Arial, sans-serif`;
  for (let i = 1; i <= 12; i++) {
    const [x, y] = at(2.62, (i * Math.PI) / 6), base = y + 0.61 * m;
    g.lineWidth = 0.05 * m;
    g.strokeStyle = "#6f8f7d";
    g.strokeText(i, x, base);
    g.fillStyle = "#1a2120";
    g.fillText(i, x, base);
  }
}

let hands = null, drawn = -1;
const angles = [0, 0], spin = new T.Matrix4(), placed = new T.Matrix4();
function setHands(ms) {
  clockAngles(ms, angles);
  hands.meshes.forEach((mesh, k) => {
    spin.makeRotationZ(-angles[k]);
    for (let i = 0; i < 4; i++) mesh.setMatrixAt(i, placed.multiplyMatrices(hands.faces[i], spin));
    mesh.instanceMatrix.needsUpdate = true;
  });
}
export function tick() {
  if (!hands) return;
  // A quarter-minute step moves the 3.5 m hand 9 cm.
  const now = Date.now(), step = Math.floor(now / 15000);
  if (step === drawn) return;
  drawn = step;
  setHands(now);
}

export function build(renderer) {
  const kit = masonry(renderer, { floor: 3.6, shaft: 0xc9bda6, base: 0x8f836f, leaf: 0xbfb29b, plain: 0xc2b6a0 }),
    { group, mats, put, P, wall, opening, stamp } = kit,
    aniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (c, srgb = true) => {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const stone = canvas(512, 512, ashlar), color = canvas(1024, 512, () => {}), glow = canvas(1024, 512, () => {});
  windows(color, glow);
  mats.shaft.map = tex(stone);
  mats.shaft.bumpMap = tex(stone, false);
  mats.shaft.bumpScale = 0.8;
  // "base" is the same stone in the shade of the loggia and deep joints.
  mats.base.map = mats.shaft.map;
  mats.base.bumpMap = mats.shaft.bumpMap;
  mats.glass.map = tex(color);
  mats.glass.emissiveMap = tex(glow);
  mats.granite.color.set(0x98938d);
  mats.metal.color.set(0x2a231d); // dark bronze
  const tiles = tex(canvas(64, 64, (g) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = grey(196 + Math.floor(rand() * 58));
      g.fillRect(i * 16, j * 16, 16, 16);
      g.fillStyle = grey(120);
      g.fillRect(i * 16, j * 16, 16, 3);
    }
  }));
  const carved = canvas(512, 256, tracery);
  mats.trace = new T.MeshStandardMaterial({ color: 0xc6baa3, map: tex(carved), bumpMap: tex(carved, false), bumpScale: 3, roughness: 0.88, envMapIntensity: 0.6 });
  weathered(mats.trace);
  const speck = canvas(128, 128, (g) => {
    for (let i = 0; i < 4096; i++) {
      g.fillStyle = grey(205 + Math.floor(rand() * 45));
      g.fillRect((i % 64) * 2, (i >> 6) * 2, 2, 2);
    }
  });
  mats.granite.map = tex(speck);
  mats.gold = new T.MeshStandardMaterial({ color: 0xf0c052, map: tiles, metalness: 0.5, roughness: 0.36, emissive: 0xd9962c, emissiveMap: tiles, emissiveIntensity: 0.3, envMapIntensity: 1.2 });
  mats.lamp = new T.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffdca4, emissiveIntensity: 1.5 });
  mats.plaque = new T.MeshStandardMaterial({ map: tex(canvas(512, 256, (g) => {
    g.fillStyle = "#33281b";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = g.fillStyle = "#c9a566";
    g.lineWidth = 5;
    g.textAlign = "center";
    g.font = "600 38px Georgia, serif";
    [["NEW YORK LIFE", "BUILDING"], ["51 MADISON", "AVENUE"], ["ONE", "MADISON AVENUE"], ["METROPOLITAN", "LIFE TOWER"]].forEach((t, i) => {
      const x = (i % 2) * 256, y = i > 1 ? 128 : 0;
      g.strokeRect(x + 7, y + 7, 242, 114);
      t.forEach((s, k) => g.fillText(s, x + 128, y + 56 + k * 44, 224));
    });
  })), roughness: 0.45, metalness: 0.4 });
  // Floodlights sit on each setback and wash the stone above them.
  const flood = (mat) => {
    const age = mat.onBeforeCompile;
    mat.onBeforeCompile = (s, r) => {
      age(s, r);
      s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
{ float y=vAge.y,k=0.; vec4 at=vAge.x<260.?vec4(117.,135.2,149.,183.):vec4(26.,60.,104.,136.3),
  gain=vAge.x<260.?vec4(.3,.42,.5,.75):vec4(.1,.12,.2,1.);
  for(int i=0;i<4;i++) k+=step(at[i],y)*gain[i]*exp(-(y-at[i])*.13);
  totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.7,.38)*min(k,.8)*.55; }`);
    };
    mat.customProgramCacheKey = () => "madison-flood";
  };
  for (const m of ["shaft", "leaf", "plain", "trace"]) flood(mats[m]);

  // Shared geometry helpers.
  const faces = (poly) => poly.map((p, i) => straight(p, poly[(i + 1) % poly.length]));
  function mitred(poly) {
    const f = faces(poly), n = poly.length, m = poly.map((_, i) => {
      const a = f[(i + n - 1) % n].normal(), b = f[i].normal(), k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
      return [(a[0] + b[0]) / k, (a[1] + b[1]) / k];
    });
    return (i, off) => [poly[i % n][0] + m[i % n][0] * off, poly[i % n][1] + m[i % n][1] * off];
  }
  const grow = (poly, off) => { const at = mitred(poly); return poly.map((_, i) => at(i, off)); };
  function band(poly, profile, mat = "plain") {
    const at = mitred(poly);
    for (let i = 0; i < poly.length; i++)
      for (let k = 1; k < profile.length; k++) {
        const [o0, y0] = profile[k - 1], [o1, y1] = profile[k],
          p = (j, o, y) => { const [x, z] = at(j, o); return [x, y, z]; };
        put(mat, [p(i, o0, y0), p(i, o1, y1), p(i + 1, o1, y1), p(i + 1, o0, y0)], FLAT);
      }
  }
  const course = (poly, y, out, h = 0.4) => band(poly, [[0, y - h], [out * 0.6, y - h * 0.5], [out, y - h * 0.4], [out, y], [0, y + 0.08]]);
  // Flat cap for any simple outline.
  function cap(poly, y, mat = "roof") {
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(poly.map(([x, z]) => new T.Vector2(x, z)), [])) {
      const v = [a, b, c].map((i) => [poly[i][0], y, poly[i][1]]);
      // Wind each triangle to face the sky.
      const up = (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) > 0;
      put(mat, up ? [v[0], v[1], v[2], v[2]] : [v[0], v[2], v[1], v[1]], FLAT);
    }
  }
  // Solid of revolution with n sides about (x, z).
  function lathe([x, z], turn, n, profile, mat, tile = 1) {
    for (let i = 0; i < n; i++) {
      const a = turn + (i * 2 * Math.PI) / n, b = turn + ((i + 1) * 2 * Math.PI) / n;
      for (let k = 1; k < profile.length; k++) {
        const [r0, y0] = profile[k - 1], [r1, y1] = profile[k], p = (t, r, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r],
          w = (Math.PI / n) * (r0 + r1) / tile, h = Math.hypot(y1 - y0, r1 - r0) / tile;
        put(mat, [p(a, r0, y0), p(a, r1, y1), p(b, r1, y1), p(b, r0, y0)], [[0, 0], [0, h], [w, h], [w, 0]]);
      }
    }
  }
  // A square opening with stone spandrels closing its head to an arch: a
  // quarter of the triangles of a cut arch, for the many upper windows.
  function headed(f, u0, u1, y0, y1, o, rise) {
    opening(f, u0, u1, y0, y1, o);
    const { c, w, head, off = 0 } = o, n = 3, d = off + 0.004;
    for (const k of [-1, 1])
      for (let i = 0; i < n; i++) {
        const s = (j) => { const t = (j * Math.PI) / 2 / n; return [c + (k * Math.cos(t) * w) / 2, head - rise + Math.sin(t) * rise]; },
          [a, b] = k < 0 ? [s(i), s(i + 1)] : [s(i + 1), s(i)];
        put("shaft", [P(f, a[0], d, a[1]), P(f, a[0], d, head), P(f, b[0], d, head), P(f, b[0], d, b[1])], FLAT.map(([x, y]) => [x / 9, y / 9]));
        put("plain", [P(f, a[0], d - 0.2, a[1]), P(f, a[0], d, a[1]), P(f, b[0], d, b[1]), P(f, b[0], d - 0.2, b[1])], FLAT);
      }
  }
  // Raised round moulding from r0 to r1 about an arch centre.
  function archivolt(f, c, spring, r0, r1, from, to, mat = "plain", n = 14, rise = 1) {
    const p = (i, r, off) => P(f, c - Math.cos((i * Math.PI) / n) * r, off, spring + Math.sin((i * Math.PI) / n) * r * rise);
    for (let i = 0; i < n; i++) {
      put(mat, [p(i, r0, to), p(i, r1, to), p(i + 1, r1, to), p(i + 1, r0, to)], FLAT);
      put(mat, [p(i, r1, to), p(i, r1, from), p(i + 1, r1, from), p(i + 1, r1, to)], FLAT);
      put(mat, [p(i, r0, from), p(i, r0, to), p(i + 1, r0, to), p(i + 1, r0, from)], FLAT);
    }
  }
  const quad = (f, u0, u1, y0, y1, off, mat, uv = FLAT) =>
    put(mat, [P(f, u0, off, y0), P(f, u0, off, y1), P(f, u1, off, y1), P(f, u1, off, y0)], uv);
  // One carved panel per window: kind 0 is wheel tracery, 1 is lattice.
  const panels = (f, u0, u1, y0, y1, off, n, kind) => {
    for (let j = 0; j < n; j++) {
      const w = (u1 - u0) / n, a = kind / 2;
      quad(f, u0 + j * w, u0 + (j + 1) * w, y0, y1, off, "trace", [[a + 0.5, 0], [a + 0.5, 1], [a, 1], [a, 0]]);
    }
  };
  // Text runs left to right for somebody in the street; walls run the other way.
  function plaque(f, u, y, w, k, off = 0.1) {
    const a = (k % 2) / 2, b = k > 1 ? 0 : 0.5;
    stamp("block", f, u, off / 2, y, w + 0.12, w / 2 + 0.12, off, "metal");
    quad(f, u - w / 2, u + w / 2, y - w / 4, y + w / 4, off + 0.01, "plaque", [[a + 0.5, b], [a + 0.5, b + 0.5], [a, b + 0.5], [a, b]]);
  }
  function balustrade(f, u0, u1, y, off, h = 1.15) {
    stamp("block", f, (u0 + u1) / 2, off, y + 0.12, u1 - u0, 0.24, 0.4);
    stamp("block", f, (u0 + u1) / 2, off, y + h - 0.1, u1 - u0, 0.2, 0.42);
    const n = Math.round((u1 - u0) / 0.42);
    for (let i = 0; i < n; i++) stamp("block", f, u0 + ((i + 0.5) * (u1 - u0)) / n, off, y + h / 2, 0.19, h - 0.4, 0.2);
  }

  tower();
  life();
  return kit.finish();

  // ------------------------------------------------ Metropolitan Life Tower
  function tower() {
    const BASE = 11.4, FLOOR = 3.75, y = (n) => BASE + (n - 3) * FLOOR, // floors 3 to 28
      Y29 = y(29), Y30 = Y29 + 3.25, SILL = 117, ARCH = 127.2, CORN = 134.3,
      F = faces(MET), mid = [0, 1].map((k) => (MET[0][k] + MET[1][k] + MET[2][k] + MET[3][k]) / 4);
    F.forEach((f, side) => {
      const L = f.len, bay = [0.205, 0.5, 0.795].map((t) => t * L), party = side === 1 || side === 2;
      // The neighbour stands 71 m high against the south and east sides.
      // Punched windows in one storey, plain stone between.
      function storey(y0, y1, list, w, sill, head, o = {}) {
        let from = 0;
        list.forEach((c, i) => {
          const to = i === list.length - 1 ? L : (c + list[i + 1]) / 2;
          opening(f, from, to, y0, y1, { c, w, sill, head, mat: "shaft", row: 1, deep: 0.32, v0: 0, ...o });
          from = to;
        });
      }
      const trio = (c, p = 1.5) => [c - p, c, c + p];
      if (party) wall(f, 0, L, 0, y(18), "shaft", 0, 0);
      else {
        const north = side === 0, cuts = [0, (bay[0] + bay[1]) / 2, (bay[1] + bay[2]) / 2, L];
        bay.forEach((c, i) => {
          // 24 St: the hotel door between two windows. Madison: a small door at the south end.
          const portal = north && i === 1, door = !north && i === 0, w = portal ? 3.3 : door ? 2.6 : 2.7, head = portal ? 5.9 : 5.2;
          opening(f, cuts[i], cuts[i + 1], 0, 6.4, { c, w, sill: portal || door ? 0.02 : 0.95, head, mat: "shaft", row: portal || door ? 2 : 3, deep: portal ? 1.3 : 0.55, v0: 0 });
          if (portal) {
            for (const k of [-1, 1]) stamp("block", f, c + k * 2.05, 0.1, 3.3, 0.8, 6.6, 0.32, "granite");
            stamp("block", f, c, 0.1, 6.25, 4.9, 0.7, 0.32, "granite");
            stamp("block", f, c, 1.15, 3.35, 5.4, 0.22, 2.3, "metal");
            stamp("block", f, c, 1.15, 3.22, 4.9, 0.04, 1.9, "lamp");
            plaque(f, c + 3.4, 2.2, 1, 3);
          }
          if (door) {
            stamp("block", f, c, -0.35, 4.35, w, 1.5, 0.2, "metal");
            for (let k = 0; k < 7; k++) stamp("block", f, c, -0.22, 3.75 + k * 0.2, w - 0.2, 0.05, 0.1, "granite");
            stamp("block", f, c, -0.3, 3.4, w, 0.3, 0.4, "granite");
            plaque(f, c + 2.2, 1.9, 0.9, 3);
          }
          // Five-foot granite water table, broken at the doors.
          const open = portal ? 2.45 : door ? 1.3 : 0;
          const runs = open ? [[cuts[i], c - open], [c + open, cuts[i + 1]]] : [[cuts[i], cuts[i + 1]]];
          for (const [a, b] of runs) stamp("block", f, (a + b) / 2, 0.03, open ? 0.76 : 0.47, b - a, open ? 1.52 : 0.94, 0.1, "granite");
          if (!open) for (const [a, b] of [[cuts[i], c - w / 2], [c + w / 2, cuts[i + 1]]]) stamp("block", f, (a + b) / 2, 0.03, 1.23, b - a, 0.58, 0.1, "granite");
        });
        storey(6.4, BASE, bay.flatMap((c) => trio(c, 1.05)), 0.86, 7.5, 9.1, { deep: 0.22 });
      }
      for (let n = party ? 18 : 3; n <= 28; n++) {
        const clock = n >= 25 && n <= 27, y0 = y(n),
          list = clock ? [bay[0] - 1.5, bay[0] - 0.05, bay[2] + 0.05, bay[2] + 1.5] : bay.flatMap((c) => trio(c));
        storey(y0, y0 + FLOOR, list, 1.12, y0 + 0.95, y0 + 2.95);
        for (const c of clock ? [bay[0] - 0.78, bay[2] + 0.78] : bay) {
          const w = clock ? 3.1 : 4.55;
          stamp("block", f, c, 0.06, y0 + 0.86, w, 0.18, 0.3);
        }
      }
      const ten = Array.from({ length: 10 }, (_, i) => L * (0.095 + i * 0.09)),
        five = [0, 1, 2, 3, 4].map((i) => L * (0.18 + i * 0.16));
      storey(Y29, Y30, ten, 0.95, Y29 + 0.75, Y29 + 2.45);
      storey(Y30, SILL, five.flatMap((c) => [c - 0.75, c + 0.75]), 0.9, Y30 + 0.95, Y30 + 2.7);
      // Loggia, floors 31-33: five true arches in front of a set-back wall.
      const w = L * 0.125, spring = ARCH - w / 2, deep = 2.4, N = 12;
      let from = 0;
      five.forEach((c, i) => {
        const a = c - w / 2, b = c + w / 2, to = i === 4 ? L : (c + five[i + 1]) / 2;
        wall(f, from, a, SILL, 129, "shaft", 0, 0);
        wall(f, b, to, SILL, 129, "shaft", 0, 0);
        for (let k = 0; k < N; k++) {
          const s = (j) => { const t = (j * Math.PI) / N; return [c - (Math.cos(t) * w) / 2, spring + (Math.sin(t) * w) / 2]; },
            [p, hp] = s(k), [q, hq] = s(k + 1);
          put("shaft", [P(f, p, 0, hp), P(f, p, 0, 129), P(f, q, 0, 129), P(f, q, 0, hq)],
            [[-p / 4, hp / 3.6], [-p / 4, 129 / 3.6], [-q / 4, 129 / 3.6], [-q / 4, hq / 3.6]]);
          put("base", [P(f, p, -0.75, hp), P(f, p, 0, hp), P(f, q, 0, hq), P(f, q, -0.75, hq)], FLAT);
        }
        put("base", [P(f, a, 0, SILL), P(f, a, 0, spring), P(f, a, -0.75, spring), P(f, a, -0.75, SILL)], FLAT);
        put("base", [P(f, b, -0.75, SILL), P(f, b, -0.75, spring), P(f, b, 0, spring), P(f, b, 0, SILL)], FLAT);
        balustrade(f, a, b, SILL + 0.1, -0.3);
        for (const [lo, hi, s] of [[SILL, 122.6, 118.6], [122.6, 129, 123.6]])
          opening(f, i ? from : deep, i === 4 ? L - deep : to, lo, hi, { c, w: 1.1, sill: s, head: s + 1.9, mat: "base", row: 1, off: -deep, deep: 0.2, v0: 0 });
        from = to;
      });
      put("plain", [P(f, 0, 0, SILL), P(f, 0, -deep, SILL), P(f, L, -deep, SILL), P(f, L, 0, SILL)], FLAT);
      storey(129, CORN, five, 1.15, 129.8, 131.5);
      for (const u of [0.55, L - 0.55]) stamp("block", f, u, -0.1, CORN + 0.65, 2.2, 1.3, 0.75);
      for (let i = 0; i < 4; i++) {
        const a = 1.7 + (i * (L - 3.4)) / 4, b = a + (L - 3.4) / 4;
        balustrade(f, a + 0.35, b - 0.35, CORN + 0.05, 0.05, 1.2);
        if (i) stamp("block", f, a, 0.05, CORN + 0.65, 0.75, 1.3, 0.5);
      }
      face(f, bay[1]);
    });
    band(MET, [[0, BASE - 0.55], [0.12, BASE - 0.4], [0.28, BASE - 0.15], [0.28, BASE], [0, BASE + 0.12]]);
    course(MET, y(11) - 0.1, 0.12, 0.3);
    course(MET, Y29 + 0.05, 0.16, 0.35);
    course(MET, Y30 + 0.1, 0.12, 0.25);
    course(MET, SILL + 0.1, 0.35, 0.6);
    course(MET, 129.2, 0.1, 0.25);
    band(MET, [[0, CORN - 1.1], [0.15, CORN - 1], [0.15, CORN - 0.7], [0.55, CORN - 0.35], [0.6, CORN], [-1.9, CORN + 0.05]]);

    // Setback storeys 35-38.
    const plinth = grow(MET, -1.75), TOP = 148.4;
    faces(plinth).forEach((f, side) => {
      const L = f.len, wide = side % 2 === 0, list = wide ? [0.17, 0.3, 0.45, 0.55, 0.7, 0.83] : [0.21, 0.43, 0.57, 0.79];
      for (const [lo, hi, s] of [[CORN, 140.6, 137.7], [140.6, TOP, 141.8]]) {
        let from = 0;
        list.forEach((t, i) => {
          const to = i === list.length - 1 ? L : ((t + list[i + 1]) / 2) * L;
          opening(f, from, to, lo, hi, { c: t * L, w: 1.15, sill: s, head: s + 1.75, mat: "shaft", row: 1, deep: 0.3, v0: 0 });
          from = to;
        });
      }
      stamp("block", f, L / 2, 0.02, 145.1, L * 0.8, 0.16, 0.12);
      for (const k of [-1, 1]) stamp("block", f, L / 2 + k * L * 0.4, 0.02, 140, 0.16, 10.2, 0.12);
      for (const t of [0.26, 0.5, 0.74]) stamp("block", f, L * t, 0.01, 146.4, 1.1, 0.6, 0.06, "metal");
    });
    band(plinth, [[0, TOP - 0.7], [0.2, TOP - 0.5], [0.5, TOP - 0.1], [0.55, TOP + 0.35], [-0.6, TOP + 0.6]]);

    // Pyramid, floors 39-44.
    const foot = grow(plinth, -0.45), LOW = 148.9, HIGH = 179.4, wide = straight(MET[0], MET[1]), deepF = straight(MET[3], MET[0]);
    const X = [0, 1].map((k) => wide.at(1, 0)[k] - wide.at(0, 0)[k]), Z = [0, 1].map((k) => deepF.at(1, 0)[k] - deepF.at(0, 0)[k]);
    const box = (hx, hz) => [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz]].map(([a, b]) => [mid[0] + X[0] * a + Z[0] * b, mid[1] + X[1] * a + Z[1] * b]);
    const head = box(3.95, 3.3);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, at = (s, t) => { // s across 0-1, t up 0-1
        const m = (a, b, k) => a + (b - a) * k,
          p = [0, 1].map((k) => m(m(foot[i][k], foot[j][k], s), m(head[i][k], head[j][k], s), t));
        return [p[0], LOW + (HIGH - LOW) * t, p[1]];
      }, wBase = straight(foot[i], foot[j]).len;
      put("shaft", [at(0, 0), at(0, 1), at(1, 1), at(1, 0)], [[0, 0], [wBase / 11, 9.2], [wBase / 5.6, 9.2], [wBase / 4, 0]]);
      // Hip ribs and the diagonal lattice of raised joints.
      const n = straight(foot[i], foot[j]).normal(), lift = (p, d) => [p[0] + n[0] * d, p[1] + d * 0.3, p[2] + n[1] * d];
      const strip = (s0, t0, s1, t1, w, d) => put(w > 0.02 ? "plain" : "base", [lift(at(s0 - w, t0), d), lift(at(s1 - w, t1), d), lift(at(s1 + w, t1), d), lift(at(s0 + w, t0), d)], FLAT);
      strip(0.045, 0, 0.08, 1, 0.04, 0.09);
      strip(0.955, 0, 0.92, 1, 0.04, 0.09);
      for (let k = -4; k < 6; k++)
        for (const flip of [0, 1]) {
          // Clip each diagonal to the panel between the hips.
          const s0 = 0.1 + k * 0.16, slope = 0.95, a = Math.max(0.02, (0.1 - s0) / slope), b = Math.min(0.93, (0.9 - s0) / slope);
          if (b - a < 0.05) continue;
          const s = (t) => (flip ? 1 - s0 - slope * t : s0 + slope * t);
          strip(s(a), a, s(b), b, 0.0035, 0.05);
        }
      // Hooded dormers: 3, 2, 1, 1 on the narrow sides; one more a row on the wide.
      const rows = i % 2 ? [3, 2, 1, 1] : [4, 3, 2, 1];
      rows.forEach((count, r) => {
        const t = 0.13 + r * 0.205;
        for (let c = 0; c < count; c++) {
          const s = 0.5 + (c - (count - 1) / 2) * (0.23 + r * 0.035), p = at(s, t), f = { at: (u, off) => [p[0] + n[1] * -u + n[0] * off, p[2] + n[0] * u + n[1] * off], normal: () => n };
          const g = { ...f, at: (u, off) => [p[0] - n[1] * u + n[0] * off, p[2] + n[0] * u + n[1] * off] };
          archivolt(g, 0, p[1] + 0.75, 0.55, 0.72, -1, 0.3, "base", 8);
          archivolt(g, 0, p[1] + 0.75, 0.72, 0.98, -1, 0.46, "plain", 8);
          for (const k of [-1, 1]) stamp("block", g, k * 0.72, -0.1, p[1] + 0.35, 0.34, 0.85, 1);
          stamp("block", g, 0, 0.02, p[1] - 0.12, 1.9, 0.2, 1.1);
          stamp("block", g, 0, -0.25, p[1] + 0.62, 1.1, 1.3, 0.7, "metal");
        }
      });
    }
    // Lookout on corbels; its parapet is the surveyed 183 m.
    const deck = box(5.25, 4.6);
    faces(deck).forEach((f) => {
      const n = Math.round(f.len / 1.7);
      for (let i = 1; i < n; i++) {
        const u = 0.4 + ((f.len - 0.8) * i) / n;
        stamp("block", f, u, -0.35, 180.9, 0.5, 1, 0.75);
        stamp("block", f, u, -0.75, 180, 0.5, 1.2, 0.8);
      }
      lathe(f.at(0.35, -0.35), 0, 10, [[0.1, 178.9], [0.35, 179.6], [0.8, 180.9], [0.95, 181.3], [0.95, 183], [0, 183.02]], "plain");
      for (let i = 0; i < 3; i++) balustrade(f, 0.9 + (i * (f.len - 1.8)) / 3, 0.7 + ((i + 1) * (f.len - 1.8)) / 3, 181.8, -0.15, 1.2);
    });
    band(head, [[0, HIGH - 0.1], [0, 181.2]], "shaft");
    band(deck, [[-1.2, 181.2], [0.05, 181.35], [0.2, 181.5], [0.2, 181.85], [-0.3, 181.9]]);
    cap(deck, 181.85, "roof");

    // Two-storey octagonal belfry with its bells, then the gilded cupola.
    const turn = Math.atan2(X[1], X[0]) + Math.PI / 8, V = (r, i) => [mid[0] + Math.cos(turn + (i * Math.PI) / 4) * r, mid[1] + Math.sin(turn + (i * Math.PI) / 4) * r];
    lathe(mid, turn, 8, [[3.3, 181.8], [3.3, 184.3], [3, 184.5], [0, 184.5]], "shaft", 4);
    lathe(mid, turn, 8, [[1.25, 184.4], [1.25, 192.4]], "shaft", 4);
    for (let i = 0; i < 8; i++) {
      const [x, z] = V(2.85, i), f = { at: () => [x, z], normal: () => [Math.cos(turn + (i * Math.PI) / 4), Math.sin(turn + (i * Math.PI) / 4)] };
      stamp("block", f, 0, 0, 188.3, 0.72, 7.6, 0.72);
      stamp("block", f, 0, 0, 184.8, 0.95, 0.6, 0.95);
      stamp("block", f, 0, 0, 191.9, 0.95, 0.5, 0.95);
      if (i % 2) {
        const a = turn + ((i + 0.5) * Math.PI) / 4;
        lathe([mid[0] + Math.cos(a) * 2.15, mid[1] + Math.sin(a) * 2.15], 0, 10, [[0.72, 184.9], [0.6, 185.2], [0.45, 185.9], [0.25, 186.2], [0, 186.3]], "metal");
      }
    }
    lathe(mid, turn, 8, [[2.4, 192], [3.25, 192.1], [3.25, 193.3], [3.7, 193.6], [3.75, 194], [2.7, 194.15]], "plain");
    lathe(mid, turn, 8, [[2.75, 194.1], [2.75, 195.3], [2.6, 196.8], [2.2, 198.2], [1.6, 199.4], [1.15, 200.2], [1.25, 200.6], [1.95, 201.3], [2, 201.6], [0.8, 201.65]], "gold", 1.6);
    for (let i = 0; i < 8; i++) {
      const a = turn + ((i + 0.5) * Math.PI) / 4, f = { at: (u, o) => [mid[0] + Math.cos(a) * (2.5 + o) - Math.sin(a) * u, mid[1] + Math.sin(a) * (2.5 + o) + Math.cos(a) * u], normal: () => [Math.cos(a), Math.sin(a)] };
      archivolt(f, 0, 195.5, 0.42, 0.66, -0.3, 0.2, "gold", 8);
      stamp("block", f, 0, -0.05, 195.3, 0.8, 1, 0.3, "metal");
      stamp("block", f, 0, -0.72, 202.7, 1.42, 0.08, 0.08, "gold");
      for (let k = -2; k < 3; k++) stamp("block", f, k * 0.3, -0.72, 202.15, 0.05, 1.1, 0.05, "gold");
    }
    lathe(mid, turn, 8, [[0.8, 201.6], [0.55, 202.6], [0.6, 204.1], [0.85, 204.5]], "gold", 1.6);
    lathe(mid, turn, 8, [[0.75, 204.5], [1.12, 206.9]], "lamp");
    for (let i = 0; i < 8; i++) {
      const [x, z] = V(1.08, i), f = { at: () => [x, z], normal: () => [Math.cos(turn), Math.sin(turn)] };
      stamp("block", f, 0, 0, 206, 0.12, 3.1, 0.12, "gold");
    }
    lathe(mid, turn, 8, [[1.2, 206.9], [0.6, 207.8], [0.2, 208.7], [0.22, 209.2]], "gold", 1.6);
    lathe(mid, 0, 12, [[0.2, 209.1], [0.55, 209.45], [0.68, 209.9], [0.55, 210.35], [0.2, 210.7], [0.13, 210.9], [0, 213.4]], "gold", 1.6);

    // The four dials share one texture and two sets of hands.
    function face(f, c) {
      const y = HEIGHTS.clock, R = DIAL / 2, n = f.normal(), rows = 40;
      stamp("block", f, c, 0.02, y, 10.3, 10.3, 0.16);
      for (let i = 0; i < rows; i++) {
        const a = (i * 2 * Math.PI) / rows, b = ((i + 1) * 2 * Math.PI) / rows,
          p = (t, r, o) => P(f, c + Math.sin(t) * r, o, y + Math.cos(t) * r), uv = (t) => [0.5 - Math.sin(t) / 2, 0.5 + Math.cos(t) / 2];
        put("dial", [p(a, 0, 0.3), p(a, R, 0.3), p(b, R, 0.3), p(b, R, 0.3)], [[0.5, 0.5], uv(a), uv(b), uv(b)]);
        // Fruit-and-flower wreath.
        const ring = [[R, 0.3], [R + 0.12, 0.62], [R + 0.5, 0.72], [R + 0.85, 0.5], [R + 0.95, 0.1]];
        for (let k = 1; k < ring.length; k++) {
          const [r0, o0] = ring[k - 1], [r1, o1] = ring[k];
          put("leaf", [p(a, r0, o0), p(a, r1, o1), p(b, r1, o1), p(b, r0, o0)], [[i * 0.32, k * 0.2], [i * 0.32, k * 0.2 + 0.2], [i * 0.32 + 0.32, k * 0.2 + 0.2], [i * 0.32 + 0.32, k * 0.2]]);
        }
      }
      // A shell and a pair of dolphins in each corner.
      for (const h of [-1, 1]) for (const v of [-1, 1]) {
        stamp("ball", f, c + h * 3.85, 0.4, y + v * 3.85, 1.25, 1.25, 0.75);
        stamp("ball", f, c + h * 4.65, 0.25, y + v * 3.3, 0.55, 1.7, 0.6);
        stamp("ball", f, c + h * 3.3, 0.25, y + v * 4.65, 1.7, 0.55, 0.6);
        stamp("ring", f, c + h * 4.6, 0.2, y + v * 4.6, 0.8, 0.8, 0.8);
      }
      const [x, z] = f.at(c, 0.42);
      (hands ??= { faces: [], meshes: [] }).faces.push(new T.Matrix4().makeRotationY(Math.atan2(n[0], n[1])).setPosition(x, y, z));
      if (hands.faces.length < 4) return;
      const copper = new T.MeshStandardMaterial({ color: 0x27463f, roughness: 0.6, metalness: 0.25 });
      // Hour 13 ft 4 in and minute 17 ft long, crescent counterweights included.
      hands.meshes = [[2.5, 1.56, 0.4, 0], [3.55, 1.63, 0.32, 0.14]].map(([tip, tail, w, z0]) => {
        const s = new T.Shape();
        s.moveTo(-w * 0.6, 0.3);
        s.lineTo(-w / 2, tip - 0.95); s.lineTo(-w * 1.05, tip - 0.8); s.lineTo(-w * 0.55, tip - 0.6);
        s.lineTo(0, tip);
        s.lineTo(w * 0.55, tip - 0.6); s.lineTo(w * 1.05, tip - 0.8); s.lineTo(w / 2, tip - 0.95);
        s.lineTo(w * 0.6, 0.3);
        s.absarc(0, 0, 0.5, 0.9, -0.9, true);
        s.lineTo(w * 0.45, 0.75 - tail);
        s.quadraticCurveTo(0.75, 0.55 - tail, 0.62, -tail);
        s.quadraticCurveTo(0, 0.85 - tail, -0.62, -tail);
        s.quadraticCurveTo(-0.75, 0.55 - tail, -w * 0.45, 0.75 - tail);
        s.lineTo(-0.31, -0.39);
        s.absarc(0, 0, 0.5, Math.PI + 0.9, Math.PI - 0.9, true);
        const g = new T.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, z0),
          m = new T.InstancedMesh(g, copper, 4);
        m.frustumCulled = false;
        group.add(m);
        return m;
      });
      const map = tex(canvas(1024, 1024, dial));
      mats.dial = new T.MeshStandardMaterial({ map, roughness: 0.55, emissive: 0xffe9c4, emissiveMap: map, emissiveIntensity: 0.3 });
      drawn = -1;
      tick();
    }
  }

  // ------------------------------------------------ New York Life Building
  function life() {
    const [A, B, , D] = LIFE, dist = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]), long = dist(A, D), wide = dist(A, B),
      E = [0, 1].map((k) => (D[k] - A[k]) / long), N = [0, 1].map((k) => (B[k] - A[k]) / wide),
      mid = [0, 1].map((k) => (B[k] + D[k]) / 2),
      G = (list) => list.map(([e, n]) => [mid[0] + E[0] * e + N[0] * n, mid[1] + E[1] * e + N[1] * n]);
    // Outlines clockwise from the south-west corner, east and north of centre.
    const a = long / 2, b = wide / 2,
      base = G([[-a, -b], [-a, b], [a, b], [a, -b]]),
      half = [[-56.8, 24], [-35.5, 24], [-35.5, 17.4], [-24.3, 17.4], [-24.3, 24], [24.3, 24], [24.3, 17.4], [35.5, 17.4], [35.5, 24], [56.8, 24]],
      lower = G([...half, ...half.map(([e, n]) => [-e, -n])]),
      arm = [[-35, 10], [-16, 10], [-16, 16.5], [16, 16.5], [16, 10], [35, 10]],
      upper = G([...arm, ...arm.map(([e, n]) => [-e, -n])]),
      box = (e, n) => G([[-e, -n], [-e, n], [e, n], [e, -n]]);
    const REC = 0.38;

    // One tier: piers run its full height, windows sit back between them.
    function tier(poly, floors, top, bays, { cornice = 1.7, arched = [], gargoyles = true } = {}) {
      const y0 = floors[0], end = floors[floors.length - 1];
      faces(poly).forEach((f, e) => {
        const plan = bays(f.len, e), weight = (n) => (n === 1 ? 0.78 : n === 3 ? 1.3 : 1), sum = plan.reduce((s, n) => s + weight(n), 0);
        let u = 0;
        plan.forEach((n, i) => {
          const w = (f.len * weight(n)) / sum, c = u + w / 2, pitch = Math.min(1.75, (w - 1) / n), h = (n * pitch + 0.14) / 2, p = c - h, q = c + h;
          wall(f, u, p, y0, top, "shaft", 0, 0);
          wall(f, q, u + w, y0, top, "shaft", 0, 0);
          put("plain", [P(f, p, 0, y0), P(f, p, 0, end), P(f, p, -REC, end), P(f, p, -REC, y0)], FLAT);
          put("plain", [P(f, q, -REC, y0), P(f, q, -REC, end), P(f, q, 0, end), P(f, q, 0, y0)], FLAT);
          put("plain", [P(f, p, -REC, end), P(f, p, 0, end), P(f, q, 0, end), P(f, q, -REC, end)], FLAT);
          for (let k = 0; k < floors.length - 1; k++) {
            const lo = floors[k], hi = floors[k + 1];
            for (let j = 0; j < n; j++) {
              const from = p + ((q - p) * j) / n, to = p + ((q - p) * (j + 1)) / n;
              const o = { c: (from + to) / 2, w: pitch - 0.42, sill: lo + 0.95, head: Math.min(hi - 0.7, lo + 4.6), mat: "shaft", off: -REC, deep: 0.26, v0: 0 };
              if (arched.includes(k)) headed(f, from, to, lo, hi, o, hi - lo > 5 ? 0.66 : 0.42);
              else opening(f, from, to, lo, hi, o);
            }
            const v = lo + 0.95, o = -REC + 0.16; // sill: front and weathered top
            put("plain", [P(f, p, o, v - 0.18), P(f, p, o, v), P(f, q, o, v), P(f, q, o, v - 0.18)], FLAT);
            put("plain", [P(f, p, o, v), P(f, p, -REC, v + 0.03), P(f, q, -REC, v + 0.03), P(f, q, o, v)], FLAT);
          }
          // Tracery panels fill the parapet between the piers.
          panels(f, p, q, end, top - 0.35, 0.02, n, 0);
          wall(f, p, q, top - 0.35, top, "shaft", 0, 0);
          if (i) {
            stamp("block", f, u, -0.1, top + 0.3, 1, 0.8, 0.7);
            if (gargoyles) {
              stamp("block", f, u, 0.65, top - 0.55, 0.3, 0.36, 1.3);
              stamp("block", f, u, 1.32, top - 0.45, 0.36, 0.5, 0.4);
            }
          }
          u += w;
        });
      });
      band(poly, [[0, top], [0.08, top], [0.08, top + 0.18], [-0.45, top + 0.22], [-0.45, top - cornice + 0.6]]);
      cap(poly, top - cornice + 0.7);
    }
    const run = (from, step, n) => Array.from({ length: n + 1 }, (_, i) => from + step * i);

    // Arcade storey: 9 arches to the avenues, 19 to the streets.
    const STRING = 10.4, TIER = [STRING, 14.4, 18.5, 23];
    faces(base).forEach((f, side) => {
      const avenue = side % 2 === 0, count = avenue ? 9 : 19, w = (f.len - 2.8) / count, centre = (count - 1) / 2;
      wall(f, 0, 1.4, 0, 26.2, "shaft", 0, 0);
      wall(f, f.len - 1.4, f.len, 0, 26.2, "shaft", 0, 0);
      const solid = (from, to) => {
        // Granite base, 1.5 m, with a moulded limestone foot above.
        stamp("block", f, (from + to) / 2, 0.1, 0.75, to - from, 1.5, 0.36, "granite");
        stamp("block", f, (from + to) / 2, 0.07, 1.65, to - from, 0.32, 0.24);
      };
      let laid = -0.28;
      for (let i = 0; i < count; i++) {
        const u = 1.4 + i * w, c = u + w / 2, great = avenue && i === centre,
          ogee = avenue ? Math.abs(i - centre) === 1 : i === 6 || i === 12;
        const width = great ? 4.7 : ogee ? 2.3 : 3.9, top = great ? 10.3 : ogee ? 5.9 : 8.35;
        opening(f, u, u + w, 0, great ? 13 : STRING, { c, w: width, sill: great || ogee ? 0.03 : 0.75, head: top, arch: ogee ? 0.45 : true, mat: "shaft", row: great || ogee ? 2 : 3, deep: great ? 3.4 : ogee ? 1.5 : 0.95, v0: 0 });
        solid(laid, c - width / 2);
        laid = c + width / 2;
        if (!great && !ogee) stamp("block", f, c, 0.02, 0.36, width, 0.72, 0.1, "granite");
        const spring = top - width / 2;
        if (great) {
          archivolt(f, c, spring, width / 2, width / 2 + 0.3, 0, 0.1, "plain", 20);
          archivolt(f, c, spring, width / 2 + 0.3, width / 2 + 0.72, 0, 0.26, "leaf", 20);
          for (const d of [0.7, 1.5, 2.3, 3.1]) archivolt(f, c, spring, width / 2 - 0.14, width / 2 + 0.05, -d - 0.2, -d, "leaf", 16);
          for (const k of [-1, 1]) {
            stamp("block", f, c + k * (width / 2 + 0.52), 0.16, spring - 0.22, 0.5, 0.46, 0.44);
            // Iron gates folded back against the reveals, and wall lanterns.
            for (let g = 0; g < 7; g++) stamp("block", f, c + k * (width / 2 - 0.12), -0.3 - g * 0.2, 1.55, 0.05, 3.1, 0.05, "metal");
            for (const h of [0.3, 1.3, 2.7]) stamp("block", f, c + k * (width / 2 - 0.12), -0.9, h, 0.07, 0.12, 1.4, "metal");
            lantern(f, c + k * (width / 2 + 0.85), 4.3);
            lantern(f, c + k * (width / 2 + 4.2), 4.3);
            plaque(f, c + k * (width / 2 + 0.75), 2.45, 0.9, k < 0 ? 0 : 1);
          }
          stamp("block", f, c, -1.5, 5.6, 0.5, 1.2, 0.5, "lamp");
          stamp("block", f, c, -1.5, 7.6, 0.06, 2.8, 0.06, "metal");
          // Corbelled balcony over the arch.
          for (const [y, out, extra] of [[11.6, 0.45, 0], [11.95, 0.75, 0.5], [12.3, 1.05, 0.9]]) stamp("block", f, c, out / 2, y, 5.2 + extra, 0.36, out, "leaf");
          for (let k = 0; k < 4; k++) stamp("block", f, c - 2.95 + k * 1.967, 1, 13.1, 0.3, 1.3, 0.3);
          for (let k = 0; k < 3; k++) {
            const at = c - 1.967 + k * 1.967;
            stamp("block", f, at, 1, 13, 1.7, 0.96, 0.12);
            panels(f, at - 0.85, at + 0.85, 12.52, 13.48, 1.07, 2, 0);
          }
          for (const k of [-1, 1]) stamp("block", f, c + k * 2.95, 0.5, 13, 0.12, 0.9, 0.9, "leaf");
          stamp("block", f, c, 1, 13.65, 6.2, 0.16, 0.36);
        } else if (ogee) {
          // Hood mould rising to a finial.
          const line = [[-1.55, 5.1], [-1.4, 5.75], [-0.95, 6.3], [-0.4, 6.75], [-0.12, 7.4], [0, 8.1]];
          for (const k of [-1, 1]) {
            for (let j = 1; j < line.length; j++) {
              const [p, y] = line[j - 1], [q, z] = line[j], s = [[c + k * p * -1, y], [c + k * q * -1, z]];
              if (s[0][0] > s[1][0]) s.reverse();
              const [[u0, h0], [u1, h1]] = s;
              put("leaf", [P(f, u0, 0.22, h0), P(f, u0, 0.22, h0 + 0.34), P(f, u1, 0.22, h1 + 0.34), P(f, u1, 0.22, h1)], FLAT);
              put("plain", [P(f, u0, 0.22, h0 + 0.34), P(f, u0, 0, h0 + 0.34), P(f, u1, 0, h1 + 0.34), P(f, u1, 0.22, h1 + 0.34)], FLAT);
              put("plain", [P(f, u0, 0, h0), P(f, u0, 0.22, h0), P(f, u1, 0.22, h1), P(f, u1, 0, h1)], FLAT);
              if (j > 1 && j < 5) stamp("block", f, c + k * line[j][0], 0.18, line[j][1] + 0.42, 0.2, 0.3, 0.22);
            }
            stamp("block", f, c + k * 1.55, 0.14, 4.98, 0.34, 0.36, 0.34);
            stamp("block", f, c + k * 1.32, -0.05, 2.5, 0.34, 5, 0.3);
            for (let g = 0; g < 5; g++) stamp("block", f, c + k * 1.06, -0.25 - g * 0.2, 1.5, 0.05, 2.9, 0.05, "metal");
          }
          stamp("block", f, c, 0.12, 8.5, 0.18, 1.2, 0.2);
          stamp("ball", f, c, 0.15, 9.2, 0.36, 0.6, 0.36);
          stamp("ball", f, c, 0.1, 6.65, 0.62, 0.7, 0.34);
        } else {
          // Stepped mouldings, bronze transom bar and a low bulkhead.
          archivolt(f, c, spring, width / 2, width / 2 + 0.22, -0.3, 0.05, "plain", 12);
          archivolt(f, c, spring, width / 2 + 0.22, width / 2 + 0.5, 0, 0.13, "plain", 12);
          stamp("block", f, c, -0.8, 5.7, width, 0.5, 0.24, "metal");
          for (const k of [-1, 0, 1]) stamp("block", f, c + k * 0.98, -0.88, 7, 0.09, 2.5, 0.1, "metal");
        }
        // Storeys 2-4: windows between buttresses under traceried panels.
        const n = great ? 3 : ogee && avenue ? 1 : 2, pitch = 1.72, h = (n * pitch + 0.1) / 2, p = c - h, q = c + h, foot = great ? 13 : STRING;
        wall(f, u, p, foot, 26.2, "shaft", 0, 0);
        wall(f, q, u + w, foot, 26.2, "shaft", 0, 0);
        put("plain", [P(f, p, 0, foot), P(f, p, 0, 23), P(f, p, -0.5, 23), P(f, p, -0.5, foot)], FLAT);
        put("plain", [P(f, q, -0.5, foot), P(f, q, -0.5, 23), P(f, q, 0, 23), P(f, q, 0, foot)], FLAT);
        put("plain", [P(f, p, -0.5, 23), P(f, p, 0, 23), P(f, q, 0, 23), P(f, q, -0.5, 23)], FLAT);
        for (let k = great ? 1 : 0; k < 3; k++) {
          const lo = great && k === 1 ? 13 : TIER[k], hi = TIER[k + 1];
          for (let j = 0; j < n; j++) {
            const from = p + ((q - p) * j) / n, to = p + ((q - p) * (j + 1)) / n;
            const o = { c: (from + to) / 2, w: 1.4, sill: k ? TIER[k] + 1.15 : lo + 0.35, head: hi - (k === 2 ? 0.45 : 0.35), mat: "shaft", off: -0.5, deep: 0.25, v0: 0 };
            if (k === 2) headed(f, from, to, lo, hi, o, 0.7);
            else opening(f, from, to, lo, hi, o);
          }
          if (k === 1 && !great) panels(f, p, q, 14.12, 15.45, -0.2, n, 0);
          if (k === 2) panels(f, p, q, 18.25, 19.5, -0.42, n, 1);
          if (k === 1 && !great) for (const h of [14.08, 15.5]) stamp("block", f, c, -0.08, h, q - p + 0.4, 0.14, 0.46);
        }
        for (let j = 0; j <= n; j++) {
          const at = p + ((q - p) * j) / n;
          stamp("block", f, at, -0.2, (foot + 23) / 2, 0.2, 23 - foot, 0.5);
        }
        panels(f, p, q, 23.7, 25.7, 0.05, n, 0);
        wall(f, p, q, 23, 23.7, "shaft", 0.02, 0);
        wall(f, p, q, 25.7, 26.2, "shaft", 0.05, 0);
        if (!great) {
          stamp("block", f, c, 0.14, STRING - 0.05, w, 0.34, 0.46);
          for (const k of [-0.42, 0, 0.42]) {
            stamp("block", f, c + k * w, 0.17, STRING - 0.34, 0.3, 0.26, 0.4);
            stamp("block", f, c + k * w, 0.1, STRING - 0.52, 0.2, 0.16, 0.26);
          }
        }
        if (i) stamp("block", f, u, -0.05, 26.5, 1.3, 0.9, 0.6);
      }
      solid(laid, f.len + 0.28);
      for (const at of [0.7, f.len - 0.7]) stamp("block", f, at, 0.14, STRING - 0.05, 1.6, 0.34, 0.46);
      if (avenue) for (const at of [1.15, f.len - 1.15]) plaque(f, at, 2.7, 1.3, 0);
    });
    band(base, [[0, 26.2], [0.08, 26.2], [0.08, 26.4], [-0.5, 26.45], [-0.5, 25]]);
    cap(base, 25.05);

    // Storeys 5-13.
    const bays = (len) => (len > 47 ? [1, 2, 2, 2, 2, 2, 1] : len > 20.5 ? [1, 3, 1] : len > 10 ? [2, 2] : [1]);
    const mids = run(25, 3.66, 9);
    tier(lower, mids, 60.2, bays, { arched: [6, 8], cornice: 2 });
    course(lower, mids[7], 0.16, 0.3);
    // Storeys 14-25: tower with a wing to each avenue.
    const high = run(58.6, 3.675, 12);
    tier(upper, high, 104.6, (len) => (len > 25 ? [1, 2, 2, 2, 1] : len > 10 ? [2, 2, 2] : [1]), { arched: [8, 11], cornice: 2, gargoyles: false });
    course(upper, high[9], 0.12, 0.25);
    // Storeys 26-33 and the traceried gallery below the roof.
    const five = () => [1, 2, 2, 2, 1];
    tier(box(15.75, 16.25), [102.7, 106.38, 110.05, 113.73, 117.4], 117.5, five, { arched: [3], gargoyles: false, cornice: 0.5 });
    tier(box(15.55, 16.05), [117.4, 121.3], 121.6, five, { arched: [0], gargoyles: false, cornice: 0.5 });
    tier(box(15.35, 15.85), [121.5, 125.2, 128.9, 134.7], 136.8, five, { arched: [2], cornice: 1.2 });
    for (const [y, e, n] of [[102.8, 15.75, 16.25], [117.45, 15.75, 16.25], [121.55, 15.55, 16.05]]) course(box(e, n), y, 0.2, 0.35);
    const crown = box(14.2, 14.7);
    faces(crown).forEach((f) => {
      const count = 9, from = 2.4, w = (f.len - 2 * from) / count;
      for (let i = 0; i < count; i++) {
        const u = from + i * w;
        headed(f, u, u + w, 136.2, 141, { c: u + w / 2, w: 1.45, sill: 137, head: 140.2, mat: "shaft", deep: 0.4, v0: 0 }, 0.72);
        panels(f, u, u + w, 141, 142.6, 0.02, 1, 0);
        stamp("block", f, u + w / 2, 0, 142.95, 0.5, 0.7, 0.3);
        if (i % 3 === 0) pinnacle(f.at(u, 0.15), 146.2);
      }
      pinnacle(f.at(from + count * w, 0.15), 146.2);
      // Octagonal corner turrets with gilded caps.
      const at = f.at(0.9, -0.9), turn = Math.atan2(E[1], E[0]) + Math.PI / 8;
      lathe(at, turn, 8, [[2.3, 136], [2.3, 140.9], [2.5, 141.1], [2.5, 141.4], [2.15, 141.5], [2.15, 143.4], [2.35, 143.6], [2.35, 143.9], [0, 144]], "shaft", 4);
      lathe(at, turn, 8, [[1.75, 143.9], [1.55, 144.2], [0.3, 147.2], [0.3, 147.5], [0.5, 147.9], [0.15, 148.3], [0, 149.3]], "gold", 1.6);
      for (let k = 0; k < 8; k++) {
        const t = turn + ((k + 0.5) * Math.PI) / 4, r = 2.3 * Math.cos(Math.PI / 8),
          g = { at: (u, o) => [at[0] + Math.cos(t) * (r + o) - Math.sin(t) * u, at[1] + Math.sin(t) * (r + o) + Math.cos(t) * u], normal: () => [Math.cos(t), Math.sin(t)] };
        stamp("block", g, 0, 0, 138.4, 0.75, 2.8, 0.08, "metal");
        archivolt(g, 0, 139.7, 0.37, 0.6, -0.1, 0.12, "plain", 6, 1.3);
      }
    });
    cap(crown, 142.4);
    function pinnacle(at, top) {
      const turn = Math.atan2(E[1], E[0]) + Math.PI / 4;
      lathe(at, turn, 4, [[0.6, 136.2], [0.6, 143.2], [0.75, 143.3], [0.45, 143.6], [0.1, top - 0.4], [0.25, top - 0.2], [0, top]], "plain");
    }

    // Octagonal gilded roof, 88 ft, then the 57 ft lantern.
    const turn = Math.atan2(E[1], E[0]) + Math.PI / 8;
    lathe(mid, turn, 8, [[13.2, 142.3], [13.2, 143.2]], "metal");
    lathe(mid, turn, 8, [[13.75, 143.2], [13.3, 143.9], [11.9, 147], [4.15, 168.9]], "gold", 1.6);
    lathe(mid, turn, 8, [[4.15, 168.8], [4.6, 169], [4.6, 169.6], [4.2, 169.9], [4.2, 170.1], [2.6, 170.1]], "gold", 1.6);
    for (let i = 0; i < 8; i++) {
      // Raised ribs along each hip.
      const t = turn + (i * Math.PI) / 4, p = (r, y, s) => [mid[0] + Math.cos(t) * r - Math.sin(t) * s, y, mid[1] + Math.sin(t) * r + Math.cos(t) * s];
      for (const s of [-1, 1]) {
        const v = [p(12, 146.9, 0.02 * s), p(4.25, 168.9, 0.02 * s), p(4.02, 168.9, 0.16 * s), p(11.7, 146.9, 0.2 * s)];
        put("gold", s < 0 ? v.reverse() : v, FLAT);
      }
    }
    const open = (r, y0, y1, w, tall) => {
      for (let i = 0; i < 8; i++) {
        const t = turn + ((i + 0.5) * Math.PI) / 4, c = r * Math.cos(Math.PI / 8), tip = turn + (i * Math.PI) / 4,
          g = { at: (u, o) => [mid[0] + Math.cos(t) * (c + o) - Math.sin(t) * u, mid[1] + Math.sin(t) * (c + o) + Math.cos(t) * u], normal: () => [Math.cos(t), Math.sin(t)] },
          h = { at: (u, o) => [mid[0] + Math.cos(tip) * (r + o), mid[1] + Math.sin(tip) * (r + o)], normal: () => [Math.cos(tip), Math.sin(tip)] };
        stamp("block", g, 0, 0, y0 + tall / 2 + 0.5, w, tall, 0.1, "metal");
        archivolt(g, 0, y0 + tall, w / 2, w / 2 + 0.2, -0.1, 0.15, "gold", 6, 1.7);
        stamp("block", h, 0, 0.1, (y0 + y1) / 2 + 0.3, 0.34, y1 - y0 + 0.6, 0.5, "gold");
        stamp("ball", h, 0, 0.1, y1 + 0.8, 0.3, 0.9, 0.3, "gold");
      }
    };
    lathe(mid, turn, 8, [[2.75, 170], [2.75, 174.8], [3.05, 175], [3.05, 175.3], [2.15, 175.4], [2.15, 179.2], [2.4, 179.4], [2.4, 179.7], [1.45, 179.8], [0.22, 186], [0.22, 186.3], [0.42, 186.6], [0.12, 187], [0, 187.5]], "gold", 1.6);
    open(2.75, 170.1, 174.9, 1.05, 3);
    open(2.15, 175.3, 179.3, 0.8, 2.4);
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 6; k++) {
        const t = turn + (i * Math.PI) / 4, r = 1.45 - k * 0.2, f = { at: () => [mid[0] + Math.cos(t) * r, mid[1] + Math.sin(t) * r], normal: () => [Math.cos(t), Math.sin(t)] };
        stamp("block", f, 0, 0, 179.9 + k, 0.16, 0.34, 0.34, "gold");
      }
  }
  function lantern(f, u, y) {
    stamp("block", f, u, 0.35, y, 0.34, 0.62, 0.34, "lamp");
    stamp("block", f, u, 0.35, y + 0.4, 0.48, 0.16, 0.48, "metal");
    stamp("block", f, u, 0.35, y - 0.38, 0.4, 0.12, 0.4, "metal");
    stamp("block", f, u, 0.35, y + 0.58, 0.14, 0.24, 0.14, "metal");
    stamp("block", f, u, 0.15, y + 0.3, 0.06, 0.08, 0.4, "metal");
    for (const k of [-1, 1]) stamp("block", f, u + k * 0.17, 0.52, y, 0.04, 0.62, 0.04, "metal");
  }
}
