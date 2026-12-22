import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=wu1";
// 186 Fifth Avenue (1884), the former Western Union building, lot 407381.
// Outline and ridge height from the city survey; bays, arches, dormers and
// the fire escape read from street photographs.
export const LOT = 407381;
const CORNER = [14.42, -55.2], SOUTH = [10.21, -47.6], WEST = [-16.51, -62.41], REAR = [-12.3, -70.01];
const SHOP = 5.4, SECOND = 10.9, THIRD = 15.2, FOURTH = 19, FIFTH = 22.7, EAVES = 26.8, RIDGE = 31.1;
const WING = 5.6; // plain bay and chimney at the west end of 23 St

export function fifth186(renderer) {
  const kit = masonry(renderer, {
      floor: 3.8, brick: true, shaft: 0xa8492f, leaf: 0x94452f, plain: 0x7c594a, base: 0x7c594a, glass: 0xb8c4cc,
    }),
    { group, mats, put, P, wall, opening, stamp } = kit;
  mats.metal.color.set(0x15171a);
  mats.roof.color.set(0x5d4038);
  mats.granite.color.set(0xcfcac0);
  const north = straight(REAR, CORNER),
    east = straight(CORNER, SOUTH),
    back = straight(SOUTH, WEST),
    west = straight(WEST, REAR),
    L = north.len,
    W = east.len,
    unit = [[0, 0], [0, 1], [1, 1], [1, 0]];
  // A free-standing panel, visible from either side.
  const panel = (mat, a, b, c, d) => {
    put(mat, [a, b, c, d], unit);
    put(mat, [d, c, b, a], unit);
  };
  const course = (f, y, h, out, mat = "plain", from = 0, to = f.len) =>
    stamp("block", f, (from + to) / 2, out / 2 - 0.1, y, to - from + (from || to < f.len ? 0 : out * 2), h, out + 0.2, mat);

  // Brownstone surround: sill, and voussoirs following the head.
  function trim(f, c, w, sill, head, rise) {
    stamp("block", f, c, 0.03, sill - 0.09, w + 0.4, 0.18, 0.3);
    if (!rise) return stamp("block", f, c, 0, head + 0.14, w + 0.4, 0.28, 0.12);
    const R = (w * w / 4 + rise * rise) / (2 * rise),
      half = Math.asin(Math.min(1, w / 2 / R)),
      span = rise > w * 0.45 ? Math.PI / 2 : half,
      n = Math.max(4, Math.round((2 * span * R) / 0.36));
    for (let i = 0; i <= n; i++) {
      const t = -span + (2 * span * i) / n;
      stamp("block", f, c + Math.sin(t) * (R + 0.16), 0, head - R + Math.cos(t) * (R + 0.16), 0.4, 0.4, 0.14);
    }
  }
  function pair(f, u0, u1, y0, y1, c, w, gap, sill, head, rise = 0) {
    for (const s of [-1, 1]) {
      const at = c + (s * (w + gap)) / 2;
      opening(f, s < 0 ? u0 : c, s < 0 ? c : u1, y0, y1, { c: at, w, sill, head, arch: rise, mat: "shaft", deep: 0.28 });
      trim(f, at, w, sill, head, rise);
    }
  }
  function single(f, u0, u1, y0, y1, c, w, sill, head, rise = 0) {
    opening(f, u0, u1, y0, y1, { c, w, sill, head, arch: rise, mat: "shaft", row: w > 1.7 ? 1 : 0, deep: 0.28 });
    trim(f, c, w, sill, head, rise);
  }

  // 23 St: six bays, then the chimney wing.
  const bay = (L - WING) / 6;
  for (let i = 0; i < 6; i++) {
    const u = WING + i * bay, v = u + bay, c = u + bay / 2;
    opening(north, u, v, 0, SHOP, { c, w: bay - 0.5, sill: 0.35, head: 4, mat: "metal", row: 3, deep: 0.25 });
    single(north, u, v, SHOP, SECOND, c, 2.7, SHOP + 0.55, SHOP + 4.55, 1.35);
    pair(north, u, v, SECOND, THIRD, c, 1.02, 0.42, SECOND + 0.85, THIRD - 0.75, 0.3);
    pair(north, u, v, THIRD, FOURTH, c, 1.0, 0.45, THIRD + 0.8, FOURTH - 0.85);
    pair(north, u, v, FOURTH, FIFTH, c, 1.0, 0.45, FOURTH + 0.75, FIFTH - 0.85);
    single(north, u, v, FIFTH, EAVES, c, 2.1, FIFTH + 1, EAVES - 1, 0.55);
    // Terracotta panels between the bays.
    if (i) {
      stamp("block", north, u, 0.02, FIFTH + 1.9, 0.75, 1.3, 0.12, "leaf");
      stamp("block", north, u, 0.02, SECOND + 2.4, 0.7, 1.9, 0.12, "leaf");
    }
    dormer(c);
  }
  // Chimney wing: one window a floor.
  const wc = 3.9;
  opening(north, 0, WING, 0, SHOP, { c: wc, w: 1.9, sill: 0.1, head: 3.1, mat: "shaft", row: 3, deep: 0.9 });
  for (const k of [-1, 1]) stamp("block", north, wc + k * 1.25, 0.25, 1.85, 0.6, 3.7, 0.9, "granite");
  stamp("block", north, wc, 0.25, 4.1, 3.1, 1, 0.9, "granite");
  single(north, 0, WING, SHOP, SECOND, wc, 2.4, SHOP + 2.6, SHOP + 4.3);
  stamp("block", north, wc, 0.02, SHOP + 1.7, 2.6, 1.1, 0.14, "leaf");
  single(north, 0, WING, SECOND, THIRD, wc, 1.5, SECOND + 0.9, THIRD - 0.7, 0.4);
  for (const [a, b] of [[THIRD, FOURTH], [FOURTH, FIFTH], [FIFTH, EAVES]])
    single(north, 0, WING, a, b, wc, 1.25, a + 0.95, a + 2.6);
  // Its stack climbs past the roof.
  const stack = (u0, u1, deep, top) => {
    for (const [a, b, o0, o1] of [[u0, u1, 0.12, 0.12], [u1, u1, 0.12, -deep], [u0, u0, -deep, 0.12], [u1, u0, -deep, -deep]])
      put("shaft", [P(north, a, o0, SHOP), P(north, a, o0, top), P(north, b, o1, top), P(north, b, o1, SHOP)],
        [[0, SHOP / 1.6], [0, top / 1.6], [(Math.abs(b - a) + Math.abs(o0 - o1)) / 1.6, top / 1.6], [(Math.abs(b - a) + Math.abs(o0 - o1)) / 1.6, SHOP / 1.6]]);
    stamp("block", north, (u0 + u1) / 2, (0.12 - deep) / 2, top + 0.12, u1 - u0 + 0.35, 0.3, deep + 0.45);
  };
  stack(0.02, 2.5, 2.2, 33.4);

  // Gabled dormers stand on the wall line.
  function dormer(c) {
    const half = 0.95, y0 = EAVES + 0.5, y1 = 29.1, peak = 30.05, f = -0.3,
      into = (y) => -((y - EAVES) * (W / 2)) / (RIDGE - EAVES) - 0.02;
    opening(north, c - half, c + half, y0, y1, { c, w: 1.05, sill: y0 + 0.5, head: y1 - 0.15, mat: "shaft", off: f, deep: 0.15 });
    stamp("block", north, c, f + 0.03, y0 + 0.44, 1.4, 0.14, 0.24);
    panel("shaft", P(north, c - half, f, y1), P(north, c, f, peak), P(north, c, f, peak), P(north, c + half, f, y1));
    for (const s of [-1, 1]) {
      const e = c + s * half, over = c + s * (half + 0.16), low = y1 - 0.14;
      panel("shaft", P(north, e, f, y0), P(north, e, f, y1), P(north, e, into(y1), y1), P(north, e, into(y0), y0));
      panel("roof", P(north, over, f + 0.16, low), P(north, c, f + 0.16, peak + 0.06), P(north, c, into(peak), peak + 0.06), P(north, over, into(low), low));
      // Brownstone coping along the little gable.
      panel("plain", P(north, over, f + 0.17, low - 0.16), P(north, over, f + 0.17, low + 0.04), P(north, c, f + 0.17, peak + 0.1), P(north, c, f + 0.17, peak - 0.12));
    }
  }

  // Fifth Avenue: shopfront and great arch, with the stair door beside them.
  const shop = 7.1;
  for (const [a, b] of [[0, 3.6], [3.6, shop]])
    opening(east, a, b, 0, SHOP, { c: (a + b) / 2, w: b - a - 0.4, sill: 0.35, head: 4, mat: "metal", row: 3, deep: 0.25 });
  wall(east, shop, W, 0, SHOP, "shaft");
  for (let y = 0.5; y < SHOP; y += 1.15) stamp("block", east, (shop + W) / 2, 0, y, W - shop + 0.1, 0.34, 0.14);
  opening(east, 0, 6.6, SHOP, SECOND, { c: 4.4, w: 3.5, sill: SHOP + 0.35, head: SHOP + 4.5, arch: true, mat: "shaft", row: 1, deep: 0.4 });
  trim(east, 4.4, 3.5, SHOP + 0.35, SHOP + 4.5, 1.75);
  single(east, 6.6, W, SHOP, SECOND, 7.6, 0.95, SHOP + 0.6, SHOP + 2.5);
  for (const [a, b, rise] of [[SECOND, THIRD, 0.3], [THIRD, FOURTH, 0], [FOURTH, FIFTH, 0]]) {
    pair(east, 0, 4.4, a, b, 2.55, 0.98, 0.42, a + 0.85, b - 0.8, rise);
    pair(east, 4.4, W, a, b, 6.4, 0.98, 0.42, a + 0.85, b - 0.8, rise);
  }
  single(east, 0, 4.4, FIFTH, EAVES, 2.55, 2.1, FIFTH + 1, EAVES - 1, 0.55);
  single(east, 4.4, W, FIFTH, EAVES, 6.4, 2.1, FIFTH + 1, EAVES - 1, 0.55);
  // The peaked end wall, with a row of attic lights.
  const gable = (f, mat) => {
    const h = RIDGE - EAVES, uv = (u, y) => [-u / 1.6, y / 1.6], mid = f.len / 2;
    put(mat, [P(f, 0, 0, EAVES), P(f, mid, 0, RIDGE), P(f, mid, 0, RIDGE), P(f, f.len, 0, EAVES)],
      [uv(0, EAVES), uv(mid, RIDGE), uv(mid, RIDGE), uv(f.len, EAVES)]);
    return h;
  };
  gable(east, "shaft");
  gable(west, "shaft");
  for (let i = 0; i < 4; i++) {
    const u = W / 2 + (i - 1.5) * 0.95;
    stamp("block", east, u, 0.02, EAVES + 1.35, 0.72, 1.1, 0.08, "metal");
    stamp("block", east, u, 0.05, EAVES + 0.74, 0.86, 0.12, 0.2);
  }
  for (const s of [-1, 1]) {
    const lo = W / 2 + s * (W / 2 + 0.12), at = (u, o, y) => P(east, u, o, y), y0 = EAVES - 0.1, y1 = RIDGE + 0.12;
    panel("plain", at(lo, 0.12, y0), at(lo, 0.12, y0 + 0.4), at(W / 2, 0.12, y1 + 0.28), at(W / 2, 0.12, y1 - 0.12));
    panel("plain", at(lo, 0.12, y0 + 0.4), at(W / 2, 0.12, y1 + 0.28), at(W / 2, -0.4, y1 + 0.28), at(lo, -0.4, y0 + 0.4));
  }

  // Party walls, then the two roof slopes.
  wall(back, 0, back.len, 0, EAVES, "shaft");
  wall(west, 0, west.len, 0, EAVES, "shaft");
  const ridge = (u) => P(north, u, -W / 2, RIDGE);
  put("roof", [P(north, 0, 0.1, EAVES), ridge(0), ridge(L), P(north, L, 0.1, EAVES)], unit);
  put("roof", [P(north, L, -W, EAVES), ridge(L), ridge(0), P(north, 0, -W, EAVES)], unit);

  // Fascia over the shops, belt courses, terracotta friezes, eaves cornice.
  for (const [f, from, to] of [[north, WING, L], [east, 0, shop]]) {
    course(f, 4.7, 1.15, 0.38, "metal", from, to);
    course(f, 5.36, 0.16, 0.6, "metal", from, to);
  }
  for (const f of [north, east]) {
    course(f, SECOND - 0.3, 0.62, 0.08, "leaf");
    course(f, SECOND + 0.08, 0.16, 0.2);
    course(f, SECOND - 0.68, 0.12, 0.14);
    course(f, FIFTH + 0.08, 0.2, 0.16);
    course(f, EAVES - 0.5, 0.5, 0.1, "leaf");
    course(f, EAVES - 0.12, 0.26, 0.42);
    course(f, EAVES + 0.1, 0.18, 0.56);
    for (let u = 0.3; u < f.len; u += 0.62) stamp("block", f, u, 0.16, EAVES - 0.34, 0.22, 0.2, 0.34);
  }

  // The fire escape zigzags down the south half of the Fifth Avenue front.
  const from = 4.9, to = 8.35, out = 1.05,
    decks = [SHOP + 0.35, SECOND + 0.6, THIRD + 0.55, FOURTH + 0.5, FIFTH + 0.7];
  decks.forEach((y, i) => {
    stamp("block", east, (from + to) / 2, out / 2, y, to - from, 0.05, out, "metal");
    for (const h of [0.5, 0.98]) {
      stamp("block", east, (from + to) / 2, out, y + h, to - from, 0.04, 0.04, "metal");
      for (const u of [from, to]) stamp("block", east, u, out / 2, y + h, 0.04, 0.04, out, "metal");
    }
    for (let u = from; u <= to + 0.01; u += (to - from) / 14) stamp("block", east, u, out, y + 0.5, 0.025, 1, 0.025, "metal");
    if (i === decks.length - 1) return;
    // A steep stair to the next deck, alternating direction.
    const up = decks[i + 1], a = i % 2 ? to - 0.5 : from + 0.5, b = i % 2 ? from + 0.7 : to - 0.7;
    for (const o of [0.45, 0.92]) {
      panel("metal", P(east, a, o, y), P(east, a, o, y + 0.2), P(east, b, o, up + 0.1), P(east, b, o, up - 0.1));
      panel("metal", P(east, a, o, y + 0.86), P(east, a, o, y + 0.9), P(east, b, o, up + 0.8), P(east, b, o, up + 0.76));
    }
    const steps = Math.round((up - y) / 0.24);
    for (let k = 1; k < steps; k++)
      stamp("block", east, a + ((b - a) * k) / steps, 0.685, y + ((up - y) * k) / steps, 0.2, 0.025, 0.47, "metal");
  });

  // The address in raised letters on the fascia.
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 1024;
  c.height = 96;
  g.fillStyle = "#15171a";
  g.fillRect(0, 0, 1024, 96);
  g.fillStyle = "#ddd6c6";
  g.font = "600 62px Helvetica Neue, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("186  FIFTH  AVENUE", 512, 50);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const lettering = new T.MeshStandardMaterial({ map, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 });
  for (const [f, u] of [[east, 3.6], [north, L - 4]]) {
    const sign = new T.Mesh(new T.PlaneGeometry(5.6, 0.52), lettering), n = f.normal();
    sign.position.set(...P(f, u, 0.4, 4.7));
    sign.rotation.y = Math.atan2(n[0], n[1]);
    group.add(sign);
  }
  return kit.finish();
}
