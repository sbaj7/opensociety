import { masonry, straight } from "./masonry.js?v=wu1";
import { fireEscape, panel, sign } from "./facade-parts.js?v=row1";
// 184, 182 and 180 Fifth Avenue, between 22 and 23 St. Survey outlines and
// heights; storeys, columns and ornament read from street photographs.
// The first edge of each outline is its Fifth Avenue front, north to south.
export const LOTS = { 184: 542401, 182: 232206, 180: 157961 };
const OUTLINES = {
  184: [[10.21, -47.6], [4.83, -37.89], [-7.89, -44.94], [-21.89, -52.71], [-16.51, -62.41], [-2.39, -54.58]],
  182: [[4.83, -37.89], [0.55, -30.16], [-12.22, -37.24], [-26.17, -44.98], [-21.89, -52.71], [-7.89, -44.94]],
  180: [[0.55, -30.16], [-5, -20.15], [-17.84, -27.27], [-30.69, -34.39], [-25.14, -44.41], [-12.22, -37.24]],
};

function begin(renderer, number, roof, tones) {
  const kit = masonry(renderer, { brick: true, ...tones }),
    outline = OUTLINES[number],
    f = straight(outline[0], outline[1]),
    { wall, stamp, slab } = kit;
  // Party walls and rear, then the roof.
  for (let i = 1; i < outline.length; i++) {
    const side = straight(outline[i], outline[(i + 1) % outline.length]);
    wall(side, 0, side.len, 0, roof, "shaft");
  }
  slab(outline, roof - 0.35, "roof");
  const course = (y, h, out, mat = "plain", from = 0, to = f.len) =>
    stamp("block", f, (from + to) / 2, out / 2 - 0.1, y, to - from, h, out + 0.2, mat);
  // Bracketed cornice from `y`, returning its top.
  const cornice = (y, out, step, mat = "plain") => {
    course(y + 0.12, 0.24, 0.12, mat);
    for (let u = 0.25; u < f.len; u += step) {
      stamp("block", f, u, out * 0.42, y + 0.62, 0.17, 0.34, out * 0.84, mat);
      stamp("block", f, u, out * 0.2, y + 0.36, 0.17, 0.32, out * 0.4, mat);
    }
    course(y + 0.5, 0.6, 0.06, mat);
    course(y + 0.89, 0.2, out, mat);
    course(y + 1.06, 0.14, out + 0.14, mat);
    return y + 1.13;
  };
  return { ...kit, kit, f, course, cornice };
}

// Eight storeys, pale stone piers framing seven floors of ribbon windows.
export function fifth184(renderer) {
  const ROOF = 32, SHOP = 5.1, FLOOR = 3.62, NORTH = 1.05, SOUTH = 9.75,
    b = begin(renderer, 184, ROOF - 0.6, { shaft: 0xb7ada0, plain: 0xc9c5ba, base: 0xc4c0b6, leaf: 0xbdb8ab, glass: 0xcdd6da }),
    { mats, wall, opening, stamp, f, course, cornice } = b;
  mats.metal.color.set(0x14161a);
  const bay = (SOUTH - NORTH) / 5;
  for (const [u, v] of [[0.25, 4.2], [4.2, 8.15]])
    opening(f, u, v, 0, SHOP, { c: (u + v) / 2, w: v - u - 0.22, sill: 0.35, head: 3.75, mat: "metal", row: 3, deep: 0.3 });
  wall(f, 0, 0.25, 0, SHOP, "metal");
  opening(f, 8.15, f.len, 0, SHOP, { c: 9.65, w: 1.7, sill: 0.08, head: 2.8, mat: "metal", row: 3, deep: 1.1 });
  sign(b.kit, renderer, f, 9.65, 0.03, 3.6, 1.1, 0.42, "184");
  // Panelled fascia over the shop.
  course(4.4, 0.95, 0.16, "plain", 0.15, 8.15);
  for (let k = 0; k < 6; k++) stamp("block", f, 0.85 + k * 1.32, 0.19, 4.4, 1.05, 0.55, 0.06, "leaf");
  course(5.02, 0.2, 0.42);
  for (let k = 0; k < 7; k++) {
    const y = SHOP + k * FLOOR, top = y + FLOOR;
    wall(f, 0, NORTH, y, top, "base", 0.1, 0);
    wall(f, SOUTH, f.len, y, top, "base", 0.1, 0);
    for (let i = 0; i < 5; i++) {
      const u = NORTH + i * bay;
      opening(f, u, u + bay, y, top, { c: u + bay / 2, w: bay - 0.17, sill: y + 0.98, head: top - 0.12, mat: "plain", deep: 0.2 });
      // Reeded spandrel panels with a rosette at each mullion.
      for (let n = 0; n < 7; n++) stamp("block", f, u + bay * (0.17 + n * 0.11), 0.03, y + 0.47, 0.07, 0.36, 0.07, "leaf");
      if (i) stamp("ring", f, u, 0.05, y + 0.47, 0.34, 0.34, 0.2);
      if (i) stamp("block", f, u, -0.02, y + 2.2, 0.13, 2.3, 0.16);
    }
    course(y + 0.12, 0.14, 0.14, "plain", NORTH, SOUTH);
    course(y + 0.84, 0.16, 0.2, "plain", NORTH, SOUTH);
  }
  const top = SHOP + 7 * FLOOR;
  wall(f, 0, f.len, top, ROOF - 0.5, "plain");
  cornice(top + 0.1, 0.95, 0.5);
  return b.kit.finish();
}

