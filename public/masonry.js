import { weathered } from "./weather.js?v=age1";
import * as T from "./three.module.min.js";
import { shopClock, shopGlass } from "./shopfront.js?v=shop1";
// Shared kit for modelling real masonry buildings in metres: painted relief
// textures, a window atlas, walls with truly recessed openings, and ornament.
const rand = (
  (s) => () =>
    (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
)(1902);

function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}
const shade = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

// Terracotta, one storey tall by 4 m: alternate plain and enriched courses.
function terracotta(g, w, h) {
  g.fillStyle = shade(226);
  g.fillRect(0, 0, w, h);
  const rows = 11,
    r = h / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * r;
    g.fillStyle = shade(214 + rand() * 24);
    g.fillRect(0, y, w, r);
    if (i % 2) {
      // Running egg-and-dart and diaper work.
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = shade(168);
        g.fillRect(x + 1, y + r * 0.24, 14, r * 0.54);
        g.fillStyle = shade(236);
        g.beginPath();
        g.ellipse(x + 8, y + r * 0.5, 4.6, r * 0.2, 0, 0, 7);
        g.fill();
      }
    } else {
      g.fillStyle = shade(180, 0.7);
      for (let x = (i % 4) * 32; x < w; x += 128) g.fillRect(x, y, 1.5, r);
    }
    g.fillStyle = shade(112);
    g.fillRect(0, y, w, 2.5);
    g.fillStyle = shade(250);
    g.fillRect(0, y + 2.5, w, 1.5);
  }
}
// Rusticated limestone: 60 cm courses with deep joints.
function limestone(g, w, h) {
  const rows = 6,
    r = h / rows;
  for (let i = 0; i < rows; i++) {
    for (let x = i % 2 ? -64 : 0; x < w; x += 128) {
      g.fillStyle = shade(206 + rand() * 30);
      g.fillRect(x, i * r, 128, r);
      g.fillStyle = shade(120, 0.6);
      g.fillRect(x, i * r, 1.5, r);
    }
    g.fillStyle = shade(70);
    g.fillRect(0, i * r, w, 6);
    g.fillStyle = shade(248);
    g.fillRect(0, i * r + 6, w, 3);
  }
}
// Foliate relief: paired scrolls around rosettes.
function foliage(g, w, h) {
  g.fillStyle = shade(196);
  g.fillRect(0, 0, w, h);
  const n = 4,
    s = w / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < h / s; j++) {
      const x = (i + 0.5) * s,
        y = (j + 0.5) * s;
      for (const [o, tone] of [
        [2, 112],
        [0, 244],
      ]) {
        g.strokeStyle = shade(tone);
        g.lineWidth = s * 0.075;
        for (const k of [-1, 1]) {
          g.beginPath();
          for (let t = 0; t < 11; t += 0.3)
            g.lineTo(
              x + k * (s * 0.24 + Math.cos(t) * t * s * 0.019) + o,
              y + Math.sin(t) * t * s * 0.032 + o,
            );
          g.stroke();
        }
        g.beginPath();
        g.arc(x + o, y + o, s * 0.1, 0, 7);
        g.stroke();
      }
    }
  g.fillStyle = shade(120);
  g.fillRect(0, 0, w, 3);
}
// Window atlas. Rows: double-hung sash, tripartite office, arcade, shop front.
const CELL = 256,
  VARIANTS = 8;
