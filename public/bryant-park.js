import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";
import { crown, grove } from "./trees.js?v=leaf1";
// Bryant Park, the Public Library and the Grace Building. Everything here is in
// block metres: u runs toward Fifth Avenue, v toward 40th Street, turned 29
// degrees into the world by one group. Outlines, paths and kiosks are the
// city's building and sidewalk surveys; each trunk stands where the Parks
// tree inventory has it. The world is flat, so the real slope is averaged.
export const ORIGIN = [600, -1430], TURN = -0.5069;
export const PARK = 1.05, TERRACE = 1.95, HALL = 4.65;
// u,v,trunk diameter in inches: London planes, then the terrace honeylocusts.
const PLANES = "128.5,101.9,17 132.5,101.4,14 136.4,105.7,16 136.5,101.3,20 132.5,105.5,14 128.4,105.7,13 149.9,105.6,15 149.6,101.4,22 153.6,101.4,23 33.7,103.3,20 14.0,68.2,18 11.2,62.3,19 14.7,61.7,23 11.5,68.2,17 11.7,75.2,17 13.8,75.1,17 14.0,81.6,18 11.7,81.7,18 4.2,81.6,19 11.4,89.0,20 14.4,96.0,20 32.3,86.3,20 26.0,86.5,5 32.8,95.4,11 26.9,103.5,5 26.4,95.7,5 11.6,103.1,18 14.9,103.3,17 -7.3,98.1,19 -13.7,98.4,17 -1.6,105.6,11 -13.6,105.5,22 -20.4,105.8,19 -26.5,105.7,19 -38.8,105.8,24 -45.7,105.7,19 -73.2,104.9,22 -80.7,104.6,17 -59.1,98.1,23 -38.9,82.1,22 -32.1,82.2,22 -38.2,90.9,18 -32.4,106.0,19 -26.1,98.3,19 -20.5,98.2,21 -20.8,90.3,19 -13.7,90.2,20 -1.3,89.7,15 -8.6,82.1,18 -14.2,82.0,26 -20.6,82.1,27 -60.3,82.8,5 -66.8,82.9,17 -73.5,97.5,21 -73.7,83.0,19 -81.2,82.8,18 -98.1,66.6,24 -105.8,58.4,23 -97.9,58.5,8 27.4,17.7,24 39,25.5,20 39,32.9,21 39,17.5,16 36.3,17.7,16 35.1,-1.6,17 27.7,-1.2,17 27.3,4.8,20 35.3,4.2,16 27.2,10.8,19 12.0,11.3,23 -121.5,51.3,24 -114.0,50.8,24 -113.5,58.5,22 -121.3,59.3,27 -105.6,83.4,17 -121.2,84.4,25 -113.9,104.7,25 -113.4,99.4,19 -105.4,91.7,21 -98.0,83.6,18 -97.6,103.5,20 -98.3,98.1,19 -88.6,97.6,18 -89.0,104.0,21 12.3,5.5,11 14.9,5.4,19 15.0,-1.0,18 12.4,-0.6,19 27.7,-7.4,19 35.6,-15.0,17 27.8,-14.8,15 35.5,-21.7,17 60.8,-24.1,21 150.5,-24.8,20 150.6,-27.9,15 146.7,-24.8,22 146.7,-27.8,20 136.6,-24.0,21 129.1,-23.3,20 35.4,-28.4,23 26.7,-28.4,19 15.2,-20.8,16 15.2,-12.8,16 12.5,-12.5,19 1.3,-6.0,18 -4.3,-12.8,18 -10.1,-20.4,19 -4.5,-20.6,14 -5.6,-29.0,26 15.5,-28.1,23 -12.6,-29.2,16 -18.1,-28.9,20 -24.3,-28.3,18 -29.0,-20.3,18 -34.7,-20.5,17 -36.7,-28.2,20 -41.9,-28.0,25 -54.9,-27.2,18 -53.9,-19.7,11 -54.1,-12.1,12 -41.0,-20.3,21 -47.3,-12.7,12 -47.6,-5.6,21 -41.1,-5.8,25 -35.0,-5.5,21 -28.6,-5.6,24 -34.6,-12.7,21 -28.1,-12.3,18 -22.8,-20.5,17 -15.7,-12.8,17 -22.1,-12.3,19 -22.2,-5.9,20 -16.1,-5.9,22 -10.1,-5.9,20 -4.4,-6.3,22 -96.7,10.7,23 -104.7,10.3,19 -96.6,18.5,27 -124.3,27.7,27 -123.2,20.4,24 -113.5,10.6,20 -122.6,11.0,20 -104.8,4.8,20 -98.7,4.8,14 -99.1,-3.2,22 -105.8,-2.4,19 -81.9,-18.9,17 -82.3,-12.3,12 -82.9,-6.0,22 -89.7,-6.0,20 -75.4,-5.9,23 -68.6,-5.5,21 -61.9,-5.7,24 -54.5,-5.6,19 -61.4,-12.1,13 -61.0,-19.6,17 -68.0,-18.9,18 -74.7,-12.6,13 -74.6,-19.2,18 -68.6,-27.3,21 -75.4,-26.9,19 -81.9,-26.7,22 -105.7,-26.4,8 -105.1,-19.5,7 -96.8,-19.6,17 -96.3,-26.2,21 -88.7,-26.7,20 -89.4,-19.4,18 -105.6,-9.3,10 -122.9,-11.9,5 -113.3,-5.0,18 -122.9,1.8,21 -122.8,-4.8,26";
const LOCUSTS = "139.2,79.7,10 132.6,65.4,10 139.9,64.9,11 138.7,72.6,13 132.6,72.9,11 132.6,79.6,9 132.4,86.3,10 138.8,86.0,9 132.3,92.1,10 139.0,91.9,9 140.5,12.8,17 140.3,6.7,10 140.3,0.5,10 133.2,0.4,9 133.0,6.7,10 133.4,12.7,12 132.7,-6.1,8 132.7,-12.8,12 140.6,-13.4,9 140.1,-6.6,10";
const read = (list) => list.split(" ").map((t) => t.split(",").map(Number));
export const TREES = { planes: read(PLANES), locusts: read(LOCUSTS) };

const LIBRARY = { west: 42.84, east: 124.71, north: -20.12, south: 98.06, front: 130.92, a: 23.91, b: 53.28 };
const AXIS = (LIBRARY.a + LIBRARY.b) / 2;
// Grace: a circular sweep that turns vertical 100 m up, 9.2 m behind the lot
// line. Radius and offset were triangulated from street photographs.
export const GRACE = { west: -60.43, east: 4.07, north: -117.45, south: -59.87, height: 191.03, sweep: 100, inset: 9.2 };
const RADIUS = ((GRACE.sweep - 4.7) ** 2 + GRACE.inset ** 2) / (2 * GRACE.inset);
export const setback = (y) =>
  y >= GRACE.sweep ? GRACE.inset
    : y <= 4.7 ? 0
      : GRACE.inset - RADIUS + Math.sqrt(RADIUS ** 2 - (GRACE.sweep - y) ** 2);

const random = (seed) => () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const inside = (x, y, ring) => {
  let hit = false;
  ring.forEach(([a, b], i) => {
    const [c, d] = ring.at(i - 1);
    if (d > y !== b > y && x < ((a - c) * (y - d)) / (b - d) + c) hit = !hit;
  });
  return hit;
};

// Small coloured shapes merged into one mesh.
function batch() {
  const pos = [], nor = [], col = [], idx = [],
    o = new T.Object3D(), v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3(), c = new T.Color();
  function add(g, x, y, z, sx = 1, sy = 1, sz = 1, color = 0xffffff, ry = 0, rx = 0, rz = 0) {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz, "YXZ");
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    nm.getNormalMatrix(o.matrix);
    c.set(color);
    const p = g.attributes.position, q = g.attributes.normal, k = g.attributes.color, base = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrix);
      n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize();
      pos.push(v.x, v.y, v.z);
      nor.push(n.x * 127, n.y * 127, n.z * 127);
      col.push(c.r * (k ? k.getX(i) : 1), c.g * (k ? k.getY(i) : 1), c.b * (k ? k.getZ(i) : 1));
    }
    const list = g.index ? g.index.array : p.count;
    for (let i = 0; i < (list.length ?? list); i++) idx.push(base + (list.length ? list[i] : i));
  }
  // One flat polygon; corners run anticlockwise seen from its face.
  function face(points, color) {
    const [a, b, d] = points, base = pos.length / 3;
    c.set(color);
    n.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(v.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize();
    for (const p of points) {
      pos.push(...p);
      nor.push(n.x * 127, n.y * 127, n.z * 127);
      col.push(c.r, c.g, c.b);
    }
    for (let i = 2; i < points.length; i++) idx.push(base, base + i - 1, base + i);
  }
  function geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("normal", new T.BufferAttribute(new Int8Array(nor), 3, true));
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(col), 3));
    g.setIndex(idx);
    return g;
  }
  return { add, face, geometry };
}
const lathe = (points, sides, smooth = true) => {
  const g = new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), sides);
  if (smooth) return g;
  const f = g.toNonIndexed();
  f.computeVertexNormals();
  return f;
};
const BOX = new T.BoxGeometry(),
  BALL = new T.SphereGeometry(0.5, 8, 6),
  TUBE = new T.CylinderGeometry(0.5, 0.5, 1, 7, 1, true),
  DISC = new T.CylinderGeometry(0.5, 0.5, 1, 14);