// Four storeys of mint-painted cast iron: slim columns and flattened arches.
export function fifth182(renderer) {
  const MINT = 0xa3b3a2, SHOP = 4.8, Y = [4.8, 9.5, 14, 18.2],
    b = begin(renderer, 182, 19.6, { shaft: 0x8f7f72, plain: MINT, base: MINT, leaf: 0x97a897, glass: 0xc4d0cc }),
    { mats, kit, P, wall, opening, stamp, f, course, cornice } = b,
    bay = f.len / 4;
  mats.metal.color.set(0x232d3e);
  opening(f, 0, 2.5, 0, SHOP, { c: 1.3, w: 1.5, sill: 0.08, head: 2.7, mat: "metal", row: 3, deep: 0.8 });
  opening(f, 2.5, f.len, 0, SHOP, { c: 5.6, w: 5.7, sill: 0.35, head: 3.4, mat: "metal", row: 3, deep: 0.35 });
  sign(kit, renderer, f, 5.6, 0.04, 4.05, 1.3, 0.44, "182", { ground: "#232d3e" });
  for (let k = 0; k < 3; k++) {
    const y = Y[k], top = Y[k + 1], sill = y + 0.75, head = top - 0.75;
    for (let i = 0; i < 4; i++) {
      const u = i * bay;
      opening(f, u, u + bay, y, top, { c: u + bay / 2, w: bay - 0.5, sill, head, arch: 0.42, mat: "plain", deep: 0.45 });
      stamp("block", f, u + bay / 2, 0.1, head + 0.12, 0.26, 0.4, 0.24);
    }
    for (let i = 0; i <= 4; i++) {
      // Engaged columns: base, shaft, collar and capital.
      const u = Math.min(f.len - 0.16, Math.max(0.16, i * bay)), h = head - 0.45 - sill;
      stamp("block", f, u, 0.1, sill - 0.12, 0.42, 0.5, 0.42);
      stamp("shaft", f, u, 0.12, sill + h / 2, 0.27, h, 0.27);
      stamp("shaft", f, u, 0.12, sill + 0.18, 0.35, 0.1, 0.35);
      stamp("ring", f, u, 0.18, head - 0.5, 0.36, 0.2, 0.5);
      stamp("block", f, u, 0.12, head - 0.34, 0.44, 0.16, 0.44);
    }
    course(y + 0.12, 0.2, 0.42);
    course(y + 0.36, 0.14, 0.2);
    course(top - 0.16, 0.14, 0.16);
  }
  wall(f, 0, f.len, Y[3], 19.5, "plain");
  const eaves = cornice(Y[3] + 0.05, 0.75, 0.55);
  // Curved pediment in the middle of the cornice.
  const c = f.len / 2, w = 4.6, rise = 1.25, R = (w * w / 4 + rise * rise) / (2 * rise),
    arc = (u) => eaves + rise - R + Math.sqrt(R * R - (u - c) ** 2);
  for (let i = 0; i < 14; i++) {
    const p = c - w / 2 + (w * i) / 14, q = p + w / 14;
    panel(kit, "leaf", P(f, p, 0.3, eaves), P(f, p, 0.3, arc(p)), P(f, q, 0.3, arc(q)), P(f, q, 0.3, eaves));
    panel(kit, "plain", P(f, p, 0.72, arc(p) + 0.16), P(f, p, 0, arc(p) + 0.16), P(f, q, 0, arc(q) + 0.16), P(f, q, 0.72, arc(q) + 0.16));
    panel(kit, "plain", P(f, p, 0.72, arc(p) - 0.12), P(f, p, 0.72, arc(p) + 0.16), P(f, q, 0.72, arc(q) + 0.16), P(f, q, 0.72, arc(q) - 0.12));
  }
  fireEscape(kit, f, { from: 0.7, to: 5.6, decks: Y.slice(0, 3).map((y) => y + 0.5), mat: "plain" });
  return kit.finish();
}