function windows() {
  const w = CELL * VARIANTS,
    h = CELL * 4,
    color = paint(w, h, () => {}),
    glow = paint(w, h, (g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
    }),
    c = color.getContext("2d"),
    e = glow.getContext("2d");
  for (let row = 0; row < 4; row++)
    for (let v = 0; v < VARIANTS; v++) {
      const x = v * CELL,
        y = row * CELL,
        lit = row === 3 ? v % 4 !== 3 : v < 3,
        frame = ["#4a3226", "#4a3226", "#6b3325", "#1c1e20"][row];
      const sky = c.createLinearGradient(x, y, x + 90, y + CELL);
      sky.addColorStop(0, "#6f8193");
      sky.addColorStop(0.5, "#3c4853");
      sky.addColorStop(1, "#232a31");
      c.fillStyle = sky;
      c.fillRect(x, y, CELL, CELL);
      if (lit) {
        const warm = c.createLinearGradient(x, y, x, y + CELL);
        warm.addColorStop(0, "#f3d19a");
        warm.addColorStop(1, "#8a6a42");
        c.fillStyle = e.fillStyle = warm;
        c.fillRect(x, y, CELL, CELL);
        e.globalAlpha = 0.5 + rand() * 0.4;
        e.fillRect(x, y, CELL, CELL);
        e.globalAlpha = 1;
      }
      const bar = (a, b, p, q, tone = frame) => {
        c.fillStyle = tone;
        c.fillRect(x + a, y + b, p, q);
        e.fillStyle = "#000";
        e.fillRect(x + a, y + b, p, q);
      };
      if (row < 3 && rand() < 0.6) bar(0, 0, CELL, 40 + rand() * 90, "#b9ae98"); // shade
      if (row === 3 && lit)
        for (let k = 0; k < 6; k++)
          bar(24 + k * 38, 150 + rand() * 40, 16 + rand() * 14, 90, shade(40 + rand() * 90));
      const b = row === 0 ? 20 : 10;
      bar(0, 0, CELL, b);
      bar(0, CELL - b, CELL, b);
      bar(0, 0, b, CELL);
      bar(CELL - b, 0, b, CELL);
      if (row === 0) bar(0, 122, CELL, 14);
      if (row === 1) {
        bar(76, 0, 14, CELL);
        bar(166, 0, 14, CELL);
        bar(0, 118, CELL, 9);
      }
      if (row === 2) {
        bar(80, 0, 12, CELL);
        bar(164, 0, 12, CELL);
        bar(0, 118, CELL, 34);
        bar(18, 126, 220, 18, "#8a4732");
      }
      if (row === 3) {
        bar(0, 70, CELL, 10);
        bar(124, 70, 8, CELL);
        bar(0, 236, CELL, 20);
      }
    }
  return [color, glow];
}

// Fine running-bond brick, 1.6 m to a tile.
function brickwork(g, w, h) {
  g.fillStyle = shade(196);
  g.fillRect(0, 0, w, h);
  const rows = 24,
    r = h / rows,
    b = w / 8;
  for (let i = 0; i < rows; i++)
    for (let x = i % 2 ? -b / 2 : 0; x < w; x += b) {
      g.fillStyle = shade(214 + rand() * 34);
      g.fillRect(x + 1.2, i * r + 1.2, b - 2.4, r - 2.4);
    }
}
let atlas;
const TONE = {
  shaft: 0xe0d3ba, base: 0xcdb898, leaf: 0xdccdb2, plain: 0xd9cbb1,
  glass: 0xffffff,
};
export function straight(a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
    d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len],
    n = [d[1], -d[0]];
  return {
    len,
    normal: () => n,
    at: (u, off) => [
      a[0] + d[0] * u + n[0] * off,
      a[1] + d[1] * u + n[1] * off,
    ],
    cuts: (u0, u1) => [u0, u1],
  };
}

