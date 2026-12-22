import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";
// 200 Fifth Avenue (1909), lot 245862: survey outline and height, with bays,
// piers, entrance arch and storey treatment read from street photographs.
export const LOT = 245862;
const OUTLINE = [
  [23.48, -154.16], [28.52, -151.38], [41.62, -144.14], [43.67, -143.01],
  [52.06, -138.37], [49.06, -117.97], [29.13, -81.89], [22.43, -85.59],
  [-34.57, -117.09], [-21.16, -141.36], [-18.92, -145.42], [-27.68, -150.26],
  [-28.68, -148.45], [-33.57, -151.15], [-22.88, -170.52], [-19.2, -177.18],
  [-15.37, -175.62],
];
// Edges by their first corner; the rest are party walls and light courts.
const STREET = new Set([0, 1, 2, 3, 4, 5, 6, 7, 16]),
  FRONT = 5;
const FLOOR = 3.86, SHOP = 6.2, BASE = 10.2, BELT = 12, FOURTH = 15.9,
  SHAFT = FOURTH + 10 * FLOOR, CROWN = SHAFT + 7.7, ROOF = 65.2;

export function fifth200(renderer) {
  const kit = masonry(renderer, {
      floor: FLOOR, brick: true, shaft: 0xefe3cb, base: 0xe9e1d2,
      leaf: 0xe6dccb, plain: 0xe8dfcf, glass: 0xc9d2d4,
    }),
    { group, mats, put, P, wall, opening, stamp, slab } = kit;
  mats.metal.color.set(0x16211d); // dark green shopfronts
  const n = OUTLINE.length,
    edges = OUTLINE.map((p, i) => straight(p, OUTLINE[(i + 1) % n]));

  // Mouldings mitre around the whole outline, inside corners included.
  const mitre = OUTLINE.map((p, i) => {
    const a = edges[(i + n - 1) % n].normal(),
      b = edges[i].normal(),
      k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) / k, (a[1] + b[1]) / k];
  });
  function sweep(profile, only = STREET, mat = "plain") {
    for (const i of only) {
      const j = (i + 1) % n,
        at = (v, off, y) => [
          OUTLINE[v][0] + mitre[v][0] * off, y, OUTLINE[v][1] + mitre[v][1] * off,
        ];
      for (let k = 1; k < profile.length; k++) {
        const [o0, y0] = profile[k - 1],
          [o1, y1] = profile[k];
        put(mat, [at(i, o0, y0), at(i, o1, y1), at(j, o1, y1), at(j, o0, y0)],
          [[0, 0], [0, 1], [1, 1], [1, 0]]);
      }
    }
  }
  const band = (y, out, h) =>
    sweep([[0, y - h], [out * 0.5, y - h * 0.6], [out, y - h * 0.35], [out, y], [0, y + 0.08]]);

  function row(f, u, w, y0, y1, count, width, o) {
    for (let i = 0; i < count; i++)
      opening(f, u + (w * i) / count, u + (w * (i + 1)) / count, y0, y1, {
        ...o,
        c: u + w / 2 + (i - (count - 1) / 2) * o.pitch,
        w: width,
      });
  }
  edges.forEach((f, e) => {
    const street = STREET.has(e),
      // An odd count puts a bay on the axis of the 5 Ave entrance.
      count = e === FRONT ? 7 : Math.max(1, Math.round(f.len / 6.3)),
      w = f.len / count;
    if (f.len < 3.4) {
      wall(f, 0, f.len, 0, FOURTH, street ? "base" : "shaft");
      wall(f, 0, f.len, FOURTH, SHAFT, "shaft");
      wall(f, 0, f.len, SHAFT, ROOF, street ? "base" : "shaft");
      return;
    }
    const pitch = Math.min(2.5, w * 0.42),
      pane = Math.min(1.8, w * 0.3);
    for (let i = 0; i < count; i++) {
      const u = i * w,
        c = u + w / 2,
        portal = e === FRONT && i === 3,
        clear = w - 2.1;
      if (!street) {
        wall(f, u, u + w, 0, SHOP, "shaft");
        for (let y = SHOP; y < ROOF - 3; y += FLOOR)
          row(f, u, w, y, Math.min(ROOF, y + FLOOR), 2, 1.25, { pitch, sill: y + 1, head: y + 2.9, mat: "shaft", deep: 0.2 });
        continue;
      }
      if (portal) {
        opening(f, u, u + w, 0, BASE, { c, w: 4.5, sill: 0.12, head: 9.3, arch: true, mat: "base", row: 3, deep: 1.5 });
        for (const k of [-1, 1]) {
          // Granite columns two storeys tall on square plinths.
          stamp("shaft", f, c + k * 3.05, 0.75, 5.2, 1.12, 8.6, 1.12, "granite");
          stamp("block", f, c + k * 3.05, 0.75, 0.5, 1.5, 1, 1.5);
          stamp("block", f, c + k * 3.05, 0.75, 9.75, 1.5, 0.5, 1.5);
          stamp("ring", f, c + k * 3.05, 1.2, 9.35, 1.1, 0.5, 0.6);
        }
        for (let a = 0; a <= 16; a++) {
          const t = (a * Math.PI) / 16;
          stamp("block", f, c + Math.cos(t) * 2.45, 0.05, 7.05 + Math.sin(t) * 2.45, 0.4, 0.4, 0.3);
        }
        stamp("block", f, c, 0.75, 11.1, 8.2, 2.1, 1.7);
        stamp("block", f, c, 0.95, 12.25, 8.8, 0.35, 2.3);
        for (let k = -4; k <= 4; k++) stamp("block", f, c + k * 0.95, 1.65, 11.85, 0.4, 0.3, 0.35);
      } else {
        // Shopfront: fascia, transom glazing and a canvas awning.
        opening(f, u, u + w, 0, SHOP, { c, w: clear, sill: 0.3, head: 5.75, mat: "base", row: 3, deep: 0.75 });
        stamp("block", f, c, -0.35, 4.95, clear, 0.75, 0.5, "metal");
        for (const k of [-1, 1]) stamp("block", f, c + k * (clear / 2 - 0.14), -0.4, 2.9, 0.28, 5.4, 0.4, "metal");
        const a = c - clear / 2 + 0.1, b = c + clear / 2 - 0.1, flat = [[0, 0], [0, 1], [1, 1], [1, 0]];
        put("metal", [P(f, a, 1.35, 3.45), P(f, a, -0.1, 4.5), P(f, b, -0.1, 4.5), P(f, b, 1.35, 3.45)], flat);
        put("metal", [P(f, a, 1.35, 3.15), P(f, a, 1.35, 3.45), P(f, b, 1.35, 3.45), P(f, b, 1.35, 3.15)], flat);
        // Third-storey triplet between engaged columns.
        const third = clear / 3;
        wall(f, u, c - clear / 2, SHOP, BASE, "base", 0, 0);
        wall(f, c + clear / 2, u + w, SHOP, BASE, "base", 0, 0);
        for (let k = 0; k < 3; k++) {
          const from = c - clear / 2 + k * third;
          opening(f, from, from + third, SHOP, BASE, { c: from + third / 2, w: third - 0.42, sill: SHOP + 0.55, head: BASE - 0.45, mat: "base", deep: 0.6, v0: 0 });
        }
        for (const k of [-0.5, 0.5]) {
          stamp("shaft", f, c + k * third, -0.05, 8.3, 0.36, 2.9, 0.36);
          stamp("block", f, c + k * third, -0.05, 9.85, 0.52, 0.22, 0.5);
          stamp("block", f, c + k * third, -0.05, 6.8, 0.52, 0.2, 0.5);
        }
      }
      // Fourth storey between panelled piers.
      wall(f, u, u + w, BASE, BELT, "base", 0, 0);
      row(f, u, w, BELT, FOURTH, 2, pane * 1.08, { pitch, sill: BELT + 0.7, head: FOURTH - 0.75, mat: "base", deep: 0.5, v0: 0 });
      // Ten plain office storeys of paired windows.
      for (let k = 0; k < 10; k++) {
        const y = FOURTH + k * FLOOR;
        row(f, u, w, y, y + FLOOR, 2, pane, { pitch, sill: y + 0.95, head: y + 3.1, mat: "shaft", deep: 0.35 });
        for (const s of [-0.5, 0.5]) stamp("block", f, c + s * pitch, 0.05, y + 0.88, pane + 0.25, 0.15, 0.26);
      }
      // Crown: two storeys behind pilasters.
      for (let k = 0; k < 2; k++) {
        const y = SHAFT + k * 3.85;
        row(f, u, w, y, y + 3.85, 2, pane, { pitch, sill: y + 0.8, head: y + 3.2, mat: "leaf", deep: 0.5, arch: k === 1 });
      }
      stamp("block", f, u, 0.1, SHAFT + 3.85, 0.95, 7.2, 0.45);
      stamp("ball", f, u, 0.32, CROWN - 0.75, 0.8, 0.95, 0.4);
      wall(f, u, u + w, CROWN, ROOF, "leaf");
    }
    if (!street) return;
    // Quoins mark each corner of the shaft, clear of the first window.
    const room = w / 2 - pitch / 2 - pane / 2 - 0.16;
    for (let y = FOURTH + 0.4, k = 0; y < SHAFT - 0.4; y += 0.62, k++)
      for (const at of [0, 1]) {
        const q = Math.min(k % 2 ? 1.05 : 0.7, room * (k % 2 ? 1 : 0.68));
        stamp("block", f, at ? f.len - q / 2 : q / 2, 0.02, y, q, 0.5, 0.14);
      }
    for (let u = 0.4; u < f.len; u += 0.85) {
      stamp("block", f, u, 0.7, CROWN + 1.05, 0.36, 0.42, 1);
      if (e !== FRONT || Math.abs(u - f.len / 2) > 4.6) stamp("block", f, u, 0.4, BELT - 0.42, 0.34, 0.26, 0.42);
    }
  });

  sweep([[0, 0], [0.18, 0], [0.18, 0.7], [0, 0.8]], STREET, "base");
  band(BASE + 0.35, 0.22, 0.35);
  band(BELT, 0.75, 0.6);
  band(FOURTH, 0.45, 0.5);
  band(FOURTH + FLOOR, 0.12, 0.25);
  band(SHAFT, 0.5, 0.55);
  band(CROWN, 0.25, 0.35);
  sweep([[0, CROWN + 0.5], [0.3, CROWN + 0.7], [0.3, CROWN + 1.2], [1.3, CROWN + 1.3], [1.45, CROWN + 1.75], [1.45, CROWN + 1.95], [0.1, ROOF], [0.1, 66], [-0.4, 66], [-0.4, ROOF - 0.6]]);
  slab(OUTLINE, ROOF - 0.5, "roof");

  // Two flagpoles lean out over the entrance.
  const front = edges[FRONT],
    cloth = document.createElement("canvas"),
    g = cloth.getContext("2d");
  cloth.width = 190;
  cloth.height = 130;
  for (let i = 0; i < 13; i++) {
    g.fillStyle = i % 2 ? "#f1ece2" : "#a8232f";
    g.fillRect(0, i * 10, 190, 10);
  }
  g.fillStyle = "#26335c";
  g.fillRect(0, 0, 76, 70);
  g.fillStyle = "#f1ece2";
  for (let i = 0; i < 9; i++)
    for (let j = i % 2; j < 11; j += 2) g.fillRect(5 + j * 6.4, 5 + i * 7, 2.6, 2.6);
  const map = new T.CanvasTexture(cloth);
  map.colorSpace = T.SRGBColorSpace;
  for (const k of [-3, 3]) {
    const a = new T.Vector3(...P(front, front.len / 2 + k, 0.6, 12.6)),
      b = new T.Vector3(...P(front, front.len / 2 + k, 4.2, 18.6)),
      pole = new T.Mesh(new T.CylinderGeometry(0.05, 0.08, a.distanceTo(b), 8), mats.plain);
    pole.position.copy(a).lerp(b, 0.5);
    pole.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    group.add(pole);
    if (k > 0) continue;
    // Hanging in still air: hoist along the pole, fly falling in soft folds.
    const flag = new T.PlaneGeometry(1, 1, 14, 6),
      p = flag.attributes.position,
      side = front.at(1, 0).map((v, i) => v - front.at(0, 0)[i]);
    for (let i = 0; i < p.count; i++) {
      const fly = p.getX(i) + 0.5,
        hoist = p.getY(i) + 0.5,
        at = a.clone().lerp(b, 0.62 + hoist * 0.34),
        fold = Math.sin(fly * 9 + hoist) * 0.13 * fly;
      p.setXYZ(i, at.x + side[0] * (fold + fly * 0.5), at.y - fly * 2.7, at.z + side[1] * (fold + fly * 0.5));
    }
    flag.computeVertexNormals();
    const m = new T.Mesh(flag, new T.MeshLambertMaterial({ map, side: T.DoubleSide }));
    m.castShadow = true;
    group.add(m);
  }
  return kit.finish();
}
