import * as T from "./three.module.min.js";
// The Flatiron Building (1902), lot 507159, modelled in metres.
// Walls sit 1.2 m inside the surveyed roof outline, which is the cornice edge.
// Bays, windows and oriels follow the original typical floor plan; storey
// treatment follows public-domain and Creative Commons photographs.
export const LOT = 507159;
const FLOOR = 3.86,
  Y = { ground: 7.1, piano: 15.7, frieze: 20.4 };
Y.shaft = Y.frieze + 12 * FLOOR; // storeys 5-16
Y.small = Y.shaft + 3.9; // 17
Y.arcade = Y.small + 9.1; // 18-19
Y.attic = Y.arcade + 3.1; // 20
Y.roof = 86.9;
Y.top = 91.5; // surveyed roof height, 300.29 ft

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

export function flatiron(renderer) {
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
  const [panes, glow] = windows();
  const leaf = paint(512, 512, foliage);
  const mats = {
    shaft: relief(paint(512, 512, terracotta), 0xe0d3ba, 2),
    base: relief(paint(512, 512, limestone), 0xcdb898, 3),
    leaf: relief(leaf, 0xdccdb2, 3),
    plain: new T.MeshStandardMaterial({
      color: 0xd9cbb1,
      roughness: 0.85,
      envMapIntensity: 0.6,
    }),
    glass: new T.MeshStandardMaterial({
      map: texture(panes),
      emissive: 0xffffff,
      emissiveMap: texture(glow),
      emissiveIntensity: 0.7,
      roughness: 0.18,
      metalness: 0.15,
      envMapIntensity: 0.9,
    }),
    metal: new T.MeshStandardMaterial({
      color: 0x23272a,
      roughness: 0.5,
      metalness: 0.6,
    }),
    roof: new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 }),
  };
  // The enriched bands are floodlit at dusk.
  mats.leaf.emissive.set(0x3a2510);
  mats.plain.emissive.set(0x24170a);
  // Texture tiles in metres, [across, up].
  const TILE = {
    shaft: [4, FLOOR],
    base: [4.8, 3.6],
    leaf: [2.2, 2.2],
    plain: [1, 1],
    metal: [1, 1],
    roof: [1, 1],
  };
  const buffers = {};
  function put(mat, corners, uvs) {
    const b = (buffers[mat] ??= { pos: [], uv: [] });
    for (const i of [0, 1, 2, 0, 2, 3]) {
      b.pos.push(...corners[i]);
      b.uv.push(...uvs[i]);
    }
  }

  // Outline: three straight walls joined by rounded corners, walked clockwise
  // on the map with the street on the left hand.
  const raw = [
    [[11.28, 9.38], [35.01, -32.94]], // 5 Ave, north
    [[41.93, -29.84], [36.21, 23.92]], // Broadway, south
    [[31.38, 24.98], [12.14, 14.17]], // 22 St, west
  ].map(([a, b]) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      n = [d[1], -d[0]];
    return { d, n, o: [a[0] - n[0] * 1.2, a[1] - n[1] * 1.2] };
  });
  const meet = (a, b) => {
    const k = a.d[0] * b.d[1] - a.d[1] * b.d[0],
      t = ((b.o[0] - a.o[0]) * b.d[1] - (b.o[1] - a.o[1]) * b.d[0]) / k;
    return [a.o[0] + a.d[0] * t, a.o[1] + a.d[1] * t];
  };
  const radii = [1.95, 1.7, 1.7]; // prow, 22 St & Broadway, 22 St & 5 Ave
  const corners = raw.map((w, i) => {
    const next = raw[(i + 1) % 3],
      v = meet(w, next),
      turn = Math.acos(w.d[0] * next.d[0] + w.d[1] * next.d[1]),
      r = radii[i],
      t = r * Math.tan(turn / 2),
      start = [v[0] - w.d[0] * t, v[1] - w.d[1] * t],
      end = [v[0] + next.d[0] * t, v[1] + next.d[1] * t],
      c = [start[0] - w.n[0] * r, start[1] - w.n[1] * r],
      a0 = Math.atan2(w.n[1], w.n[0]);
    return { start, end, r, turn, v, face: arc(c, r, a0, turn) };
  });
  function straight(a, b) {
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
  function arc(c, r, a0, turn) {
    const normal = (u) => [Math.cos(a0 + u / r), Math.sin(a0 + u / r)];
    return {
      len: r * turn,
      normal,
      at: (u, off) => {
        const n = normal(u);
        return [c[0] + n[0] * (r + off), c[1] + n[1] * (r + off)];
      },
      cuts: (u0, u1) => {
        const k = Math.max(1, Math.ceil((u1 - u0) / 0.28));
        return Array.from({ length: k + 1 }, (_, i) => u0 + ((u1 - u0) * i) / k);
      },
    };
  }
  const sides = raw.map((_, i) =>
      straight(corners[(i + 2) % 3].end, corners[i].start),
    ),
    perimeter = [0, 1, 2].flatMap((i) => [sides[i], corners[i].face]);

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
    const top = (u) =>
      arch
        ? head - w / 2 + Math.sqrt(Math.max(0, (w * w) / 4 - (u - c) ** 2))
        : head;
    const cell = Math.floor(rand() * VARIANTS),
      gu = (u) => (cell + 0.02 + (0.96 * (b - u)) / w) / VARIANTS,
      gv = (y) => (3 - row + (y - sill) / (head - sill)) / 4;
    const s = mat === "base" ? "base" : "plain";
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
      put(
        "glass",
        [
          P(f, p, off - deep, sill),
          P(f, p, off - deep, hp),
          P(f, q, off - deep, hq),
          P(f, q, off - deep, sill),
        ],
        [
          [gu(p), gv(sill)],
          [gu(p), gv(hp)],
          [gu(q), gv(hq)],
          [gu(q), gv(sill)],
        ],
      );
    }
    const flat = [[0, 0], [0, 0.4], [0.1, 0.4], [0.1, 0]],
      ha = top(a),
      hb = top(b);
    put(s, [P(f, a, off, sill), P(f, a, off, ha), P(f, a, off - deep, ha), P(f, a, off - deep, sill)], flat);
    put(s, [P(f, b, off - deep, sill), P(f, b, off - deep, hb), P(f, b, off, hb), P(f, b, off, sill)], flat);
  }
  // Mouldings: a profile of [projection, height] swept around the building.
  const stations = perimeter.flatMap((f) =>
    f.cuts(0, f.len).map((u) => ({ f, u })),
  );
  function sweep(profile, mat = "plain") {
    for (let i = 0; i < stations.length; i++) {
      const a = stations[i],
        b = stations[(i + 1) % stations.length];
      for (let j = 1; j < profile.length; j++) {
        const [o0, y0] = profile[j - 1],
          [o1, y1] = profile[j];
        put(
          mat,
          [P(a.f, a.u, o0, y0), P(a.f, a.u, o1, y1), P(b.f, b.u, o1, y1), P(b.f, b.u, o0, y0)],
          [[0, 0], [0, 1], [1, 1], [1, 0]],
        );
      }
    }
  }
  // Repeated ornament.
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
  function along(spacing, fn) {
    for (const f of perimeter) {
      const n = Math.max(1, Math.round(f.len / spacing));
      for (let i = 0; i < n; i++) fn(f, ((i + 0.5) * f.len) / n);
    }
  }

  const PAIR = [0.295, 0.705];
  function pair(f, u, w, y0, y1, o) {
    const mid = u + w / 2;
    for (const [i, t] of PAIR.entries())
      opening(f, i ? mid : u, i ? u + w : mid, y0, y1, { ...o, c: u + w * t });
  }
  // Curved corners carry their own windows at every storey.
  function curved(y0, y1, o) {
    const [prow, ...others] = corners.map((c) => c.face);
    const third = prow.len / 3;
    for (let i = 0; i < 3; i++)
      opening(prow, i * third, (i + 1) * third, y0, y1, {
        ...o,
        c: (i + 0.5) * third,
        w: Math.min(o.w, 1.02),
        arch: false,
      });
    for (const f of others)
      opening(f, 0, f.len, y0, y1, {
        ...o,
        c: f.len / 2,
        w: Math.min(o.w, 1.25),
        arch: false,
      });
  }
  const bays = (fn) =>
    sides.forEach((f, s) => {
      const n = s === 2 ? 4 : 9,
        w = f.len / n;
      for (let i = 0; i < n; i++) fn(f, i * w, w, i, s);
    });

  // Storey 1: shop fronts between rusticated piers, portals on both avenues.
  bays((f, u, w, i, s) => {
    const door = s < 2 && i === 4;
    opening(f, u, u + w, 0, Y.ground, {
      c: u + w / 2,
      w: door ? 2.7 : w - 1.35,
      sill: door ? 0.15 : 0.55,
      head: door ? 5.9 : 6,
      arch: door,
      mat: "base",
      row: 3,
      deep: door ? 0.9 : 0.45,
    });
    if (!door) return;
    for (const k of [-1, 1])
      for (const e of [0, 0.62]) {
        const at = u + w / 2 + k * (1.85 + e);
        stamp("shaft", f, at, 0.45 - e * 0.35, 3.05, 0.56, 5.7, 0.56);
        for (let y = 0.7; y < 5.8; y += 0.62)
          stamp("shaft", f, at, 0.45 - e * 0.35, y, 0.68, 0.3, 0.68);
      }
    stamp("block", f, u + w / 2, 0.45, 6.2, 6, 0.6, 1.1);
    stamp("block", f, u + w / 2, 0.45, 6.75, 6.4, 0.4, 1.4);
    // Reclining figures around a cartouche above each entrance.
    stamp("ball", f, u + w / 2, 0.35, 8.3, 1.5, 2.2, 0.7);
    for (const k of [-1, 1]) {
      stamp("ball", f, u + w / 2 + k * 1.3, 0.45, 7.7, 1.6, 0.8, 0.6);
      stamp("ball", f, u + w / 2 + k * 0.85, 0.5, 8.5, 0.5, 0.9, 0.5);
      stamp("ball", f, u + w / 2 + k * 0.8, 0.55, 9.05, 0.34, 0.4, 0.34);
    }
  });
  curved(0, Y.ground, { w: 1.02, sill: 0.8, head: 5.7, mat: "base", row: 3 });
  // Storeys 2-3: one tripartite window per bay in banded limestone.
  for (let k = 0; k < 2; k++) {
    const y0 = Y.ground + k * 4.3;
    bays((f, u, w) =>
      opening(f, u, u + w, y0, y0 + 4.3, {
        c: u + w / 2,
        w: w - 1.95,
        sill: y0 + 0.75,
        head: y0 + 3.75,
        mat: "base",
        row: 1,
        deep: 0.55,
        v0: Y.ground,
      }),
    );
    curved(y0, y0 + 4.3, { w: 1, sill: y0 + 0.75, head: y0 + 3.75, mat: "base", v0: Y.ground });
  }
  // Storey 4: foliate band with wreathed medallions.
  bays((f, u, w) => {
    pair(f, u, w, Y.piano, Y.frieze, {
      w: 1.2,
      sill: Y.piano + 0.85,
      head: Y.piano + 3.35,
      mat: "leaf",
    });
    const y = Y.piano + 2.1;
    stamp("ring", f, u, 0.08, y, 1.35, 1.75, 0.9);
    stamp("ball", f, u, 0.06, y, 0.95, 1.3, 0.3);
    stamp("ball", f, u + w / 2, 0.1, y + 0.55, 0.5, 0.66, 0.42);
    stamp("ball", f, u + w / 2, 0.05, y - 0.55, 0.42, 1.2, 0.3);
    stamp("ring", f, u + w / 2, 0.04, Y.frieze - 0.72, 0.62, 0.62, 0.4);
  });
  curved(Y.piano, Y.frieze, { w: 1, sill: Y.piano + 0.85, head: Y.piano + 3.35, mat: "leaf" });

  // Storeys 5-16. Three stacks of faceted oriels rise from 7 to 14.
  const ORIEL = [
    [0.05, 0],
    [0.29, 0.72],
    [0.71, 0.72],
    [0.95, 0],
  ];
  const oriel = (i, s) => s < 2 && i % 3 === 1;
  for (let k = 0; k < 12; k++) {
    const y0 = Y.frieze + k * FLOOR,
      y1 = y0 + FLOOR,
      o = {
        w: 1.25,
        sill: y0 + 0.95,
        head: y0 + 3.15,
        mat: "shaft",
        arch: k === 11,
      };
    bays((f, u, w, i, s) => {
      if (!oriel(i, s) || k < 2 || k > 9) return pair(f, u, w, y0, y1, o);
      wall(f, u, u + w * ORIEL[0][0], y0, y1, "shaft", 0, y0);
      wall(f, u + w * ORIEL[3][0], u + w, y0, y1, "shaft", 0, y0);
      for (let j = 1; j < 4; j++) {
        const facet = straight(
          f.at(u + w * ORIEL[j - 1][0], ORIEL[j - 1][1]),
          f.at(u + w * ORIEL[j][0], ORIEL[j][1]),
        );
        opening(facet, 0, facet.len, y0, y1, {
          ...o,
          c: facet.len / 2,
          w: j === 2 ? 1.25 : 0.78,
          deep: 0.25,
        });
      }
    });
    curved(y0, y1, o);
  }
  // Oriel corbels and crests.
  bays((f, u, w, i, s) => {
    if (!oriel(i, s)) return;
    const ring = (scale) =>
      ORIEL.map(([t, off]) => [u + w * t, off * scale]);
    const loft = (levels, mat) => {
      for (let l = 1; l < levels.length; l++) {
        const [s0, y0] = levels[l - 1],
          [s1, y1] = levels[l],
          A = ring(s0),
          C = ring(s1);
        for (let j = 1; j < 4; j++)
          put(
            mat,
            [
              P(f, A[j - 1][0], A[j - 1][1] + 0.01, y0),
              P(f, C[j - 1][0], C[j - 1][1] + 0.01, y1),
              P(f, C[j][0], C[j][1] + 0.01, y1),
              P(f, A[j][0], A[j][1] + 0.01, y0),
            ],
            [[0, 0], [0, 0.4], [0.5, 0.4], [0.5, 0]],
          );
      }
    };
    const lo = Y.frieze + 2 * FLOOR,
      hi = Y.frieze + 10 * FLOOR;
    loft([[0, lo - 0.95], [0.55, lo - 0.6], [1.12, lo - 0.2], [1.12, lo + 0.08], [1, lo + 0.12]], "leaf");
    loft([[1, hi - 0.05], [1.3, hi + 0.12], [1.3, hi + 0.42], [0, hi + 0.7]], "plain");
    for (const t of [0.34, 0.5, 0.66])
      stamp("ring", f, u + w * t, 0.8, hi + 0.62, 0.62, 0.62, 0.7);
  });

  // Storey 17: low windows between lion heads.
  bays((f, u, w) => {
    pair(f, u, w, Y.shaft, Y.small, {
      w: 1.05,
      sill: Y.shaft + 1.05,
      head: Y.shaft + 2.65,
      mat: "leaf",
    });
    for (const t of [0, 0.5])
      stamp("ball", f, u + w * t, 0.28, Y.small - 0.55, 0.55, 0.62, 0.7);
  });
  curved(Y.shaft, Y.small, { w: 0.95, sill: Y.shaft + 1.05, head: Y.shaft + 2.65, mat: "leaf" });
  // Storeys 18-19: the double-height arcade.
  bays((f, u, w) => {
    const c = u + w / 2,
      span = Math.min(3.15, w - 1.7);
    opening(f, u, u + w, Y.small, Y.arcade, {
      c,
      w: span,
      sill: Y.small + 0.9,
      head: Y.small + 8,
      arch: true,
      mat: "leaf",
      row: 2,
      deep: 0.85,
    });
    // Voussoirs follow the arch; cartouches hang on each pier.
    for (let a = 0; a <= 14; a++) {
      const t = (a * Math.PI) / 14;
      stamp(
        "ball",
        f,
        c + Math.cos(t) * (span / 2 + 0.2),
        0.06,
        Y.small + 8 - span / 2 + Math.sin(t) * (span / 2 + 0.2),
        0.36,
        0.36,
        0.34,
      );
    }
    stamp("block", f, c, 0.14, Y.small + 8.25, 0.5, 0.8, 0.45);
    stamp("ring", f, u, 0.1, Y.small + 5.7, 1, 1.3, 0.9);
    stamp("ball", f, u, 0.08, Y.small + 5.7, 0.62, 0.9, 0.36);
    stamp("ball", f, u, 0.05, Y.small + 3.4, 0.6, 2.4, 0.34);
  });
  curved(Y.small, Y.arcade, { w: 1.02, sill: Y.small + 0.9, head: Y.small + 8, mat: "leaf", row: 2, deep: 0.7 });
  // The prow's two tiers of paired columns.
  const prow = corners[0].face;
  for (const t of [0.02, 0.333, 0.667, 0.98])
    for (const y of [Y.small + 2.5, Y.small + 6.4]) {
      stamp("shaft", prow, prow.len * t, 0.22, y, 0.4, 3.2, 0.4);
      for (const e of [-1.65, 1.65, 0])
        stamp("shaft", prow, prow.len * t, 0.22, y + e, 0.58, 0.24, 0.58);
    }
  // Storey 20: attic windows set in the frieze.
  bays((f, u, w) =>
    pair(f, u, w, Y.arcade, Y.attic, {
      w: 1.1,
      sill: Y.arcade + 0.95,
      head: Y.arcade + 1.95,
      mat: "leaf",
    }),
  );
  curved(Y.arcade, Y.attic, { w: 0.9, sill: Y.arcade + 0.95, head: Y.arcade + 1.95, mat: "leaf" });

  // String courses and cornices.
  const band = (y, out, h) =>
    sweep([[0, y - h], [out * 0.55, y - h * 0.55], [out, y - h * 0.4], [out, y], [0, y + 0.06]]);
  sweep([[0, 0], [0.16, 0], [0.16, 0.5], [0, 0.6]], "base");
  band(Y.ground, 0.4, 0.55);
  band(Y.ground + 4.3, 0.14, 0.3);
  band(Y.piano, 0.55, 0.6);
  band(Y.frieze, 0.38, 0.5);
  for (const k of [2, 4, 6, 8, 10]) band(Y.frieze + k * FLOOR, 0.1, 0.24);
  band(Y.shaft, 0.45, 0.5);
  band(Y.small, 0.75, 0.6);
  band(Y.arcade, 0.35, 0.45);
  along(0.42, (f, u) => stamp("block", f, u, 0.36, Y.small - 0.5, 0.2, 0.26, 0.5));
  // Main cornice: dentils, modillions, then the 1.2 m overhang of the survey.
  sweep([
    [0, Y.attic - 0.5],
    [0.25, Y.attic - 0.3],
    [0.25, Y.attic + 0.9],
    [1.05, Y.attic + 1],
    [1.05, Y.attic + 1.4],
    [1.2, Y.attic + 1.75],
    [1.2, Y.attic + 1.95],
    [0.2, Y.attic + 2.15],
    [0.2, Y.roof],
    [-0.35, Y.roof],
    [-0.35, Y.roof - 1.1],
  ]);
  along(0.36, (f, u) => stamp("block", f, u, 0.3, Y.attic + 0.2, 0.2, 0.3, 0.3));
  along(0.95, (f, u) => stamp("block", f, u, 0.6, Y.attic + 0.75, 0.36, 0.42, 0.85));
  along(1.3, (f, u) => stamp("ball", f, u, 1.14, Y.attic + 1.9, 0.3, 0.42, 0.3));
  // The pair of cherubs restored to the prow parapet.
  for (const k of [-1, 1]) {
    const u = prow.len / 2 + k * 0.75;
    stamp("ball", prow, u, -0.05, Y.roof + 0.45, 0.6, 0.95, 0.6);
    stamp("ball", prow, u, 0, Y.roof + 1.1, 0.38, 0.44, 0.38);
    stamp("ball", prow, u + k * 0.35, 0.05, Y.roof + 0.2, 0.9, 0.36, 0.45);
  }

  // Roof deck and the set-back 1905 penthouse.
  function slab(points, y, mat) {
    const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z))),
      g = new T.ShapeGeometry(shape).rotateX(-Math.PI / 2),
      m = new T.Mesh(g, mats[mat]);
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  slab(stations.map(({ f, u }) => f.at(u, -0.3)), Y.roof - 1.1, "roof");
  const inner = raw.map((w) => ({
      ...w,
      o: [w.o[0] - w.n[0] * 3.2, w.o[1] - w.n[1] * 3.2],
    })),
    [north, east, west] = [0, 1, 2].map((i) => meet(inner[i], inner[(i + 1) % 3])),
    // Blunt the needle point where the plan becomes too thin to occupy.
    cut = (a, b, d) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
    },
    house = [cut(north, west, 6), cut(north, east, 6), east, west];
  house.forEach((p, i) => {
    const f = straight(p, house[(i + 1) % house.length]),
      n = Math.max(1, Math.round(f.len / 3.4));
    for (let k = 0; k < n; k++)
      if (f.len < 3) wall(f, 0, f.len, Y.roof - 1.1, Y.top, "plain");
      else
        opening(f, (k * f.len) / n, ((k + 1) * f.len) / n, Y.roof - 1.1, Y.top, {
          c: ((k + 0.5) * f.len) / n,
          w: 1.3,
          sill: Y.roof + 0.3,
          head: Y.roof + 2.3,
          mat: "plain",
          deep: 0.2,
        });
  });
  slab(house, Y.top, "roof");

  // The one-storey glass shop in front of the prow, from the survey outline.
  const shop = [
    [36.7, -34.1], [36.97, -34.13], [40.16, -40.35], [40.57, -40.57],
    [41.04, -40.55], [41.42, -40.28], [41.6, -39.85], [40.76, -33.22],
  ];
  for (let i = 2; i < shop.length; i++) {
    const f = straight(shop[i - 1], shop[i]),
      n = Math.max(1, Math.round(f.len / 1.7));
    wall(f, 0, f.len, 0, 0.35, "metal");
    wall(f, 0, f.len, 3.75, 4.35, "metal", 0.12);
    for (let k = 0; k < n; k++) {
      const a = (k * f.len) / n,
        b = ((k + 1) * f.len) / n;
      if (f.len < 0.38) wall(f, a, b, 0.35, 3.75, "metal");
      else
        opening(f, a, b, 0.35, 3.75, {
          c: (a + b) / 2,
          w: b - a - 0.14,
          sill: 0.4,
          head: 3.7,
          mat: "metal",
          row: 3,
          deep: 0.08,
        });
    }
    for (let u = 0.15; u < f.len; u += 0.42)
      stamp("ball", f, u, 0.1, 4.45, 0.2, 0.4, 0.12, "metal");
  }
  slab(shop, 4.2, "metal");

  for (const [name, { pos, uv }] of Object.entries(buffers)) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new T.Mesh(g, mats[name]);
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