export function masonry(renderer, { floor = 3.86, brick = false, ...tones } = {}) {
  const tone = { ...TONE, ...tones };
  const group = new T.Group(),
    aniso = renderer.capabilities.getMaxAnisotropy();
  const texture = (canvas, srgb = true) => {
    const t = new T.CanvasTexture(canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const relief = (canvas, color, bump) =>
    new T.MeshStandardMaterial({
      color,
      map: texture(canvas),
      bumpMap: texture(canvas, false),
      bumpScale: bump,
      roughness: 0.88,
      envMapIntensity: 0.6,
    });
  const [panes, glow] = (atlas ??= windows());
  const leaf = paint(512, 512, foliage);
  const mats = {
    shaft: relief(paint(512, 512, brick ? brickwork : terracotta), tone.shaft, brick ? 1 : 2),
    base: relief(paint(512, 512, limestone), tone.base, 3),
    leaf: relief(leaf, tone.leaf, 3),
    plain: new T.MeshStandardMaterial({
      color: tone.plain,
      roughness: 0.85,
      envMapIntensity: 0.6,
    }),
    glass: new T.MeshStandardMaterial({
      color: tone.glass,
      map: texture(panes),
      emissive: 0xffffff,
      emissiveMap: texture(glow),
      emissiveIntensity: 0.7,
      roughness: 0.18,
      metalness: 0.15,
      envMapIntensity: 0.9,
    }),
    shop: shopGlass(),
    metal: new T.MeshStandardMaterial({
      color: 0x23272a,
      roughness: 0.5,
      metalness: 0.6,
    }),
    roof: new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 }),
    granite: new T.MeshStandardMaterial({ color: 0x8f8780, roughness: 0.42 }),
  };
  for (const name of ["shaft", "base", "leaf", "plain"]) weathered(mats[name]);
  // Texture tiles in metres, [across, up].
  const TILE = {
    shaft: brick ? [1.6, 1.6] : [4, floor],
    base: [4.8, 3.6],
    leaf: [2.2, 2.2],
    plain: [1, 1],
    metal: [1, 1],
    roof: [1, 1],
  };
  const buffers = {};
  function put(mat, corners, uvs, room, along) {
    const b = (buffers[mat] ??= { pos: [], uv: [], room: [], along: [] });
    for (const i of [0, 1, 2, 0, 2, 3]) {
      b.pos.push(...corners[i]);
      b.uv.push(...uvs[i]);
      if (room) {
        b.room.push(...room);
        b.along.push(...along);
      }
    }
  }

  const P = (f, u, off, y) => {
    const [x, z] = f.at(u, off);
    return [x, y, z];
  };
  function wall(f, u0, u1, y0, y1, mat, off = 0, v0 = 0) {
    if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) return;
    const [tu, tv] = TILE[mat],
      us = f.cuts(u0, u1);
    for (let i = 1; i < us.length; i++) {
      const a = us[i - 1],
        b = us[i];
      put(
        mat,
        [P(f, a, off, y0), P(f, a, off, y1), P(f, b, off, y1), P(f, b, off, y0)],
        [
          [-a / tu, (y0 - v0) / tv],
          [-a / tu, (y1 - v0) / tv],
          [-b / tu, (y1 - v0) / tv],
          [-b / tu, (y0 - v0) / tv],
        ],
      );
    }
  }
  // Wall bay with one recessed opening. An arched head is a true semicircle.
  function opening(f, u0, u1, y0, y1, o) {
    const { c, w, sill, head, arch, mat, row = 0, off = 0, deep = 0.4 } = o,
      v0 = o.v0 ?? y0,
      a = c - w / 2,
      b = c + w / 2,
      [tu, tv] = TILE[mat];
    wall(f, u0, a, y0, y1, mat, off, v0);
    wall(f, b, u1, y0, y1, mat, off, v0);
    wall(f, a, b, y0, sill, mat, off, v0);
    let us = f.cuts(a, b);
    if (arch) us = Array.from({ length: 13 }, (_, i) => c - (Math.cos((i * Math.PI) / 12) * w) / 2);
    // `arch` is true for a semicircle, or the rise of a flatter segment.
    const radius = arch === true ? w / 2 : arch ? (w * w / 4 + arch * arch) / (2 * arch) : 0;
    const top = (u) =>
      arch
        ? head - radius + Math.sqrt(Math.max(0, radius * radius - (u - c) ** 2))
        : head;
    const shop = row === 3,
      room = [w, head - sill, Math.floor(rand() * 997), Math.max(0, sill - (o.ground ?? y0))],
      cell = Math.floor(rand() * VARIANTS),
      gu = (u) => (cell + 0.02 + (0.96 * (b - u)) / w) / VARIANTS,
      gv = (y) => (3 - row + (y - sill) / (head - sill)) / 4;
    const s = mat === "base" || mat === "metal" ? mat : "plain";
    for (let i = 1; i < us.length; i++) {
      const p = us[i - 1],
        q = us[i],
        hp = top(p),
        hq = top(q);
      put(
        mat,
        [P(f, p, off, hp), P(f, p, off, y1), P(f, q, off, y1), P(f, q, off, hq)],
        [
          [-p / tu, (hp - v0) / tv],
          [-p / tu, (y1 - v0) / tv],
          [-q / tu, (y1 - v0) / tv],
          [-q / tu, (hq - v0) / tv],
        ],
      );
      const flat = [[0, 0], [0, 0.1], [0.1, 0.1], [0.1, 0]];
      put(s, [P(f, p, off - deep, hp), P(f, p, off, hp), P(f, q, off, hq), P(f, q, off - deep, hq)], flat);
      put(s, [P(f, p, off, sill), P(f, p, off - deep, sill), P(f, q, off - deep, sill), P(f, q, off, sill)], flat);
      const pane = [
        P(f, p, off - deep, sill),
        P(f, p, off - deep, hp),
        P(f, q, off - deep, hq),
        P(f, q, off - deep, sill),
      ];
      if (shop) {
        const reach = Math.hypot(pane[3][0] - pane[0][0], pane[3][2] - pane[0][2]);
        put("shop", pane, [[p - a, 0], [p - a, hp - sill], [q - a, hq - sill], [q - a, 0]], room,
          [(pane[3][0] - pane[0][0]) / reach, (pane[3][2] - pane[0][2]) / reach]);
      } else
        put("glass", pane, [
          [gu(p), gv(sill)],
          [gu(p), gv(hp)],
          [gu(q), gv(hq)],
          [gu(q), gv(sill)],
        ]);
    }
    const flat = [[0, 0], [0, 0.4], [0.1, 0.4], [0.1, 0]],
      ha = top(a),
      hb = top(b);
    put(s, [P(f, a, off, sill), P(f, a, off, ha), P(f, a, off - deep, ha), P(f, a, off - deep, sill)], flat);
    put(s, [P(f, b, off - deep, sill), P(f, b, off - deep, hb), P(f, b, off, hb), P(f, b, off, sill)], flat);
  }
  const stamps = {};
  const shapes = {
    block: new T.BoxGeometry(1, 1, 1),
    ball: new T.SphereGeometry(0.5, 10, 7),
    ring: new T.TorusGeometry(0.5, 0.12, 7, 18),
    shaft: new T.CylinderGeometry(0.5, 0.5, 1, 14),
  };
  const dummy = new T.Object3D();
  function stamp(kind, f, u, off, y, w, h, d, mat = "plain") {
    const [x, z] = f.at(u, off),
      n = f.normal(u);
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, Math.atan2(n[0], n[1]), 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    (stamps[kind + ":" + mat] ??= []).push(dummy.matrix.clone());
  }
  function slab(points, y, mat) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z))),
      g = new T.ShapeGeometry(shape).rotateX(-Math.PI / 2),
      m = new T.Mesh(g, mats[mat]);
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  // Bakes everything placed so far into a handful of draw calls.
  function finish() {
    for (const [name, { pos, uv, room, along }] of Object.entries(buffers)) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      if (room.length) {
        g.setAttribute("room", new T.Float32BufferAttribute(room, 4));
        g.setAttribute("along", new T.Float32BufferAttribute(along, 2));
      }
      g.computeVertexNormals();
      const m = new T.Mesh(g, mats[name]);
      if (name === "shop") m.onBeforeRender = shopClock;
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    for (const [key, list] of Object.entries(stamps)) {
      const [kind, mat] = key.split(":"),
        m = new T.InstancedMesh(shapes[kind], mats[mat], list.length);
      list.forEach((matrix, i) => m.setMatrixAt(i, matrix));
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    return group;
  }
  return { group, mats, put, P, wall, opening, stamp, slab, finish };
}