// Four storeys of white stone: two broad show windows under paired sashes.
export function fifth180(renderer) {
  const SHOP = 4.6, SECOND = 9.9, THIRD = 14.4, EAVES = 18.7,
    b = begin(renderer, 180, 20.3, { shaft: 0x9a6b57, plain: 0xd6d1c5, base: 0xd2cdc1, leaf: 0xcbc6b9, glass: 0xc6cdd2 }),
    { mats, kit, P, wall, opening, stamp, f, course, cornice } = b,
    half = f.len / 2;
  mats.metal.color.set(0xb9b6ae);
  opening(f, 0, half, 0, SHOP, { c: half / 2, w: half - 0.7, sill: 0.2, head: 3.2, mat: "metal", row: 3, deep: 0.4 });
  opening(f, half, f.len, 0, SHOP, { c: half * 1.5, w: half - 0.7, sill: 0.2, head: 3.2, mat: "metal", row: 3, deep: 0.4 });
  sign(kit, renderer, f, half, 0.04, 3.95, 1.3, 0.46, "180", { ground: "#b9b6ae", ink: "#2b2a28" });
  const roofed = (u, y, w) => {
    // Small triangular pediment on brackets.
    for (const s of [-1, 1]) stamp("block", f, u + s * (w / 2 - 0.1), 0.14, y - 0.18, 0.18, 0.4, 0.3);
    stamp("block", f, u, 0.2, y + 0.08, w + 0.2, 0.13, 0.5);
    panel(kit, "leaf", P(f, u - w / 2, 0.3, y + 0.14), P(f, u, 0.3, y + 0.52), P(f, u, 0.3, y + 0.52), P(f, u + w / 2, 0.3, y + 0.14));
    for (const s of [-1, 1])
      panel(kit, "plain", P(f, u + s * (w / 2 + 0.1), 0.46, y + 0.14), P(f, u, 0.46, y + 0.62), P(f, u, 0, y + 0.62), P(f, u + s * (w / 2 + 0.1), 0, y + 0.14));
  };
  for (let side = 0; side < 2; side++) {
    const from = side * half, c = from + half / 2;
    opening(f, from, from + half, SHOP, SECOND, { c, w: 3.7, sill: SHOP + 0.85, head: SECOND - 0.85, mat: "base", row: 1, deep: 0.55, v0: 0 });
    // Slender posts split the show window; a moulded frame surrounds it.
    for (const s of [-1, 1]) {
      stamp("block", f, c + s * 0.85, -0.4, (SHOP + SECOND) / 2, 0.16, 3.6, 0.2);
      stamp("block", f, c + s * 2.02, 0.05, (SHOP + SECOND) / 2, 0.3, 3.9, 0.24);
    }
    stamp("block", f, c, 0.1, SECOND - 0.68, 4.4, 0.26, 0.36);
    stamp("block", f, c, 0.08, SHOP + 0.74, 4.3, 0.2, 0.34);
    for (const [y, top] of [[SECOND, THIRD], [THIRD, EAVES]])
      for (const s of [-1, 1]) {
        const at = c + s * 1.32, sill = y + 0.85, head = top - 1.05;
        opening(f, s < 0 ? from : c, s < 0 ? c : from + half, y, top, { c: at, w: 1.3, sill, head, mat: "plain", deep: 0.35 });
        for (const k of [-1, 1]) stamp("block", f, at + k * 0.76, 0.03, (sill + head) / 2, 0.2, head - sill + 0.2, 0.2);
        stamp("block", f, at, 0.08, sill - 0.1, 1.85, 0.18, 0.34);
        // Only the south pair on the third floor carries pediments.
        if (y === SECOND && side) roofed(at, head + 0.28, 1.75);
        else stamp("block", f, at, 0.1, head + 0.2, 1.85, 0.22, 0.36);
      }
  }
  // Quoined strips at the edges and centre.
  for (const u of [0.25, half, f.len - 0.25])
    for (let y = SHOP + 0.5, k = 0; y < EAVES - 0.3; y += 0.56, k++)
      stamp("block", f, u, 0.02, y, k % 2 ? 0.5 : 0.36, 0.46, 0.14);
  course(SHOP + 0.02, 0.26, 0.5);
  course(SECOND + 0.1, 0.22, 0.3);
  course(THIRD + 0.1, 0.2, 0.26);
  wall(f, 0, f.len, EAVES, 20.2, "plain");
  const top = cornice(EAVES + 0.05, 0.85, 0.62);
  // Low gable over the south half, plain parapet over the north.
  const l = half + 0.2, r = f.len - 0.1, m = (l + r) / 2, peak = top + 1.15;
  panel(kit, "leaf", P(f, l, 0.3, top), P(f, m, 0.3, peak), P(f, m, 0.3, peak), P(f, r, 0.3, top));
  for (const e of [l - 0.15, r + 0.15]) {
    panel(kit, "plain", P(f, e, 0.95, top), P(f, m, 0.95, peak + 0.08), P(f, m, 0, peak + 0.08), P(f, e, 0, top));
    panel(kit, "plain", P(f, e, 0.95, top - 0.2), P(f, m, 0.95, peak - 0.16), P(f, m, 0.95, peak + 0.08), P(f, e, 0.95, top));
  }
  course(top + 0.3, 0.6, 0.1, "plain", 0, half);
  course(top + 0.64, 0.14, 0.3, "plain", 0, half);
  return kit.finish();
}