function paint(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const grey = (v) => `rgb(${v},${v},${v})`;

export function build(renderer) {
  const rand = random(4042),
    kit = masonry(renderer, { floor: 3.6, base: 0xd6d1c5, leaf: 0xd8d3c7, plain: 0xdad5ca }),
    { group, mats, put, P, wall, opening } = kit,
    things = batch(), glow = batch(),
    { add, face } = things;
  group.position.set(ORIGIN[0], 0, ORIGIN[1]);
  group.rotation.y = TURN;
  const MARBLE = 0xd9d5cb, GRANITE = 0xaaa196, BRONZE = 0x2c2a25, GREEN = 0x1f3f31, BLACK = 0x17191a;
  surfaces();

  library();
  grounds();
  park();
  grace();
  lettering();

  const props = new T.Mesh(things.geometry(), mats.things),
    lights = new T.Mesh(glow.geometry(), new T.MeshBasicMaterial({ vertexColors: true }));
  props.castShadow = props.receiveShadow = true;
  group.add(props, lights);
  kit.finish();
  return group;

  // Textures and materials ----------------------------------------------------
  function surfaces() {
    // Smooth marble ashlar in 60 cm courses, 4 m x 3.6 m.
    mats.shaft.map = paint(512, 512, (g, w, h) => {
      for (let i = 0; i < 6; i++)
        for (let x = i % 2 ? -85 : 0; x < w; x += 170.67) {
          const v = 218 + rand() * 24;
          g.fillStyle = `rgb(${v},${v - 1},${v - 5})`;
          g.fillRect(x, (i * h) / 6, 171, h / 6);
          g.fillStyle = "rgba(90,85,78,.55)";
          g.fillRect(x, (i * h) / 6, 1.6, h / 6);
          g.fillRect(x, (i * h) / 6, 171, 2);
          g.strokeStyle = "rgba(120,120,125,.13)";
          for (let k = 0; k < 3; k++) {
            g.beginPath();
            g.moveTo(x + rand() * 170, (i * h) / 6);
            g.lineTo(x + rand() * 170, ((i + 1) * h) / 6);
            g.stroke();
          }
        }
    });
    mats.shaft.bumpMap = null;
    mats.shaft.color.set(0xe2ded4);
    // Library windows: arched sash, small sash, barred basement, tall slit.
    const cells = (w, h, lit) => (g) => {
      const W = w / 8, H = h / 4;
      for (let row = 0; row < 4; row++)
        for (let k = 0; k < 8; k++) {
          const x = k * W, y = row * H, on = (k * 5 + row * 3) % 8 < (row === 3 ? 2 : 4);
          const fill = g.createLinearGradient(0, y, 0, y + H);
          if (lit) {
            fill.addColorStop(0, on ? "#6b4c2a" : "#000");
            fill.addColorStop(1, on ? "#c08a4c" : "#000");
          } else {
            fill.addColorStop(0, "#39434a");
            fill.addColorStop(0.55, "#252b2f");
            fill.addColorStop(1, on ? "#5a4630" : "#15191b");
          }
          g.fillStyle = fill;
          g.fillRect(x, y, W, H);
          g.fillStyle = lit ? "#000" : "#23211c";
          const [across, up, t] = [[4, 7, 0.028], [2, 3, 0.05], [9, 2, 0.03], [2, 26, 0.09]][row];
          for (let i = 0; i <= across; i++) g.fillRect(x + (i * W) / across - (t * W) / 2, y, t * W, H);
          for (let i = 0; i <= up; i++) g.fillRect(x, y + (i * H) / up - (t * H) / (row === 3 ? 12 : 2), W, (t * H) / (row === 3 ? 6 : 1));
        }
    };
    mats.glass = new T.MeshStandardMaterial({
      map: paint(1024, 512, cells(1024, 512, false)), emissiveMap: paint(512, 256, cells(512, 256, true)),
      emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.1, envMapIntensity: 0.8,
    });
    // Grace: seven bronze-tinted lights to a bay; a cell is one bay of a floor.
    const bays = (lit) => (g, w, h) => {
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 4; i++) {
          const x = (i * w) / 4, y = (j * h) / 8, on = (i * 3 + j * 5) % 7 < 2;
          for (let k = 0; k < 7; k++) {
            const v = 30 + rand() * 12;
            g.fillStyle = lit ? (on && rand() < 0.8 ? "#9b7a4c" : "#000") : `rgb(${v},${v + 4},${v + 9})`;
            g.fillRect(x + (k * w) / 28, y, w / 28, h / 8);
            if (!lit && rand() < 0.35) {
              g.fillStyle = "rgba(150,146,134,.4)";
              g.fillRect(x + (k * w) / 28, y, w / 28, (h / 8) * (0.15 + rand() * 0.4));
            }
            g.fillStyle = lit ? "#000" : "#101214";
            g.fillRect(x + (k * w) / 28, y, 2, h / 8);
          }
        }
    };
    mats.dark = new T.MeshStandardMaterial({
      map: paint(1024, 512, bays(false)), emissiveMap: paint(512, 256, bays(true)),
      emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.25,
    });
    mats.travertine = mats.shaft.clone();
    mats.travertine.onBeforeCompile = mats.plain.onBeforeCompile;
    mats.travertine.customProgramCacheKey = mats.plain.customProgramCacheKey;
    mats.travertine.color.set(0xefeae0);
    mats.travertine.map = paint(256, 256, (g, w, h) => {
      for (let i = 0; i < 4; i++) {
        const v = 232 + rand() * 16;
        g.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
        g.fillRect((i * w) / 4, 0, w / 4, h);
        g.fillStyle = "rgba(120,110,95,.5)";
        g.fillRect((i * w) / 4, 0, 1, h);
      }
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(150,136,112,${0.08 + rand() * 0.16})`;
        g.fillRect(rand() * w, rand() * h, 3 + rand() * 26, 1);
      }
    });
    // Fluted shafts: 24 flutes, seen as shading.
    mats.flute = mats.plain.clone();
    mats.flute.onBeforeCompile = mats.plain.onBeforeCompile;
    mats.flute.customProgramCacheKey = mats.plain.customProgramCacheKey;
    mats.flute.map = paint(256, 8, (g, w, h) => {
      for (let x = 0; x < w; x++) {
        const t = ((x / w) * 24) % 1;
        g.fillStyle = grey(t < 0.16 ? 246 : 160 + 78 * Math.abs(t - 0.45));
        g.fillRect(x, 0, 1, h);
      }
    });
    const ground = (map, color = 0xffffff) => new T.MeshStandardMaterial({ map, color, roughness: 0.95, envMapIntensity: 0.5 });
    mats.flag = ground(paint(512, 512, (g, w) => {
      // Bluestone flags, 6 m to a tile.
      for (let y = 0; y < 5; y++)
        for (let x = y % 2 ? -0.5 : 0; x < 4; x++) {
          const v = 132 + rand() * 34;
          g.fillStyle = `rgb(${v},${v + 1},${v + rand() * 6})`;
          g.fillRect((x * w) / 4, (y * w) / 5, w / 4, w / 5);
          g.fillStyle = "rgba(52,50,48,.6)";
          g.fillRect((x * w) / 4, (y * w) / 5, 2, w / 5);
          g.fillRect((x * w) / 4, (y * w) / 5, w / 4, 2);
        }
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${rand() < 0.5 ? "40,40,40" : "215,210,200"},.09)`;
        g.fillRect(rand() * w, rand() * w, 3 + rand() * 16, 2 + rand() * 10);
      }
    }));
    const speckle = (base, spread, tufts) => paint(256, 256, (g, w) => {
      g.fillStyle = `rgb(${base})`;
      g.fillRect(0, 0, w, w);
      for (let i = 0; i < 9000; i++) {
        const v = (rand() - 0.5) * spread;
        g.fillStyle = `rgb(${base.map((b) => Math.round(b + v))})`;
        g.fillRect(rand() * w, rand() * w, tufts ? 1 : 1 + rand() * 1.6, tufts ? 2 + rand() * 4 : 1.4);
      }
    });
    mats.gravel = ground(speckle([164, 153, 136], 90, false));
    mats.lawn = ground(speckle([88, 116, 52], 58, true));
    mats.soil = null;
    mats.fence = new T.MeshLambertMaterial({
      map: paint(128, 128, (g) => {
        g.fillStyle = "#15171a";
        for (let x = 0; x < 128; x += 16) {
          g.fillRect(x + 6, 6, 4, 122);
          g.fillRect(x + 4, 10, 8, 8);
        }
        g.fillRect(0, 26, 128, 6);
        g.fillRect(0, 112, 128, 6);
      }),
      alphaTest: 0.35, side: T.DoubleSide,
    });
    mats.things = mats.plain.clone();
    mats.things.color.set(0xffffff);
    mats.things.vertexColors = true;
  }

  // Shared pieces --------------------------------------------------------------
  function box(x, y, z, w, h, d, color = GRANITE, ry = 0, rx = 0, rz = 0) {
    add(BOX, x, y, z, w, h, d, color, ry, rx, rz);
  }
  // A box standing on a facade: u along it, `off` outward.
  function on(f, u, off, y, w, h, d, color = MARBLE, ry = 0) {
    const [x, z] = f.at(u, off), n = f.normal();
    add(BOX, x, y, z, w, h, d, color, Math.atan2(n[0], n[1]) + ry);
  }
  // Stacked mouldings [height, thickness, projection] along a facade.
  function mould(f, u0, u1, list, back = 0.4, color = MARBLE) {
    for (const [y, h, out] of list)
      on(f, (u0 + u1) / 2, (out - back) / 2, y + h / 2, u1 - u0 + out * 2, h, out + back, color);
  }
  function dentils(f, u0, u1, y, out, size = 0.34, gap = 0.72) {
    const n = Math.round((u1 - u0) / gap);
    for (let i = 0; i < n; i++) on(f, u0 + ((i + 0.5) * (u1 - u0)) / n, out, y, size, size, size * 1.7);
  }
  // Corinthian column: attic base, tapering fluted shaft, leafy bell, abacus.
  function column(f, u, off, y0, y1, r = 0.57, sides = 14) {
    const [x, z] = f.at(u, off), n = f.normal(), ry = Math.atan2(n[0], n[1]), cap = r * 2.3;
    box(x, y0 + 0.13, z, r * 2.75, 0.26, r * 2.75, MARBLE, ry);
    shapes.base ??= lathe([[1.32, 0], [1.36, 0.2], [1.14, 0.42], [1.24, 0.6], [1.04, 0.78]], 12);
    add(shapes.base, x, y0 + 0.24, z, r, r, r, MARBLE);
    const a0 = y0 + 0.24 + r * 0.78, a1 = y1 - cap;
    for (let i = 0; i < sides; i++) {
      const at = (k, y, w) => [x + Math.cos((k / sides) * 6.2832) * w, y, z + Math.sin((k / sides) * 6.2832) * w];
      put("flute", [at(i + 1, a0, r), at(i + 1, a1, r * 0.86), at(i, a1, r * 0.86), at(i, a0, r)],
        [[(i + 1) / sides, 0], [(i + 1) / sides, 1], [i / sides, 1], [i / sides, 0]]);
    }
    shapes.bell ??= lathe([[0.86, 0], [0.98, 0.08], [0.86, 0.16], [0.9, 1.1], [1.02, 1.6], [1.3, 2.02]], 12);
    add(shapes.bell, x, a1, z, r, r, r, 0xc9c4b8);
    shapes.leaf ??= (() => {
      const b = batch();
      b.face([[-0.24, 0, 0], [0.24, 0, 0], [0.2, 0.55, 0.12], [-0.2, 0.55, 0.12]], 0xffffff);
      b.face([[-0.2, 0.55, 0.12], [0.2, 0.55, 0.12], [0.1, 0.7, 0.36], [-0.1, 0.7, 0.36]], 0xffffff);
      return b.geometry();
    })();
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 8; i++) {
        const a = ((i + row / 2) / 8) * 6.2832;
        add(shapes.leaf, x + Math.sin(a) * r * 0.92, a1 + r * (0.16 + row * 0.6), z + Math.cos(a) * r * 0.92, r, r * 1.05, r, 0xe0dcd2, a);
      }
    for (let i = 0; i < 4; i++) {
      const a = ry + 0.7854 + i * 1.5708;
      add(BALL, x + Math.sin(a) * r * 1.42, y1 - r * 0.42, z + Math.cos(a) * r * 1.42, r * 0.5, r * 0.5, r * 0.5, MARBLE);
    }
    box(x, y1 - r * 0.12, z, r * 2.6, r * 0.24, r * 2.6, MARBLE, ry);
  }
  // Balustrade between two points, with a pier every few metres.
  function balustrade(a, b, y, color = GRANITE, { high = 0.95, ends = true, gap = 0.4 } = {}) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]),
      at = (s) => [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len],
      [mx, mz] = at(len / 2), spans = Math.max(1, Math.round(len / 4.4)), span = len / spans;
    box(mx, y + 0.09, mz, len, 0.18, 0.42, color, ry);
    box(mx, y + high - 0.08, mz, len, 0.16, 0.44, color, ry);
    shapes.baluster ??= lathe([[0.05, 0], [0.105, 0.3], [0.042, 0.8], [0.075, 1]], 5);
    for (let k = 0; k <= spans; k++) {
      if (ends || (k && k < spans)) {
        const [x, z] = at(k * span);
        box(x, y + high / 2, z, 0.7, high - 0.04, 0.5, color, ry);
      }
      if (k === spans) break;
      const n = Math.floor((span - 0.8) / gap);
      for (let i = 0; i < n; i++) {
        const [x, z] = at(k * span + span / 2 + (i - (n - 1) / 2) * gap);
        add(shapes.baluster, x, y + 0.17, z, 1, high - 0.32, 1, color);
      }
    }
  }
  function urn(x, y, z, s = 1, color = 0xc3b9a9) {
    shapes.urn ??= lathe([[0.3, 0], [0.3, 0.08], [0.12, 0.16], [0.14, 0.26], [0.42, 0.5], [0.52, 0.8], [0.6, 0.86], [0.5, 0.88], [0, 0.84]], 10);
    add(shapes.urn, x, y, z, s, s, s, color);
  }
  function planter(x, y, z, s = 1) {
    shapes.tub ??= lathe([[0.34, 0], [0.42, 0.1], [0.55, 0.62], [0.62, 0.68], [0.62, 0.8], [0.52, 0.8], [0, 0.74]], 12);
    add(shapes.tub, x, y, z, s, s, s, 0xb9b0a2);
    bushes.push([x, y + 0.3 * s, z, 1.55 * s, 0x5d7d3c, true]);
    for (let i = 0; i < 9; i++) {
      const a = rand() * 6.28, r = (0.32 + rand() * 0.26) * s;
      add(BALL, x + Math.cos(a) * r, y + (0.86 + rand() * 0.14) * s, z + Math.sin(a) * r, 0.11, 0.1, 0.11, [0xe7c33d, 0xd86a86, 0xefe7da][i % 3]);
    }
  }
  // Robed figure about one unit tall.
  function statue(x, y, z, h, color, ry = 0, seated = false) {
    shapes.robe ??= lathe([[0.17, 0], [0.15, 0.12], [0.125, 0.4], [0.14, 0.58], [0.15, 0.74], [0.06, 0.82], [0, 0.83]], 9);
    const s = Math.sin(ry), c = Math.cos(ry), at = (a, b) => [x + a * c * h + b * s * h, z - a * s * h + b * c * h];
    if (seated) {
      add(shapes.robe, ...insert(at(0, -0.06), y + 0.28 * h), h * 1.1, h * 0.8, h, color, ry);
      add(BALL, ...insert(at(0, 0.12), y + 0.33 * h), h * 0.42, h * 0.24, h * 0.46, color, ry);
      for (const k of [-0.1, 0.1]) add(TUBE, ...insert(at(k, 0.3), y + 0.17 * h), h * 0.14, h * 0.36, h * 0.15, color, ry, 0.1);
      box(...insert(at(0, -0.1), y + 0.2 * h), h * 0.44, h * 0.4, h * 0.34, color, ry);
    } else add(shapes.robe, x, y, z, h * 1.05, h, h * 0.85, color, ry);
    const lift = seated ? 0.1 : 0;
    add(BALL, ...insert(at(0, seated ? -0.03 : 0.02), y + (0.9 + lift) * h), h * 0.13, h * 0.17, h * 0.15, color, ry);
    for (const k of [-1, 1])
      add(TUBE, ...insert(at(k * 0.16, 0.05), y + (0.6 + lift) * h), h * 0.075, h * 0.34, h * 0.08, color, ry, 0.45, k * 0.28);
  }
  function insert([a, b], y) { return [a, y, b]; }
  function pediment(f, c, w, y, rise, off, color = MARBLE) {
    const L = P(f, c - w / 2, off, y), R = P(f, c + w / 2, off, y), A = P(f, c, off, y + rise),
      back = (p) => { const n = f.normal(); return [p[0] - n[0] * 1.6, p[1], p[2] - n[1] * 1.6]; };
    // Facades run right to left when faced, so the far end comes first.
    face([R, L, A], 0xc4bfb3);
    face([L, back(L), back(A), A], color);
    face([A, back(A), back(R), R], color);
    const len = Math.hypot(w / 2, rise), tilt = Math.atan2(rise, w / 2), n = f.normal(), ry = Math.atan2(n[0], n[1]);
    for (const k of [-1, 1]) {
      const [x, z] = f.at(c + (k * w) / 4, off - 0.1);
      box(x, y + rise / 2 + 0.06, z, len + 0.3, Math.min(0.42, w * 0.05), 0.9, color, ry, 0, k * tilt);
    }
  }

  // The library ----------------------------------------------------------------
  function library() {
    const { west, east, north, south, front, a, b } = LIBRARY,
      eastN = straight([east, north], [east, a]), eastS = straight([east, b], [east, south]),
      face42 = straight([43.28, north], [east, north]), face40 = straight([east, south], [43.37, south]),
      rearS = straight([42.44, south], [42.44, 87.2]), rearN = straight([42.54, -9.08], [43.28, north]),
      stack = straight([west, 87.2], [west, -9.08]);
    const LEDGE = 5.7, SILL = 6.85, SPRING = 11.6, BAND = 12.4, CAP = 17.2, CORNICE = 20.1, TOP = 22.65;
    // Granite plinth, banded basement and the ledge the order stands on.
    function basement(f, u0, u1, bays, off = 0) {
      wall(f, u0, u1, 0, 3.35, "shaft", off + 0.12);
      mould(f, u0, u1, [[3.35, 0.2, off + 0.2]]);
      let u = u0;
      for (const [c, w, pair] of bays) {
        for (const k of pair ? [-1, 1] : [0]) {
          const at = c + k * w * 0.58, edge = pair && k < 0 ? c : pair ? c + w * 2 : at + w;
          opening(f, u, Math.min(u1, edge), 3.55, LEDGE, { c: at, w, sill: 3.68, head: 5.3, mat: "base", row: 2, off, deep: 0.45 });
          u = Math.min(u1, edge);
        }
      }
      wall(f, u, u1, 3.55, LEDGE, "base", off, 3.55);
      mould(f, u0, u1, [[LEDGE, 0.16, off + 0.14], [LEDGE + 0.16, 0.22, off + 0.32]]);
    }
    function crownwork(f, u0, u1, off = 0, parapet = true) {
      mould(f, u0, u1, [[CAP, 0.42, off + 0.04], [CAP + 0.42, 0.42, off + 0.1]]);
      wall(f, u0, u1, CAP + 0.84, CORNICE - 0.95, "shaft", off, CAP);
      mould(f, u0, u1, [[CORNICE - 0.95, 0.2, off + 0.2], [CORNICE - 0.42, 0.24, off + 1.05], [CORNICE - 0.18, 0.18, off + 1.25]], 0.6);
      wall(f, u0, u1, CORNICE - 0.75, CORNICE - 0.4, "shaft", off + 0.2, CAP);
      dentils(f, u0, u1, CORNICE - 0.57, off + 0.5);
      if (!parapet) return;
      wall(f, u0, u1, CORNICE, TOP, "shaft", off - 0.35, CAP);
      mould(f, u0, u1, [[TOP - 0.3, 0.3, off - 0.2]], 0.9);
    }
    // One arched window with its keystone, and the small window over it.
    function bay(f, u0, u1, c, w, off, twin = false) {
      opening(f, u0, u1, LEDGE + 0.38, BAND, { c, w, sill: SILL, head: SPRING, arch: true, mat: "shaft", row: 0, off, deep: 0.65, v0: 3.6 });
      on(f, c, off + 0.14, SPRING + 0.35, 0.62, 1.1, 0.5);
      add(BALL, ...insert(f.at(c, off + 0.4), SPRING + 0.45), 0.5, 0.62, 0.5, 0xcfcabe);
      const half = w / 2 + 0.25, n = 13;
      for (let i = 0; i < n; i++) {
        const t0 = (i / n) * Math.PI, t1 = ((i + 1) / n) * Math.PI, y = SPRING - w / 2,
          q = (t, r, o) => P(f, c - Math.cos(t) * r, off + o, y + Math.sin(t) * r);
        face([q(t1, w / 2, 0.1), q(t0, w / 2, 0.1), q(t0, half, 0.1), q(t1, half, 0.1)], 0xe3dfd5);
        face([q(t1, half, 0.1), q(t0, half, 0.1), q(t0, half, 0), q(t1, half, 0)], 0xe3dfd5);
      }
      mould(f, u0, u1, [[BAND, 0.55, off + 0.07]], 0.2, 0xcdc8bc);
      if (twin) {
        for (const k of [-1, 1])
          opening(f, k < 0 ? u0 : c, k < 0 ? c : u1, BAND + 0.55, CAP, { c: c + k * 0.72, w: 1.05, sill: 13.6, head: 15.8, mat: "shaft", row: 1, off, deep: 0.45, v0: 3.6 });
      } else
        opening(f, u0, u1, BAND + 0.55, CAP, { c, w: 1.75, sill: 13.6, head: 15.8, mat: "shaft", row: 1, off, deep: 0.45, v0: 3.6 });
      const wide = twin ? 3.1 : 2.3;
      mould(f, c - wide / 2, c + wide / 2, [[13.35, 0.2, off + 0.16], [16, 0.24, off + 0.16]], 0.1);
      for (const k of [-1, 1]) on(f, c + (k * wide) / 2, off + 0.05, 14.7, 0.24, 2.6, 0.14);
    }
    function rail(f, u0, u1, off) {
      balustrade(f.at(u0, off), f.at(u1, off), LEDGE + 0.36, MARBLE, { high: 0.86, gap: 0.3, ends: false });
    }
    // Corner pavilion: quoined piers, one window between two columns, a gable.
    function pavilion(f, u0, u1) {
      const c = (u0 + u1) / 2;
      bay(f, u0 + 2.6, u1 - 2.6, c, 2.5, -0.55);
      for (const [p, q] of [[u0, u0 + 2.6], [u1 - 2.6, u1]]) {
        wall(f, p, q, LEDGE + 0.38, CAP, "base", 0, 3.6);
        const e = p === u0 ? q : p, A = P(f, e, 0, LEDGE), B = P(f, e, -0.6, LEDGE), up = (v) => [v[0], CAP, v[2]],
          [l, r] = p === u0 ? [A, B] : [B, A];
        put("shaft", [r, up(r), up(l), l].reverse(), [[0, 0], [0, 3], [0.15, 3], [0.15, 0]]);
        put("shaft", [r, up(r), up(l), l], [[0, 0], [0, 3], [0.15, 3], [0.15, 0]]);
      }
      for (const k of [-1, 1]) {
        on(f, c + k * 2.35, 0, 6.35, 1.6, 0.6, 1.5);
        column(f, c + k * 2.35, 0.1, 6.6, CAP);
      }
      rail(f, c - 1.6, c + 1.6, -0.25);
      crownwork(f, u0, u1, 0.1);
      pediment(f, c, Math.min(u1 - u0 - 0.6, 9.6), CORNICE, 2.5, 1.2);
      for (let i = -3; i <= 3; i++)
        add(BALL, ...insert(f.at(c + i * 0.95, 1.25), CORNICE + 0.55 + (3 - Math.abs(i)) * 0.24), 0.8, 0.9 + (3 - Math.abs(i)) * 0.3, 0.4, 0xd5d0c5);
    }
    // Fifth Avenue wings, measured from the portico outward.
    for (const [f, away] of [[eastN, (t) => eastN.len - t], [eastS, (t) => t]]) {
      const len = f.len, order = (p, q) => (away(p) < away(q) ? [away(p), away(q)] : [away(q), away(p)]),
        turn = 31.4, bays = [0, 1, 2, 3, 4].map((k) => 9.72 + 4.55 * k);
      const mid = bays.map((t) => [away(t), 1.5]).sort((p, q) => p[0] - q[0]);
      const [w0, w1] = order(6.6, turn);
      basement(f, ...order(0, 6.6), []);
      basement(f, w0, w1, mid, 0);
      basement(f, ...order(turn, len), [[away((turn + len) / 2), 1.5]]);
      for (const t of bays) {
        const [p, q] = order(t - 2.275, t + 2.275);
        bay(f, p, q, away(t), 2.55, -0.75);
        rail(f, away(t) - 1.45, away(t) + 1.45, -0.3);
      }
      wall(f, ...order(bays[4] + 2.275, turn), LEDGE + 0.3, CAP, "shaft", -0.75, 3.6);
      wall(f, ...order(6.6, bays[0] - 2.275), LEDGE + 0.3, CAP, "shaft", -0.75, 3.6);
      // Side of the recessed colonnade.
      for (const t of [6.6, turn]) {
        const A = P(f, away(t), 0, LEDGE), B = P(f, away(t), -0.8, LEDGE), up = (v) => [v[0], CAP, v[2]], uv = [[0, 0], [0, 3], [0.2, 3], [0.2, 0]];
        put("shaft", [A, up(A), up(B), B], uv);
        put("shaft", [B, up(B), up(A), A], uv);
      }
      for (let k = 0; k <= 5; k++) {
        const u = away(7.445 + 4.55 * k);
        on(f, u, -0.2, 6.35, 1.6, 0.6, 1.3);
        column(f, u, -0.25, 6.6, CAP);
      }
      crownwork(f, w0, w1, -0.05);
      pavilion(f, ...order(turn, len));
      // Fountain niche beside the portico.
      const c = away(3.3), [p, q] = order(0, 6.6);
      opening(f, p, q, LEDGE + 0.38, 13.4, { c, w: 3, sill: 5.8, head: 12.2, arch: true, mat: "base", row: 3, deep: 0.05, v0: 3.6 });
      wall(f, p, q, 13.4, CAP, "base", 0, 3.6);
      crownwork(f, p, q, 0);
      const [x, z] = f.at(c, 0.3);
      niches.push([f, c]);
      box(x + 0.5, 4.6, z, 2.6, 2.4, 3.6, MARBLE);
      statue(x + 0.35, 5.8, z, 3.6, 0xdedad0, Math.PI / 2, true);
      add(DISC, x + 1.7, 3.2, z, 3.4, 0.3, 3.4, MARBLE);
      add(DISC, x + 1.7, TERRACE + 0.5, z, 5.6, 1, 5.6, 0xbdb5a8);
      add(DISC, x + 1.7, TERRACE + 1.02, z, 5, 0.03, 5, 0x5c7472);
    }
    // 42nd and 40th Street fronts: eleven bays, flat piers, paired windows.
    for (const [f, bump] of [[face42, true], [face40, false]]) {
      const len = f.len, c0 = f === face42 ? 84.07 - 43.28 : 124.71 - 84.07, half = 5.85;
      for (const [p, q, n] of [[0, c0 - half, 5], [c0 + half, len, 5]]) {
        const w = (q - p) / n, mid = Array.from({ length: n }, (_, i) => p + (i + 0.5) * w);
        basement(f, p, q, mid.map((c) => [c, 1.15, true]));
        for (const c of mid) {
          bay(f, c - w / 2, c + w / 2, c, 2.7, -0.4, true);
          rail(f, c - 1.7, c + 1.7, -0.1);
        }
        for (let i = 0; i <= n; i++) {
          const u = Math.min(q - 1.05, Math.max(p + 1.05, p + i * w));
          on(f, u, -0.18, (LEDGE + 0.38 + CAP) / 2, 2.1, CAP - LEDGE - 0.38, 0.5, 0xe0dcd2);
        }
        crownwork(f, p, q, 0);
      }
      const off = bump ? 0.66 : 0.3;
      wall(f, c0 - half, c0 + half, 0, LEDGE, "base", off, 3.6);
      for (const k of [-1, 1]) {
        const e = c0 + k * half, A = P(f, e, off, 0), B = P(f, e, -0.5, 0), up = (v) => [v[0], CAP, v[2]];
        for (const [l, r] of [[A, B], [B, A]]) put("shaft", [l, up(l), up(r), r], [[0, 0], [0, 4.8], [0.3, 4.8], [0.3, 0]]);
        column(f, c0 + k * 3.3, off + 0.05, 6.6, CAP);
      }
      mould(f, c0 - half, c0 + half, [[LEDGE, 0.38, off + 0.3]]);
      bay(f, c0 - half, c0 + half, c0, 2.9, off - 0.5, true);
      crownwork(f, c0 - half, c0 + half, off);
      pediment(f, c0, 11, CORNICE, 2.6, off + 1.15);
      // Street door under its own small gable, with two lanterns.
      const y = TERRACE;
      on(f, c0, off + 0.12, y + 1.75, 2.9, 3.5, 0.5);
      on(f, c0, off + 0.34, y + 1.45, 1.9, 2.9, 0.12, BRONZE);
      for (const k of [-0.48, 0.48]) for (const h of [0.75, 1.95]) on(f, c0 + k, off + 0.41, y + h, 0.62, 0.95, 0.05, 0x4c4538);
      pediment(f, c0, 3.8, y + 3.5, 0.8, off + 0.9);
      for (const k of [-2.3, 2.3]) glow.add(BALL, ...insert(f.at(c0 + k, off + 0.5), y + 2.7), 0.36, 0.5, 0.36, 0xffd9a0);
    }
    // Rear corners.
    for (const f of [rearS, rearN]) {
      basement(f, 0, f.len, [[f.len / 2, 1.5]]);
      pavilion(f, 0, f.len);
    }

    // Seven floors of stacks behind the park front: 27 full-height slits.
    const Y = { foot: 5.2, slit: 17.2, frieze: 18, sill: 21.7, head: 26.4, cornice: 30.2, ridge: 38.2 };
    const s0 = 87.2 - 76.83, s1 = 87.2 - 1.23, pitch = (s1 - s0) / 27;
    for (let i = 0; i < 27; i++) {
      const u = s0 + i * pitch, c = u + pitch / 2, blocked = Math.abs(c - (87.2 - AXIS)) < 4.2;
      wall(f0(), u, c - 0.45, 0, Y.foot, "base", 0.12, 0);
      wall(f0(), c + 0.45, u + pitch, 0, Y.foot, "base", 0.12, 0);
      opening(stack, u, u + pitch, blocked ? 9.5 : 2.4, Y.frieze, { c, w: 0.9, sill: blocked ? 13.6 : 2.5, head: Y.slit, mat: "shaft", row: 3, off: 0, deep: 0.55, v0: 0 });
      if (blocked) wall(stack, u, u + pitch, 0, 9.5, "shaft");
      else for (const k of [-1, 1]) {
        const A = P(stack, c + k * 0.45, 0.12, 1), B = P(stack, c + k * 0.45, 0, 1), up = (v) => [v[0], Y.foot, v[2]];
        put("plain", k < 0 ? [B, up(B), up(A), A] : [A, up(A), up(B), B], [[0, 0], [0, 1], [1, 1], [1, 0]]);
      }
    }
    function f0() { return stack; }
    mould(stack, s0, s1, [[Y.foot, 0.22, 0.2]], 0.1);
    for (const [p, q] of [[0, s0], [s1, stack.len]]) {
      wall(stack, p, q, 0, Y.frieze, "base", 0.3, 0);
      opening(stack, p, q, Y.frieze, Y.cornice, { c: (p + q) / 2, w: 0.9, sill: 23, head: 25, mat: "base", row: 1, off: 0.3, deep: 0.4, v0: 0 });
      mould(stack, p, q, [[Y.frieze + 2.1, 0.35, 0.75]]);
    }
    wall(stack, s0, s1, Y.frieze, Y.frieze + 2.1, "leaf", 0.05);
    mould(stack, s0, s1, [[Y.frieze - 0.12, 0.24, 0.25], [Y.frieze + 2.1, 0.35, 0.55]]);
    const high = [
      [stack, s0, s1, 0],
      [straight([66.4, -9.08], [66.4, 87.2]), s1 - 75.6 + 0.0, s1, 0],
    ];
    for (const [f, p, q] of high) {
      const w = (q - p) / 9;
      for (let i = 0; i < 9; i++) {
        const c = p + (i + 0.5) * w;
        opening(f, c - w / 2, c + w / 2, Y.frieze + 2.45, Y.cornice - 1, { c, w: 4.4, sill: Y.sill, head: Y.head, arch: true, mat: "shaft", row: 0, off: 0, deep: 0.8, v0: 0 });
        // Long and short voussoirs round the head.
        for (let k = 0; k <= 12; k++) {
          const t = (k / 12) * Math.PI, r = 2.2 + (k % 2 ? 0.62 : 0.45), [x, z] = f.at(c - Math.cos(t) * r, 0.05), n = f.normal();
          add(BOX, x, Y.head - 2.2 + Math.sin(t) * r, z, 0.46, k % 2 ? 1.1 : 0.8, 0.26, 0xe2ded4, Math.atan2(n[0], n[1]), 0, Math.PI / 2 - t);
        }
        if (f !== stack || i === 8) continue;
        const d = c + w / 2;
        on(f, d, 0.04, 22.3, 1, 1.8, 0.14, 0x2b2c2b);
        mould(f, d - 0.85, d + 0.85, [[21, 0.2, 0.75], [23.3, 0.2, 0.35]], 0.1);
        balustrade(f.at(d - 0.8, 0.65), f.at(d + 0.8, 0.65), 21.1, MARBLE, { high: 0.7, gap: 0.27, ends: false });
        pediment(f, d, 1.9, 23.5, 0.45, 0.35);
      }
    }
    const reading = [[west, 87.2], [west, -9.08], [66.4, -9.08], [66.4, 87.2]].map((p, i, all) => straight(p, all[(i + 1) % 4]));
    reading.forEach((f, i) => {
      if (i % 2) wall(f, 0, f.len, CORNICE, Y.cornice, "shaft", 0, 0);
      if (i === 2) for (const [p, q] of [[0, high[1][1]], [high[1][2], f.len]]) wall(f, p, q, CORNICE, Y.cornice, "shaft", 0, 0);
      wall(f, 0, f.len, Y.cornice - 1, Y.cornice - 0.6, "shaft", 0.05, 0);
      mould(f, 0, f.len, [[Y.cornice - 1.15, 0.2, 0.25], [Y.cornice - 0.35, 0.22, 1.05], [Y.cornice - 0.13, 0.18, 1.25]], 0.6);
      dentils(f, 0, f.len, Y.cornice - 0.6, 0.5, 0.42, 0.95);
    });
    // Hipped roof of the reading room and the gable over the catalogue room.
    const e = 1.2, x0 = west - e, x1 = 66.4 + e, z0 = -9.08 - e, z1 = 87.2 + e, xm = (x0 + x1) / 2, hip = xm - x0, y = Y.cornice + 0.05,
      A = [xm, Y.ridge, z0 + hip], B = [xm, Y.ridge, z1 - hip];
    const tile = 0x8a7b68;
    face([[x0, y, z0], [x0, y, z1], B, A], tile);
    face([[x1, y, z1], [x1, y, z0], A, B], tile);
    face([[x1, y, z0], [x0, y, z0], A], tile);
    face([[x0, y, z1], [x1, y, z1], B], tile);
    const g0 = AXIS - 11.8, g1 = AXIS + 11.8, gable = straight([112.5, g0], [112.5, g1]);
    for (const [p, q] of [[[66.4, g0], [112.5, g0]], [[112.5, g1], [66.4, g1]]]) {
      const f = straight(p, q);
      wall(f, 0, f.len, CORNICE, 30.6, "shaft");
      mould(f, 0, f.len, [[30.3, 0.4, 0.5]]);
      for (let i = 0; i < 6; i++) {
        on(f, 5 + i * 7.2, 0.03, 26.2, 3.2, 4, 0.1, 0x343b3f);
        on(f, 5 + i * 7.2, 0.08, 26.2, 0.14, 4, 0.1);
      }
    }
    wall(gable, 0, gable.len, CORNICE, 30.6, "shaft");
    pediment(gable, gable.len / 2, gable.len + 1, 30.6, 5.6, 0.3);
    face([[66, 30.7, g0 - 0.6], [66, 36.25, AXIS], [112.8, 36.25, AXIS], [112.8, 30.7, g0 - 0.6]].reverse().map((p) => p), tile);
    face([[66, 30.7, g1 + 0.6], [66, 36.25, AXIS], [112.8, 36.25, AXIS], [112.8, 30.7, g1 + 0.6]], tile);
    face([[66, 30.7, g0 - 0.6], [66, 36.25, AXIS], [112.8, 36.25, AXIS], [112.8, 30.7, g0 - 0.6]], tile);
    // Low roofs around it, with the skylights over the two courts.
    const flat = CORNICE + 1.3;
    face([[43, flat, north + 0.2], [43, flat, south - 0.2], [east - 0.2, flat, south - 0.2], [east - 0.2, flat, north + 0.2]], 0x8f897e);
    for (const c of [7, 70.5]) {
      for (const k of [-1, 1]) {
        const p = [[76, flat + 0.4, c + k * 9], [104, flat + 0.4, c + k * 9], [104, flat + 3.4, c], [76, flat + 3.4, c]];
        face(k > 0 ? p : p.reverse(), 0x5e7176);
      }
      box(90, flat + 0.2, c, 29, 0.5, 19, 0xa9a398);
    }

    // The portico: three arches 4.3 m wide behind six columns.
    const wallAt = front - 1.2, f = straight([wallAt, a], [wallAt, b]), len = f.len, mid = len / 2,
      arches = [mid - 7.5, mid, mid + 7.5], out = 0.75, pCap = 17.2, attic = 25, room = 5.2;
    wall(f, 0, len, 0, HALL, "shaft");
    for (let i = 0; i < 3; i++) {
      const u0 = [0, mid - 3.7, mid + 3.7][i], u1 = [mid - 3.7, mid + 3.7, len][i], c = arches[i], w = i === 1 ? 4 : 4.3, head = 14.6;
      arch(f, u0, u1, HALL, pCap, c, w, head, room);
      on(f, c, 0.18, head + 0.5, 0.8, 1.5, 0.6);
      add(BALL, ...insert(f.at(c, 0.5), head + 0.65), 0.65, 0.85, 0.6, 0xd2cdc1);
    }
    // Vestibule: warm light, bronze doors with gables, lit arches above.
    const inner = straight([wallAt - room, a + 1.4], [wallAt - room, b - 1.4]);
    for (let i = 0; i < 3; i++) {
      const c = inner.len / 2 + (i - 1) * 7.5, lit = 0xcfa877;
      glowFace([P(inner, c - 3.7, 0, HALL), P(inner, c + 3.7, 0, HALL), P(inner, c + 3.7, 0, 15.2), P(inner, c - 3.7, 0, 15.2)].reverse(), lit, 0.62);
      on(inner, c, 0.1, HALL + 2.1, 3, 4.2, 0.3, 0xeadcc4);
      on(inner, c, 0.28, HALL + 1.9, 2.1, 3.8, 0.14, 0x3a3024);
      for (const k of [-0.52, 0.52]) for (const h of [0.7, 1.9, 3.1]) on(inner, c + k, 0.37, HALL + h, 0.72, 0.95, 0.05, 0x6b5636);
      pediment(inner, c, 3.7, HALL + 4.2, 0.95, 0.6, 0xeadcc4);
      const R = 1.45, base = 11.2, pts = [P(inner, c + R, 0.05, HALL + 6), P(inner, c - R, 0.05, HALL + 6)];
      for (let k = 0; k <= 8; k++) pts.push(P(inner, c - Math.cos((k / 8) * Math.PI) * R, 0.05, base + Math.sin((k / 8) * Math.PI) * R));
      glowFace(pts, 0x2f3437, 1);
      for (const k of [-0.7, 0, 0.7]) on(inner, c + k, 0.08, HALL + 7.4, 0.09, 4.4, 0.06, BRONZE);
      for (const h of [6.9, 8.2]) on(inner, c, 0.08, HALL + h, 2.9, 0.09, 0.06, BRONZE);
      const [x, z] = inner.at(c, 2.6);
      box(x, 13, z, 0.05, 3.4, 0.05, BRONZE);
      glow.add(BALL, x, 11, z, 0.75, 1, 0.75, 0xffe0ad);
      add(DISC, x, 11.55, z, 0.95, 0.12, 0.95, BRONZE);
    }
    for (const [p, q, up] of [[0, len, 15.2], [0, len, HALL + 0.005]]) {
      const L = P(f, p, 0, up), R = P(f, q, 0, up), l = P(f, p, -room, up), r = P(f, q, -room, up);
      up > 10 ? glowFace([L, l, r, R].reverse(), 0xd9b98a, 0.45) : face([L, R, r, l], 0xa39a8c);
    }
    for (const u of [mid - 10.4, mid - 4.6, mid - 2.8, mid + 2.8, mid + 4.6, mid + 10.4]) {
      on(f, u, out, HALL + 0.85, 1.65, 1.7, 1.65);
      on(f, u, out, HALL + 0.12, 1.85, 0.24, 1.85);
      column(f, u, out, HALL + 1.7, pCap, 0.6, 18);
    }
    // Entablature returned over the columns, dentils, and the great attic.
    const F = straight([front, a], [front, b]);
    mould(F, 0, len, [[pCap, 0.5, 0.1], [pCap + 0.5, 0.4, 0.18]], 2.4);
    wall(F, 0, len, pCap + 0.9, CORNICE - 0.6, "shaft", 0.12);
    mould(F, 0, len, [[CORNICE - 0.65, 0.25, 0.35], [CORNICE - 0.05, 0.28, 1.35], [CORNICE + 0.23, 0.2, 1.6]], 1.6);
    dentils(F, 0, len, CORNICE - 0.22, 0.75, 0.42, 0.85);
    wall(F, 0, len, CORNICE + 0.4, attic - 0.5, "shaft", -0.9);
    mould(F, 0, len, [[CORNICE + 0.4, 0.35, -0.7], [attic - 0.5, 0.3, -0.55], [attic - 0.2, 0.2, -0.4]], 1.6);
    for (const u of [mid - 7.5, mid, mid + 7.5]) {
      const w = u === mid ? 4 : 4.4;
      on(F, u, -0.88, CORNICE + 2.45, w, 2.6, 0.12, 0xcfcabf);
      for (let k = 0; k < 4; k++) on(F, u, -0.82, CORNICE + 3.2 - k * 0.5, w * (0.72 - (k % 2) * 0.14), 0.13, 0.03, 0x9d978b);
    }
    [-10.4, -4.6, -2.8, 2.8, 4.6, 10.4].forEach((k, i) => {
      const [x, z] = F.at(mid + k, -0.35);
      box(x, CORNICE + 0.6, z, 1, 0.5, 1.1);
      statue(x, CORNICE + 0.85, z, 3.35, 0xe2ded4, Math.PI / 2 + (i % 2 ? 0.25 : -0.25));
    });
    for (const [u, back] of [[0, -1], [len, 1]]) {
      const s = back < 0 ? straight([112, a], [front, a]) : straight([front, b], [112, b]);
      const reach = s.len;
      const at = back < 0 ? [12.71, reach] : [0, reach - 12.71];
      wall(s, ...at, 0, LEDGE, "base", 0, 3.6);
      wall(s, ...at, LEDGE, CORNICE - 0.6, "base", 0, 3.6);
      mould(s, ...at, [[LEDGE, 0.38, 0.2], [CORNICE - 0.05, 0.4, 0.8]]);
      wall(s, ...(back < 0 ? [0, reach - 0.9] : [0.9, reach]), CORNICE, attic, "shaft", 0, 3.6);
    }
    const rearAttic = straight([112, b], [112, a]);
    wall(rearAttic, 0, len, CORNICE, attic, "shaft");
    face([[112, attic, a], [112, attic, b], [front - 0.8, attic, b], [front - 0.8, attic, a]], 0x9b958a);
    // Two plain banners on the flanking piers.
    for (const [k, color] of [[-12.6, 0x8c2f2a], [12.6, 0x2a3550]]) on(f, mid + k, 0.12, 12.2, 2.1, 6.6, 0.06, color);

    // Eighteen marble steps down to the terrace, between cheek walls.
    for (let i = 0; i < 18; i++) step(front + 1.4 + i * 0.36, HALL - i * 0.15, a + 1.2, b - 1.2, 0.36, 1);
    face([[wallAt - 0.1, HALL, a], [wallAt - 0.1, HALL, b], [front + 1.4, HALL, b], [front + 1.4, HALL, a]], 0xbdb6aa);
    for (const z of [a + 0.5, b - 0.5]) {
      box(front + 2.6, (TERRACE + HALL) / 2, z, 5.6, HALL - TERRACE + 0.6, 1.5, MARBLE);
      box(front + 6.6, TERRACE + 0.75, z, 2.6, 1.5, 1.5, MARBLE);
      urn(front + 4.4, HALL + 0.3, z, 1.5, 0xc9c1b2);
    }
  }
  // One tread and riser of a flight that climbs away from +u.
  function step(u, y, v0, v1, run, way, color = 0xc4bdb0) {
    const a = u, b = u + run * way, [p, q] = way > 0 ? [v0, v1] : [v1, v0];
    face([[a, y, p], [a, y, q], [b, y, q], [b, y, p]], color);
    face([[b, y - 0.151, p], [b, y, p], [b, y, q], [b, y - 0.151, q]].reverse(), 0x9d968a);
  }
  function glowFace(points, color, level) {
    glow.face(points, new T.Color(color).multiplyScalar(level));
  }
  // An open arch: the wall bay around it plus its deep barrel.
  function arch(f, u0, u1, y0, y1, c, w, head, deep) {
    const r = w / 2, spring = head - r, n = 16, uv = (u, y) => [-u / 4, y / 3.6];
    wall(f, u0, c - r, y0, y1, "shaft");
    wall(f, c + r, u1, y0, y1, "shaft");
    for (let i = 0; i < n; i++) {
      const p = c - Math.cos((i / n) * Math.PI) * r, q = c - Math.cos(((i + 1) / n) * Math.PI) * r,
        hp = spring + Math.sin((i / n) * Math.PI) * r, hq = spring + Math.sin(((i + 1) / n) * Math.PI) * r;
      put("shaft", [P(f, p, 0, hp), P(f, p, 0, y1), P(f, q, 0, y1), P(f, q, 0, hq)], [uv(p, hp), uv(p, y1), uv(q, y1), uv(q, hq)]);
      put("shaft", [P(f, p, -1.6, hp), P(f, p, 0, hp), P(f, q, 0, hq), P(f, q, -1.6, hq)], [[0, 0], [0.4, 0], [0.4, 0.2], [0, 0.2]]);
      const R = r + 0.42, k = (t, s, o) => P(f, c - Math.cos((t / n) * Math.PI) * s, o, spring + Math.sin((t / n) * Math.PI) * s);
      face([k(i + 1, r, 0.12), k(i, r, 0.12), k(i, R, 0.12), k(i + 1, R, 0.12)], 0xe3dfd5);
      face([k(i + 1, R, 0.12), k(i, R, 0.12), k(i, R, 0), k(i + 1, R, 0)], 0xe3dfd5);
    }
    put("shaft", [P(f, c - r, 0, y0), P(f, c - r, 0, spring), P(f, c - r, -1.6, spring), P(f, c - r, -1.6, y0)], [[0, 0], [0, 2], [0.4, 2], [0.4, 0]]);
    put("shaft", [P(f, c + r, -1.6, y0), P(f, c + r, -1.6, spring), P(f, c + r, 0, spring), P(f, c + r, 0, y0)], [[0, 0], [0, 2], [0.4, 2], [0.4, 0]]);
  }

  // Terraces, lawn, paths and steps --------------------------------------------
  function grounds() {
    // A raised level: its top, and a retaining wall round every edge.
    function level(ring, y, mat, scale, holes = [], skirt = true) {
      const flat = [ring, ...holes].flat(),
        tris = T.ShapeUtils.triangulateShape(ring.map(([x, z]) => new T.Vector2(x, z)), holes.map((h) => h.map(([x, z]) => new T.Vector2(x, z))));
      const at = ([x, z]) => [x, y, z];
      for (const t of tris) {
        let [p, q, r] = t.map((i) => flat[i]);
        if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0) [q, r] = [r, q];
        const uv = ([x, z]) => [x / scale, z / scale];
        put(mat, [at(p), at(q), at(r), at(r)], [uv(p), uv(q), uv(r), uv(r)]);
      }
      if (!skirt) return;
      const area = ring.reduce((s, [x, z], i) => { const [u, w] = ring[(i + 1) % ring.length]; return s + x * w - u * z; }, 0);
      ring.forEach((p, i) => {
        let q = ring[(i + 1) % ring.length];
        if (area > 0) [p, q] = [q, p];
        // Anticlockwise from above, so the wall faces out.
        face([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], y, q[1]], [p[0], y, p[1]]], GRANITE);
      });
    }
    // Openings cut into a terrace edge for a flight of steps.
    const notch = (a, b, cuts) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n = [d[1], -d[0]],
        out = [a];
      for (const [s, w, deep] of cuts)
        for (const [t, o] of [[s - w / 2, 0], [s - w / 2, deep], [s + w / 2, deep], [s + w / 2, 0]])
          out.push([a[0] + d[0] * t - n[0] * o, a[1] + d[1] * t - n[1] * o]);
      return out;
    };
    // Steps filling a notch, from the edge up and in.
    function flight(x, z, dx, dz, w, risers, top, run = 0.36, color = 0xada598) {
      const ry = Math.atan2(dx, dz);
      for (let i = 0; i < risers; i++) {
        const y = top - i * 0.15, o = (risers - 1 - i) * run + 0;
        const s = o + run / 2;
        box(x + dx * s, y - 0.15 + 0.075 - 0.0, z + dz * s, w, 0.15, run, color, ry);
        if (i < risers - 1) box(x + dx * (s), (y - 0.15) / 2, z + dz * s, w, y - 0.15, run - 0.02, 0x8f887d, ry);
      }
      for (const k of w > 6 ? [-1, 0, 1] : [-1, 1]) {
        const px = x + dz * k * (w / 2 - 0.25), pz = z - dx * k * (w / 2 - 0.25), reach = risers * run;
        for (const o of [0.1, reach - 0.1]) box(px + dx * o, (o * top) / reach + 0.45, pz + dz * o, 0.05, 0.95, 0.05, BLACK);
        box(px + (dx * reach) / 2, top / 2 + 0.95, pz + (dz * reach) / 2, 0.06, 0.06, Math.hypot(reach, top), 0x4a4034, ry, -Math.atan2(top, reach));
      }
    }
    const W = -127.6, EDGE = 17.5, N = -29.2, S = 109.8, r7 = 7 * 0.36, r13 = 13 * 0.36, r6 = 6 * 0.36;
    // Park: clockwise from the north-west corner, the Sixth Avenue steps last.
    const cornerN = [-111.9, -12], cornerS = [-119.6, 100.6];
    const north = notch([cornerN[0], N], [EDGE, N], [[-96.4 - cornerN[0], 4.4, r7], [-61 - cornerN[0], 16.6, r7], [-5.9 - cornerN[0], 4.2, r7]]);
    const south = notch([EDGE, S], [cornerS[0], S], [[EDGE + 6, 4, r7], [EDGE + 96, 4.4, r7]]);
    const west = notch([W, cornerS[1]], [W, cornerN[1]], [[cornerS[1] - 37.6, 15.6, r7 + 1.2]]);
    const base = [...north, [EDGE, N], ...south, [cornerS[0], S], cornerS, ...west, [W, cornerN[1]], cornerN];
    // The great lawn, 91 m by 63 m, bitten by the fountain circle.
    const C = [-95, 40], R = 19.3, lawn = [[5, 13], [5, 76.4], [-86.3, 76.4]];
    for (let i = 0; i <= 18; i++) {
      const t = 1.108 - (i / 18) * 2.216;
      lawn.push([C[0] + Math.cos(t) * R, C[1] + Math.sin(t) * R]);
    }
    lawn.push([-86.3, 13]);
    level(base, PARK, "gravel", 1.6, [lawn]);
    level(lawn, PARK - 0.12, "lawn", 2.2, [], false);
    lawn.forEach((p, i) => {
      const q = lawn[(i + 1) % lawn.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      box((p[0] + q[0]) / 2, PARK - 0.04, (p[1] + q[1]) / 2, len + 0.1, 0.16, 0.22, 0xb5aea2, -Math.atan2(q[1] - p[1], q[0] - p[0]));
    });
    flight(-96.4, N, 0, 1, 4.4, 7, PARK);
    flight(-61, N, 0, 1, 16.6, 7, PARK);
    flight(-5.9, N, 0, 1, 4.2, 7, PARK);
    flight(11.5 - 0, S, 0, -1, 4, 7, PARK);
    flight(-78.5 - 0, S, 0, -1, 4.4, 7, PARK);
    // Sixth Avenue: four risers, a landing, three more.
    for (let i = 0; i < 7; i++) {
      const o = i * 0.36 + (i > 3 ? 1.2 : 0), run = i === 3 ? 1.56 : 0.36, y = 0.15 * (i + 1);
      box(W + o + run / 2, y / 2, 37.6, run, y, 15.6, 0xada598);
    }
    for (const z of [32.4, 37.6, 42.8]) {
      for (const [o, y] of [[0.1, 0.1], [1.5, 0.6], [2.8, 0.6], [3.7, 1.05]]) box(W + o, y + 0.45, z, 0.05, 0.9, 0.05, BLACK);
      box(W + 0.8, 0.8 + 0.42, z, 1.52, 0.06, 0.06, 0x4a4034, 0, 0, 0.34);
      box(W + 3.25, 0.82 + 0.86, z, 1.05, 0.06, 0.06, 0x4a4034, 0, 0, 0.46);
    }
    // Surveyed flagstone walks, laid a centimetre proud of the gravel.
    const y = PARK + 0.012, walk = (x0, x1, z0, z1) => strip(x0, x1, z0, z1, y, "flag", 6);
    walk(-111.9, 6.9, -14.8, -10.6);
    walk(-111.9, 6.9, -0.3, 3.9);
    walk(-98.3, -8, 90.2, 94.6);
    walk(-8, -3.8, 76.4, S - r7);
    walk(-98.3, -93.7, 57.6, S - r7);
    walk(-111.9, -107.5, -29 + 0, 27);
    walk(-97.8, -93.8, N + r7, 23);
    for (const x of [-68, -33.8]) for (const [p, q] of [[-10.6, -0.3], [80.4, 90.2]]) walk(x - 2, x + 2, p, q);
    walk(-69.3, -52.7, N + r7, -14.8);
    walk(-7.8, -3.8, N + r7, -0.3);
    walk(W + r7 + 1.2, -113.6, 30, 45.4);
    const ring = (r0, r1, a0, a1, n) => {
      for (let i = 0; i < n; i++) {
        const p = (r, t) => [C[0] + Math.cos(t) * r, y + 0.004, C[1] + Math.sin(t) * r], s = a0 + ((a1 - a0) * i) / n, e = a0 + ((a1 - a0) * (i + 1)) / n,
          q = [p(r0, s), p(r0, e), p(r1, e), p(r1, s)];
        put("flag", q, q.map((v) => [v[0] / 6, v[2] / 6]));
      }
    };
    ring(6.6, R - 0.1, 0, 6.2832, 48);
    // Planting beds along both sides of the lawn.
    for (const [z0, z1] of [[4.2, 7.9], [80.6, 83.4]]) {
      strip(-91, -1.6, z0, z1, PARK + 0.05, "gravel", 0.7);
      for (let x = -90; x < -2; x += 1.9)
        for (const k of [0.28, 0.72]) {
          if (z0 > 50 && Math.abs(x + 48.3) < 5) continue;
          bushes.push([x + rand() * 0.9, PARK - 0.35, z0 + (z1 - z0) * k + rand() * 0.5, 1.5 + rand() * 1.1, [0x5f8a3e, 0x7c9a4c, 0x47702f, 0x8a9f5e][Math.floor(rand() * 4)], true]);
          if (rand() < 0.4) add(BALL, x + rand(), PARK + 0.55 + rand() * 0.25, z0 + (z1 - z0) * k, 0.28, 0.24, 0.28, [0xd9718e, 0xe9dfd0, 0xb55a86][Math.floor(rand() * 3)]);
        }
    }
    for (const z of [4, 83.8])
      for (const [p, q] of [[-90, -70.4], [-65.6, -55], [-41.5, -36.2], [-31.4, -9]]) {
        balustrade([p, z], [q, z], PARK, GRANITE, { gap: 0.44 });
        for (const x of [p, q]) urn(x, PARK + 0.95, z, 0.85);
      }

    // Library terrace, 0.9 m above the park, wrapping all four sides.
    const E = 147, [z0, z1] = [LIBRARY.a - 2, LIBRARY.b + 2];
    const upper = [
      ...notch([EDGE, N], [E, N], [[111.4, 6.4, r13]]),
      [E, N], ...notch([E, S], [EDGE, S], [[18, 6.4, r13]]),
      ...notch([EDGE, S], [EDGE, N], [[S - 92.4, 4.4, r6], [S - 38.6, 17, r6], [S + 12.7, 4.4, r6]]),
    ];
    // The building stands in it, so only a ring of paving is needed.
    const { west: bw, east: be, north: bn, south: bs, front: bf, a, b } = LIBRARY;
    level(upper, TERRACE, "flag", 6, [[[bw + 0.5, bn + 0.4], [bw + 0.5, bs - 0.4], [be - 0.4, bs - 0.4], [be - 0.4, b], [bf - 1.6, b], [bf - 1.6, a], [be - 0.4, a], [be - 0.4, bn + 0.4]]]);
    flight(EDGE + 111.4, N, 0, 1, 6.4, 13, TERRACE);
    flight(E - 18, S, 0, -1, 6.4, 13, TERRACE);
    for (const [z, w] of [[92.4, 4.4], [38.6, 17], [-12.7, 4.4]]) {
      for (let i = 0; i < 6; i++) box(EDGE + i * 0.36 + 0.18, PARK + 0.075 * (i + 1), z, 0.36, 0.15 * (i + 1), w, 0xada598);
    }
    // Granite balustrades on its edges.
    const run = (p, q) => balustrade(p, q, TERRACE);
    run([EDGE + 0.3, N + 0.3], [EDGE + 108, N + 0.3]);
    run([EDGE + 114.8, N + 0.3], [E - 0.3, N + 0.3]);
    run([E - 0.3, N + 0.3], [E - 0.3, z0]);
    run([E - 0.3, z1], [E - 0.3, S - 0.3]);
    run([E - 0.3, S - 0.3], [E - 14.6, S - 0.3]);
    run([E - 21.4, S - 0.3], [EDGE + 0.3, S - 0.3]);
    for (const [p, q] of [[S - 0.3, 94.8], [90, 47.4], [29.8, -10.4], [-15, N + 0.3]]) run([EDGE + 0.3, p], [EDGE + 0.3, q]);
    for (const z of [47.4, 29.8]) urn(EDGE + 0.3, TERRACE + 0.95, z, 1.3);
    for (const [x, z] of [[EDGE + 108, N], [EDGE + 114.8, N], [E - 14.6, S], [E - 21.4, S], [E - 0.3, N], [E - 0.3, S]]) urn(x, TERRACE + 0.98, z + (z < 0 ? 0.3 : -0.3), 1.25);

    // Fifth Avenue: a low landing, thirteen risers in two flights, and lions.
    const L0 = 17.6, L1 = 59.6;
    strip(E, 152.9, L0, L1, 0.75, "flag", 6);
    for (let i = 0; i < 5; i++) step(152.9 + i * 0.36, 0.75 - i * 0.15, L0, L1, 0.36, 1, 0xb3aca0);
    for (let i = 0; i < 8; i++) step(E + i * 0.36, TERRACE - i * 0.15, z0 + 1.7, z1 - 1.7, 0.36, 1, 0xb3aca0);
    for (const z of [z0, z1]) {
      box(148.6, 1.7, z, 4.4, 1.95, 2.1, 0xc6b9ab);
      box(148.6, 2.75, z, 4.7, 0.24, 2.4, 0xcdc1b4);
      box(148.6, 0.95, z, 4.8, 0.4, 2.5, 0xc6b9ab);
      lion(148.5, 2.87, z);
    }
    for (const z of [L0, L1]) {
      box(153.9, 0.85, z, 1.5, 1.7, 1.2, GRANITE);
      box(153.9, 1.75, z, 1.7, 0.16, 1.4, GRANITE);
      box(150, 0.55, z, 6.4, 1.1, 0.5, GRANITE);
    }
    // Clipped box and tulips below the balustrade.
    for (const [p, q] of [[N, L0], [L1, S]]) {
      strip(E, 154.5, p, q, 0.3, "lawn", 2.2);
      box(154.6, 0.2, (p + q) / 2, 0.3, 0.4, q - p, GRANITE);
      for (const z of [p, q]) box(150.8, 0.2, z, 7.6, 0.4, 0.3, GRANITE);
      for (let z = p + 1.2; z < q - 1; z += 1.35) {
        bushes.push([148.6, 0.05, z, 1.85, 0x4c7431, true]);
        for (let k = 0; k < 3; k++) {
          const x = 151 + rand() * 1.8, w = z + rand() * 1.3;
          add(BALL, x, 0.66, w, 0.1, 0.15, 0.1, [0xe0503c, 0xf0a33a, 0xe8d9cf, 0xd2557a][Math.floor(rand() * 4)]);
          box(x, 0.45, w, 0.025, 0.36, 0.09, 0x4c7a34, rand() * 3);
        }
      }
    }
    // Iron fence and shrubs where the park meets the pavement.
    const fence = (p, q) => {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      put("fence", [[p[0], PARK, p[1]], [p[0], PARK + 1.1, p[1]], [q[0], PARK + 1.1, q[1]], [q[0], PARK, q[1]]], [[0, 0], [0, 1], [len, 1], [len, 0]]);
      const n = Math.floor(len / 2.4);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, dx = (q[1] - p[1]) / len, dz = -(q[0] - p[0]) / len;
        bushes.push([p[0] + (q[0] - p[0]) * t - dx * 1.2, PARK - 0.3, p[1] + (q[1] - p[1]) * t - dz * 1.2, 1.9 + rand() * 0.9, [0x446b2e, 0x5a7f3a, 0x3f6230][i % 3], true]);
      }
    };
    for (const [p, q] of [[-111.6, -98.8], [-94, -69.4], [-52.6, -8.1], [-3.7, EDGE]]) fence([p, N + 0.2], [q, N + 0.2]);
    for (const [p, q] of [[EDGE, 13.6], [9.4, -76.2], [-80.8, -119.4]]) fence([p, S - 0.2], [q, S - 0.2]);
    fence([W + 0.2, 100.4], [W + 0.2, 45.5]);
    fence([W + 0.2, 29.7], [W + 0.2, -11.8]);
    fence([W + 0.2, -11.8], [-111.7, -11.8]);
    fence([-111.7, -11.8], [-111.7, N + 0.2]);
    fence([-119.4, S - 0.2], [-119.4, 100.4]);
    fence([-119.4, 100.4], [W + 0.2, 100.4]);
  }
  function strip(x0, x1, z0, z1, y, mat, scale) {
    put(mat, [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([u, v]) => [u / scale, v / scale]));
  }
  // Recumbent lion looking down the steps to the avenue, about 3.3 m long.
  function lion(x, y, z) {
    const tone = 0xd9c8bb, m = 0xcbb8aa, b = (dx, dy, dz, w, h, d, c = tone, rz = 0, ry = 0) => add(BALL, x + dx, y + dy, z + dz, w, h, d, c, ry, 0, rz);
    box(x, y + 0.08, z, 3.5, 0.16, 1.5, tone);
    b(-0.35, 0.68, 0, 2.3, 0.98, 0.98);          // barrel
    b(-1.15, 0.66, 0, 1.15, 1.08, 1.18);         // haunches
    b(0.62, 0.95, 0, 1.12, 1.5, 1.05, tone, 0.35); // chest
    b(0.72, 1.5, 0, 1.02, 1.28, 1.16, m);        // mane
    b(0.6, 1.15, 0, 0.95, 1.2, 1.2, m, 0.3);
    b(1.08, 1.68, 0, 0.62, 0.66, 0.6);           // face
    b(1.36, 1.55, 0, 0.42, 0.34, 0.38);          // muzzle
    b(1.55, 1.62, 0, 0.1, 0.12, 0.16, 0x9f8c80);
    for (const k of [-1, 1]) {
      b(1.27, 1.78, k * 0.15, 0.1, 0.08, 0.1, 0x8e7b70);
      b(0.86, 2.02, k * 0.36, 0.2, 0.3, 0.22, m);
      b(1.2, 0.33, k * 0.38, 1.5, 0.36, 0.34);   // forelegs
      b(1.86, 0.29, k * 0.38, 0.42, 0.3, 0.4);
      b(-0.62, 0.34, k * 0.6, 1.1, 0.4, 0.34);   // hind paws
      b(-1.05, 0.62, k * 0.42, 0.95, 0.92, 0.42);
      for (let i = 0; i < 6; i++) {
        const t = i * 0.55 - 0.9;
        b(0.8 + Math.sin(i) * 0.12, 1.45 + Math.sin(t) * 0.52, k * (0.36 + Math.cos(t) * 0.18), 0.46, 0.42, 0.34, i % 2 ? m : tone);
      }
    }
    b(-1.65, 0.32, 0.45, 0.8, 0.18, 0.2, tone, 0, 0.8);
  }

  // Things that stand in the park ----------------------------------------------
  function park() {
    const { planes, locusts } = TREES, grown = [];
    // Tall clear plane trunks that fork early and lean for light.
    function trunk(x, y, z, h, d) {
      const bark = [0x8f8a72, 0xa39c80, 0x77705c], points = [[x, y - 0.1, z, d * 0.8]];
      const a = rand() * 6.28, lean = (0.02 + rand() * 0.04) * h;
      points.push([x + Math.cos(a) * lean * 0.12, y + 0.7, z + Math.sin(a) * lean * 0.12, d * 0.52]);
      points.push([x + Math.cos(a) * lean, y + h * 0.3, z + Math.sin(a) * lean, d * 0.4]);
      limb(points, 7, bark);
      const top = points[2];
      for (let i = 0; i < 4; i++) {
        const b = a + i * 1.57 + rand(), r = h * (0.09 + rand() * 0.05);
        limb([[top[0], top[1] - 0.2, top[2], d * 0.27], [top[0] + Math.cos(b) * r, y + h * 0.5, top[2] + Math.sin(b) * r, d * 0.17],
          [top[0] + Math.cos(b) * r * 1.8, y + h * (0.74 + rand() * 0.08), top[2] + Math.sin(b) * r * 1.8, d * 0.05]], 4, bark);
      }
    }
    function limb(points, sides, bark) {
      for (let i = 1; i < points.length; i++)
        for (let s = 0; s < sides; s++) {
          const at = ([x, y, z, r], k) => [x + Math.cos((k / sides) * 6.2832) * r, y, z + Math.sin((k / sides) * 6.2832) * r],
            p = points[i - 1], q = points[i];
          face([at(p, s + 1), at(p, s), at(q, s), at(q, s + 1)], bark[Math.floor(rand() * 3)]);
        }
    }
    const height = (x, z) => x > 17.5 ? TERRACE : (x < -111.9 && z < -12) || (x < -119.6 && z > 100.6) ? 0 : PARK;
    for (const [x, z, dbh] of planes) {
      const h = Math.min(26, 8.5 + dbh * 0.72), y = height(x, z);
      trunk(x, y, z, h, dbh * 0.0254);
      grown.push([x, y, z, h, [0x829a45, 0x8fa24c, 0x748f3f, 0x9aa652][Math.floor(rand() * 4)], true]);
    }
    for (const [x, z, dbh] of locusts) {
      const h = 7 + dbh * 0.55;
      trunk(x, TERRACE, z, h, dbh * 0.0254 + 0.05);
      grown.push([x, TERRACE, z, h, 0xa3b257, true]);
    }
    group.add(grove(grown, { cards: 104, size: 0.175, variants: 2 }));

    // Folding slatted chairs and round tables, drifting as people leave them.
    const chair = (() => {
      const b = batch(), g = 0x35614d;
      for (let i = 0; i < 4; i++) b.add(BOX, 0, 0.45, -0.15 + i * 0.1, 0.4, 0.015, 0.075, g);
      for (const y of [0.68, 0.8]) b.add(BOX, 0, y, -0.25, 0.4, 0.07, 0.015, g);
      for (const k of [-0.19, 0.19]) {
        b.face([[k, 0, 0.22], [k, 0, 0.26], [k, 0.84, -0.23], [k, 0.84, -0.27]], g);
        b.face([[k, 0.84, -0.27], [k, 0.84, -0.23], [k, 0, 0.26], [k, 0, 0.22]], g);
        b.face([[k, 0, -0.24], [k, 0, -0.2], [k, 0.45, 0.19], [k, 0.45, 0.15]], g);
        b.face([[k, 0.45, 0.15], [k, 0.45, 0.19], [k, 0, -0.2], [k, 0, -0.24]], g);
      }
      return b.geometry();
    })();
    const table = (() => {
      const b = batch(), g = 0x3b6a54;
      b.add(DISC, 0, 0.71, 0, 0.62, 0.025, 0.62, g);
      for (const a of [0, 2.09, 4.19]) b.add(BOX, Math.cos(a) * 0.12, 0.35, Math.sin(a) * 0.12, 0.03, 0.74, 0.03, 0x24443a, -a, 0, 0.38);
      return b.geometry();
    })();
    shapes.shade = lathe([[1.42, 0], [1.44, 0.2], [0.06, 0.78], [0, 0.84]], 8, false);
    function setting(x, z, y, seats, shade) {
      add(table, x, y, z);
      if (shade) {
        box(x, y + 1.3, z, 0.05, 2.6, 0.05, 0x6b5a45);
        box(x, y + 0.04, z, 0.6, 0.08, 0.6, 0x3a3c3e);
        add(shapes.shade, x, y + 2, z, 1, 1, 1, shade, 0.39);
      }
      const t = rand() * 6.28;
      for (let i = 0; i < seats; i++) {
        const a = t + (i * 6.283) / seats + rand() * 0.7, r = 0.72 + rand() * 0.45;
        add(chair, x + Math.sin(a) * r, y, z + Math.cos(a) * r, 1, 1, 1, 0xffffff, a + Math.PI + rand() * 0.9 - 0.45);
      }
    }
    for (let x = -88; x < 2; x += 3.7) {
      setting(x + rand(), 9.3 + rand() * 1.8, PARK, 2 + Math.floor(rand() * 2));
      setting(x + rand(), 77.8 + rand() * 1.4, PARK, 2 + Math.floor(rand() * 2));
    }
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283 + 0.1;
      if (Math.abs(a - 3.14) > 0.5) setting(-95 + Math.cos(a) * 12.6, 40 + Math.sin(a) * 12.6, PARK, 2, i % 3 ? 0 : 0x8a7d68);
    }
    const shade = 0x877b69;
    for (const [z0, z1] of [[-6, 18], [60, 92]])
      for (let z = z0; z < z1; z += 5.4) setting(135.3, z + 2, TERRACE, 3, shade), setting(142, z + 3.4, TERRACE, 3, z % 2 ? shade : 0);
    for (let z = 52; z < 84; z += 4) setting(22.4, z, TERRACE, 3, 0xd9d2c2);

    // Lamp standards with paired lanterns.
    function lamp(x, z, y, ry = 0) {
      shapes.post ??= lathe([[0.26, 0], [0.24, 0.3], [0.13, 0.55], [0.09, 0.9], [0.06, 3.3], [0.09, 3.4]], 8);
      add(shapes.post, x, y, z, 1, 1, 1, GREEN);
      box(x, y + 3.42, z, 0.95, 0.06, 0.06, GREEN, ry);
      for (const k of [-0.45, 0.45]) {
        const X = x + Math.cos(ry) * k, Z = z - Math.sin(ry) * k;
        glow.add(BALL, X, y + 3.72, Z, 0.32, 0.5, 0.32, 0xffd79c);
        add(shapes.cap ??= lathe([[0.25, 0], [0.12, 0.14], [0, 0.26]], 7), X, y + 3.9, Z, 1, 1, 1, GREEN);
      }
    }
    for (let x = -88; x < 8; x += 19) for (const z of [-15.6, 4, 95.4, 80]) if (Math.abs(x + 50) > 5 || z < 70) lamp(x, z, PARK);
    for (const [x, z] of [[131, 20], [131, 57.5], [143, -14], [143, 8], [143, 70], [143, 92], [24, 28], [24, 49]]) lamp(x, z, TERRACE, 1.57);
    // The 1911 bronze standards with one white globe, by the steps.
    for (const [x, z] of [[-126.4, 28.6], [-126.4, 46.6], [-70.6, -27.9], [-51.6, -27.9]]) {
      shapes.torch ??= lathe([[0.55, 0], [0.5, 0.4], [0.2, 0.7], [0.26, 1.3], [0.62, 1.5], [0.2, 1.7], [0.2, 2.2], [0.42, 2.35], [0.12, 2.5]], 10);
      add(shapes.torch, x, PARK, z, 1, 1.15, 1, 0x2f3f38);
      glow.add(BALL, x, PARK + 3.18, z, 0.55, 0.55, 0.55, 0xfff0d6);
    }
    for (const z of [29.2, 33.8, 41.4, 46]) planter(-122.4, PARK, z, 1.15);
    for (const [x, z] of [[-64, -25], [-58, -25], [-88, 24], [-88, 56], [10, 31], [10, 46]]) planter(x, PARK, z);

    // Lowell fountain: granite, 10 m across, with a raised upper bowl.
    {
      const x = -96, z = 39.1, stone = 0xa9958a;
      shapes.pool = lathe([[5.5, 0], [5.5, 0.15], [5, 0.15], [5, 0.3], [4.55, 0.32], [4.75, 0.72], [4.9, 0.8], [4.9, 0.95], [4.35, 0.95], [4.3, 0.5]], 32);
      add(shapes.pool, x, PARK, z, 1, 1, 1, stone);
      add(DISC, x, PARK + 0.74, z, 8.7, 0.02, 8.7, 0x3f5553);
      shapes.bowl = lathe([[0.85, 0.3], [0.8, 0.9], [0.45, 1.1], [0.42, 1.9], [0.7, 2.1], [2.05, 2.55], [2.15, 2.75], [1.95, 2.75], [0.5, 2.5], [0.3, 2.9], [0.12, 3.3], [0, 3.4]], 20);
      add(shapes.bowl, x, PARK, z, 1, 1, 1, stone);
      for (let i = 0; i < 40; i++) {
        // Thin falling sheets from the rim of the bowl.
        const a = (i / 40) * 6.283, c = Math.cos(a), s = Math.sin(a), w = 0.05 + rand() * 0.07, p = (r, y, k) => [x + c * r - s * k, PARK + y, z + s * r + c * k];
        for (const flip of [0, 1]) {
          const q = [p(2.17, 2.7, -w), p(2.17, 2.7, w), p(2.6, 0.75, w), p(2.6, 0.75, -w)];
          face(flip ? q.reverse() : q, 0xdfe6e4);
        }
      }
    }
    // Octagonal kiosks: green timber, lit hatches, a hipped copper cap.
    shapes.eight = lathe([[1, 0], [1, 1]], 8, false);
    shapes.hat = lathe([[1.22, 0], [1.24, 0.08], [0.42, 0.42], [0.42, 0.56], [0.5, 0.58], [0, 0.82]], 8, false);
    function kiosk(x, z, y, r, h = 2.9) {
      const t = 0.3927;
      add(shapes.eight, x, y, z, r, h, r, 0x24493a, t);
      add(shapes.eight, x, y, z, r * 1.03, 0.9, r * 1.03, 0x1a372c, t);
      add(shapes.hat, x, y + h, z, r * 1.05, 2.3, r * 1.05, 0x4c6a5c, t);
      for (let i = 0; i < 8; i++) {
        const a = i * 0.7854, X = x + Math.sin(a) * r * 0.935, Z = z + Math.cos(a) * r * 0.935;
        glow.add(BOX, X, y + 1.72, Z, r * 0.56, 1.15, 0.05, i % 3 ? 0xc99a5c : 0x5d4a33, a);
        box(X, y + 1.72, Z, 0.06, 1.2, 0.09, 0x1a372c, a);
        box(x + Math.sin(a) * r * 1.08, y + 1.06, z + Math.cos(a) * r * 1.08, r * 0.62, 0.06, 0.35, 0x9a8f7d, a);
      }
    }
    kiosk(-114.45, -24.9, 0, 3);
    kiosk(-121.75, -17.4, 0, 3);
    kiosk(-124.3, 106.1, 0, 2.75, 2.6);
    // Square reading-room and games huts.
    for (const [x, z] of [[-102.7, 14.5], [-102.8, 63.9]]) {
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(x + i * 1.9, PARK + 1.3, z + j * 1.9, 0.14, 2.6, 0.14, GREEN);
      box(x + 1.6, PARK + 0.95, z, 0.4, 1.9, 3.4, 0x6e5a41);
      for (let k = 0; k < 14; k++) box(x + 1.38, PARK + 1.5 - (k % 3) * 0.5, z - 1.5 + k * 0.23, 0.1, 0.3, 0.16, [0x9c3c32, 0x2f5876, 0xd1a03f, 0x5f7f4b][k % 4]);
      add(new T.ConeGeometry(0.7072, 1, 4).rotateY(Math.PI / 4), x, PARK + 3.2, z, 5, 1.3, 5, 0x55705f);
    }
    // Comfort station of 1911 and its twin on 40th Street, in granite.
    for (const [x, z, w, d, way] of [[9.4, -25.9, 5.7, 7.4, 1], [9.6, 105.3, 6, 7.4, -1]]) {
      const c = 0xb9b2a6;
      box(x, PARK + 1.95, z, w, 3.9, d, c);
      box(x, PARK + 0.25, z, w + 0.24, 0.5, d + 0.24, GRANITE);
      box(x, PARK + 3.75, z, w + 0.5, 0.22, d + 0.5, c);
      box(x, PARK + 4.15, z, w - 0.3, 0.5, d - 0.3, c);
      const front = z + way * (d / 2 + 0.03);
      box(x, PARK + 1.35, front, 1.9, 2.7, 0.1, 0xcac3b7);
      box(x, PARK + 1.2, front + way * 0.05, 1.2, 2.4, 0.1, 0x2a3a33);
      for (const k of [-1, 1]) {
        for (const s of [-1.9, 1.9]) box(x + k * (w / 2 + 0.01), PARK + 2.4, z + s, 0.06, 1.1, 0.8, 0x3a4543);
        glow.add(BALL, x + k * 1.35, PARK + 2.5, front + way * 0.2, 0.24, 0.34, 0.24, 0xffdca6);
      }
    }
    // Carousel on 40th Street: fourteen horses under a green tent.
    {
      const x = -48.3, z = 84.6;
      add(DISC, x, PARK + 0.12, z, 7.1, 0.24, 7.1, 0x7a5a3c);
      add(lathe([[3.7, 0], [3.75, 0.45], [2.2, 1.05], [0.3, 1.9], [0, 2]], 14, false), x, PARK + 3.1, z, 1, 1, 1, 0x3f6a53);
      add(TUBE, x, PARK + 1.8, z, 1.3, 3.4, 1.3, 0xe5d3a8);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283, r = i % 2 ? 2.9 : 2, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, y = PARK + 1 + (i % 3) * 0.16,
          ry = -a, tone = [0xf0e9dc, 0x6b452c, 0xc9b28e, 0x34302d][i % 4], at = (f) => [X - Math.sin(a) * f, Z + Math.cos(a) * f];
        add(TUBE, X, PARK + 1.7, Z, 0.05, 3.1, 0.05, 0xc99c45);
        add(BALL, X, y, Z, 0.34, 0.42, 0.95, tone, ry);
        add(BALL, ...insert(at(0.48), y + 0.32), 0.2, 0.6, 0.28, tone, ry, 0.5);
        add(BALL, ...insert(at(0.66), y + 0.55), 0.18, 0.22, 0.42, tone, ry, 0.5);
        for (const f of [-0.33, 0.35]) box(...insert(at(f), y - 0.38), 0.2, 0.5, 0.08, tone, ry, f);
        box(X, y + 0.2, Z, 0.36, 0.1, 0.36, [0xa8322d, 0x2d5c86, 0xd39a30][i % 3], ry);
        glow.add(BALL, x + Math.cos(a) * 3.66, PARK + 3.28, z + Math.sin(a) * 3.66, 0.12, 0.12, 0.12, 0xffe2ac);
      }
    }
    // Monuments: Bryant under his marble canopy, and two smaller figures.
    {
      const x = 37.4, z = AXIS, y = TERRACE, f = straight([34.6, z + 4.4], [34.6, z - 4.4]);
      box(x - 0.4, y + 0.3, z, 7, 0.6, 10, MARBLE);
      for (const k of [-1, 1]) {
        box(x, y + 3.6, z + k * 3.5, 4.4, 6, 1.4, MARBLE);
        for (const u of [-1.9]) {
          add(TUBE, x + u - 0.6, y + 3.3, z + k * 3.4, 0.62, 5.4, 0.62, 0xe3dfd5);
          box(x + u - 0.6, y + 0.8, z + k * 3.4, 0.9, 0.5, 0.9, MARBLE);
          box(x + u - 0.6, y + 6.1, z + k * 3.4, 0.9, 0.35, 0.9, MARBLE);
        }
        urn(x - 1.6, y + 0.9, z + k * 7.2, 2, 0xcfc8ba);
        box(x - 1.6, y + 0.45, z + k * 7.2, 1.7, 0.9, 1.7, MARBLE);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI, b = ((i + 1) / 12) * Math.PI, p = (t, r, o) => [x + o, y + 6 + Math.sin(t) * r, z - Math.cos(t) * r];
        face([p(b, 2.8, -2.2), p(b, 2.8, 2), p(a, 2.8, 2), p(a, 2.8, -2.2)], 0xbdb7ab);
        face([p(a, 2.8, -2.2), p(a, 3.6, -2.2), p(b, 3.6, -2.2), p(b, 2.8, -2.2)].reverse(), 0xe0dcd2);
        const top = y + 10.4, q = (t) => [x - 2.15, top, z - Math.cos(t) * 4.2];
        face([p(a, 3.6, -2.15), q(a), q(b), p(b, 3.6, -2.15)].reverse(), MARBLE);
      }
      box(x, y + 10.5, z, 4.8, 0.5, 9, MARBLE);
      box(x + 2, y + 4.8, z, 0.3, 9, 6.6, 0xb5afa3);
      for (const k of [-1, 1]) box(x, y + 8.4, z + k * 4.1, 4.3, 4, 0.3, MARBLE);
      box(x - 0.6, y + 1.5, z, 1.9, 1.9, 2.1, 0xc9c3b7);
      statue(x - 0.4, y + 2.45, z, 2.9, 0x35312a, -Math.PI / 2, true);
    }
    for (const [x, z, ry] of [[-60.8, -9, Math.PI], [-81.9, 96.4, 0]]) {
      box(x, PARK + 0.2, z, 2.6, 0.4, 2.6, GRANITE);
      box(x, PARK + 1.2, z, 1.3, 2, 1.3, 0xb5a79b);
      z < 0 ? statue(x, PARK + 2.2, z, 2.6, 0x3c4a40, ry) : add(BALL, x, PARK + 2.6, z, 0.6, 0.85, 0.65, 0x3a3730);
    }
    // The Grill: planted trellis walls, lit glass, umbrellas on its roof.
    {
      const x = 33, z = 71, h = 5.2, y = TERRACE;
      box(x, y + h / 2, z, 12.6, h, 28.6, 0x2c4a37);
      box(x, y + h + 0.1, z, 13.4, 0.2, 29.4, 0x3a5a45);
      glow.add(BOX, x - 6.33, y + 1.6, z, 0.04, 2.5, 26, 0xb98a50);
      for (let k = -13; k <= 13; k += 1.3) box(x - 6.4, y + h / 2, z + k, 0.12, h, 0.12, 0x1f3a2c);
      for (const q of [0.25, 2.95, 4.9]) box(x - 6.42, y + q, z, 0.14, 0.12, 28.6, 0x1f3a2c);
      for (let k = 0; k < 15; k++) bushes.push([x - 6.1, y + 2.7, z - 13.4 + k * 1.9, 2.1, 0x4a7530, true]);
      for (let k = 0; k < 7; k++) {
        add(shapes.shade, x - 2.6, y + h + 2, z - 12 + k * 4, 1.2, 1, 1.2, 0xe4dfd2, 0.39);
        box(x - 2.6, y + h + 1.2, z - 12 + k * 4, 0.06, 2.6, 0.06, 0x6b5a45);
      }
      // Cafe awnings north of the monument.
      for (const [cx, cz, w, d] of [[36.2, 6.6, 7.2, 11.2], [34.7, 19.7, 10, 6.6]]) {
        for (const i of [-1, 1]) for (const j of [-1, 1]) box(cx + (i * w) / 2, y + 1.3, cz + (j * d) / 2, 0.12, 2.6, 0.12, GREEN);
        const p = (i, j, q) => [cx + (i * w) / 2, y + q, cz + (j * d) / 2], top = [cx, y + 3.6, cz];
        const ring = [p(-1, -1, 2.6), p(-1, 1, 2.6), p(1, 1, 2.6), p(1, -1, 2.6)];
        ring.forEach((a, i) => { face([a, ring[(i + 1) % 4], top], 0x34604a); face([top, ring[(i + 1) % 4], a], 0x28493a); });
      }
      for (let k = 0; k < 4; k++) setting(34.8, 3 + k * 2.6, y, 3);
    }
    // Two subway stairs on the 42nd Street pavement.
    for (const [x, z, w] of [[126.2, -33.4, 6.4], [-100.4, -34.5, 4.4]]) {
      strip(x - w / 2, x + w / 2, z - 0.85, z + 0.85, 0.02, "metal", 1);
      for (let i = 0; i < 5; i++) box(x - w / 2 + 0.3 + i * 0.34, 0.03, z, 0.05, 0.03, 1.6, 0xb9a23c);
      for (const k of [-0.9, 0.9]) {
        for (const h of [0.15, 1.05]) box(x, h, z + k, w, 0.06, 0.06, 0x1f4a36);
        for (let i = 0; i <= w / 0.4; i++) box(x - w / 2 + i * 0.4, 0.6, z + k, 0.03, 0.95, 0.03, 0x1f4a36);
        box(x - w / 2, 1.3, z + k, 0.1, 2.6, 0.1, 0x1f4a36);
        glow.add(BALL, x - w / 2, 2.75, z + k, 0.4, 0.4, 0.4, 0x8dffb0);
      }
    }
    // Two flagpoles on ornate bronze bases.
    for (const z of [-23, 100]) {
      shapes.staff ??= lathe([[1.3, 0], [1.2, 0.5], [0.5, 1], [0.62, 1.8], [0.95, 2.1], [0.4, 2.5], [0.42, 3.2], [0.16, 3.6]], 12);
      add(DISC, 139.5, TERRACE + 0.35, z, 4.2, 0.7, 4.2, MARBLE);
      add(shapes.staff, 139.5, TERRACE + 0.7, z, 1, 1, 1, 0x35382f);
      add(TUBE, 139.5, TERRACE + 15, z, 0.22, 24, 0.22, 0xd8d4ca);
      add(BALL, 139.5, TERRACE + 27.1, z, 0.4, 0.4, 0.4, 0xc79c44);
      flag(139.6, TERRACE + 26.6, z);
    }
    group.add(greenery());
  }
  function flag(x, y, z) {
    const wave = (t) => Math.sin(t * 7) * 0.22 * t;
    for (let i = 0; i < 13; i++)
      for (let k = 0; k < 6; k++) {
        const a = k / 6, b = (k + 1) / 6, h = 2.6 / 13, y1 = y - i * h, p = (t, q) => [x + wave(t), q - t * 0.5, z + t * 4.6],
          color = i < 7 && k < 2.4 ? 0x2a3560 : i % 2 ? 0xe9e4da : 0x9c2b2f,
          q = [p(a, y1 - h), p(b, y1 - h), p(b, y1), p(a, y1)];
        face(q, color);
        face([...q].reverse(), color);
      }
  }
  // Shrubs share the tree leaves; one instanced draw.
  function greenery() {
    return grove(bushes, { cards: 30, size: 0.4, variants: 1 });
  }

  // The Grace Building -----------------------------------------------------------
  function grace() {
    const G = GRACE, FIRST = 14, ROWS = 46, FLOOR = 3.75, TOP = FIRST + ROWS * FLOOR, T4 = 4;
    const uvs = (u0, y0, u1, y1) => [[-u0 / T4, y0 / T4], [-u0 / T4, y1 / T4], [-u1 / T4, y1 / T4], [-u1 / T4, y0 / T4]];
    const pane = (cell) => { const i = cell % 4, j = (cell >> 2) % 8; return [[(i + 1) / 4, j / 8], [(i + 1) / 4, (j + 0.96) / 8], [i / 4, (j + 0.96) / 8], [i / 4, j / 8]]; };
    // One facade whose plane slides back by `lean(y)`.
    function front(f, lean, u0, u1, bays, pier) {
      const S = (u, off, y) => P(f, u, off - lean(y), y);
      const skin = (a, b, y0, y1, off = 0) => put("travertine", [S(a, off, y0), S(a, off, y1), S(b, off, y1), S(b, off, y0)], uvs(a, y0, b, y1));
      const w = (u1 - u0) / bays, deep = 0.45;
      function glass(y0, y1) {
        for (let i = 0; i < bays; i++) {
          const a = u0 + i * w + pier / 2, b = u0 + (i + 1) * w - pier / 2;
          put("dark", [S(a, -deep, y0), S(a, -deep, y1), S(b, -deep, y1), S(b, -deep, y0)], pane(Math.floor(rand() * 32)));
          const flat = [[0, 0], [0, 0.1], [0.1, 0.1], [0.1, 0]];
          put("travertine", [S(a, 0, y0), S(a, 0, y1), S(a, -deep, y1), S(a, -deep, y0)].reverse().reverse(), flat);
          put("travertine", [S(b, -deep, y0), S(b, -deep, y1), S(b, 0, y1), S(b, 0, y0)], flat);
          put("travertine", [S(a, -deep, y1), S(a, 0, y1), S(b, 0, y1), S(b, -deep, y1)], flat);
          put("travertine", [S(a, 0, y0), S(a, -deep, y0), S(b, -deep, y0), S(b, 0, y0)], flat);
        }
        for (let i = 0; i <= bays; i++) skin(i ? u0 + i * w - pier / 2 : u0, i < bays ? u0 + i * w + pier / 2 : u1, y0, y1);
      }
      skin(u0, u1, 4.7, 7);
      glass(7, 12.6);
      skin(u0, u1, 12.6, FIRST + 0.15);
      for (let k = 0; k < ROWS; k++) {
        const y = FIRST + k * FLOOR;
        glass(y + 0.15, y + 2.55);
        skin(u0, u1, y + 2.55, y + FLOOR + 0.15);
      }
      skin(u0, u1, TOP + 0.15, G.height);
    }
    const south = straight([G.east, G.south], [G.west, G.south]), north = straight([G.west, G.north], [G.east, G.north]);
    for (const f of [south, north]) {
      front(f, setback, 0, f.len, 7, 1.05);
      // Shops set back behind canted piers.
      const w = f.len / 7;
      for (let i = 0; i < 7; i++)
        opening(f, i * w, (i + 1) * w, 0, 4.7, { c: (i + 0.5) * w, w: w - 0.5, sill: 0.12, head: 4.4, mat: "metal", row: 3, off: -3.9, deep: 0.1 });
      put("travertine", [P(f, 0, -4, 4.7), P(f, 0, 0, 4.7), P(f, f.len, 0, 4.7), P(f, f.len, -4, 4.7)], uvs(0, 0, f.len, 4));
      for (let i = 0; i <= 7; i++) {
        const c = Math.min(f.len - 0.6, Math.max(0.6, i * w)), a = c - 0.6, b = c + 0.6, q = (u, o, y) => P(f, u, o, y), uv = uvs(0, 0, 1.2, 4.7);
        put("travertine", [q(a, 0, 0), q(a, 0, 4.7), q(b, 0, 4.7), q(b, 0, 0)], uv);
        put("travertine", [q(a, -1.1, 0), q(a, -2.6, 4.7), q(a, 0, 4.7), q(a, 0, 0)], uv);
        put("travertine", [q(b, 0, 0), q(b, 0, 4.7), q(b, -2.6, 4.7), q(b, -1.1, 0)], uv);
        put("travertine", [q(b, -1.1, 0), q(b, -2.6, 4.7), q(a, -2.6, 4.7), q(a, -1.1, 0)], uv);
      }
    }
    // End walls: three bays of windows in the shaft, blank flared fins outside.
    for (const f of [straight([G.east, G.north], [G.east, G.south]), straight([G.west, G.south], [G.west, G.north])]) {
      const a = G.inset + 2.2, b = f.len - a;
      front(f, () => 0, a, b, 3, 1.05);
      let y = 0;
      while (y < G.height) {
        const next = y < 4.7 ? 4.7 : y < G.sweep ? Math.min(G.sweep, y + 6) : G.height, s = setback(y), t = setback(next);
        put("travertine", [P(f, s, 0, y), P(f, t, 0, next), P(f, a, 0, next), P(f, a, 0, y)], [[-s / T4, y / T4], [-t / T4, next / T4], [-a / T4, next / T4], [-a / T4, y / T4]]);
        put("travertine", [P(f, b, 0, y), P(f, b, 0, next), P(f, f.len - t, 0, next), P(f, f.len - s, 0, y)], [[-b / T4, y / T4], [-b / T4, next / T4], [(t - f.len) / T4, next / T4], [(s - f.len) / T4, y / T4]]);
        y = next;
      }
      put("travertine", [P(f, a, 0, 0), P(f, a, 0, 4.7), P(f, b, 0, 4.7), P(f, b, 0, 0)], uvs(a, 0, b, 4.7));
    }
    const n = G.north + G.inset, s = G.south - G.inset;
    face([[G.west, G.height - 1, n], [G.west, G.height - 1, s], [G.east, G.height - 1, s], [G.east, G.height - 1, n]], 0x8d877c);
    box((G.west + G.east) / 2, G.height + 1, (n + s) / 2, 44, 4, 20, 0x77736b);
    // Low links to the neighbours on either side.
    box(6.35, 6, -83.9, 4.5, 12, 40.7, 0xe3ddd0);
    box(-61.85, 6, -77.4, 2.8, 12, 10.4, 0xe3ddd0);
  }

  // Building names, cut from one sheet of lettering -------------------------------
  function lettering() {
    const rows = [["THE NEW YORK PUBLIC LIBRARY", "600 84px Georgia, serif", "#6d665b"], ["GRACE", "500 96px Helvetica Neue, Arial, sans-serif", "#2a2b2c"]];
    const map = paint(2048, 256, (g) => {
      g.textBaseline = "middle";
      rows.forEach(([text, font, ink], i) => {
        g.font = font;
        g.fillStyle = ink;
        g.letterSpacing = i ? "0px" : "14px";
        g.fillText(text, 6, 64 + i * 128);
      });
    }, { repeat: false });
    mats.letters = new T.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // Reading left to right means running down a facade's own axis.
    const F = straight([LIBRARY.front, LIBRARY.a], [LIBRARY.front, LIBRARY.b]), G = straight([GRACE.east, GRACE.south], [GRACE.west, GRACE.south]);
    const sign = (f, c, off, y, w, h, u, v0, v1) =>
      put("letters", [P(f, c - w / 2, off, y), P(f, c - w / 2, off, y + h), P(f, c + w / 2, off, y + h), P(f, c + w / 2, off, y)], [[u, v0], [u, v1], [0, v1], [0, v0]]);
    sign(F, F.len / 2, 0.14, 18.15, 21, 1.31, 1, 0.5, 1);
    sign(G, G.len * 0.36, -setback(5.9) + 0.04, 5.05, 5.4, 1.6, 0.21, 0, 0.5);
  }
}
const shapes = {}, bushes = [], niches = [];
