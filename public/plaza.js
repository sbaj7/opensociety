import {parkTrees} from "./madison-grove.js";
import {squareEdge} from "./square-edge.js?v=leaf2";
import { mountPlazaPart } from "./plaza-live.js";
import * as garden from "./plaza-garden.js";
import * as kiosks from "./plaza-kiosks.js";
import { grove } from "./trees.js?v=leaf2";
import * as T from "./three.module.min.js";
import { outfit } from "./people.js?v=sit1";
import { signal } from "./signals.js?v=exit1";
// Flatiron plaza furniture. Positions are metres, read from current aerial
// imagery; street trees come from the city census in block.json. Park canopy
// is approximate. Scenery only: nothing here collides or is shared state.
const UMBRELLAS = [
  [49.5, -30], [55.4, -28.6], [46.8, -26.2], [50.9, -25.5], [55.4, -24.3],
  [46, -23.5], [50, -21.6], [54.4, -21.6], [45, -20.7], [44.1, -15.2],
  [47.3, -8.6], [45.3, -5], [57.2, 17], [58.1, 21.7], [56.3, 27.5],
  [53.1, 31.6], [57.4, -83.4], [60.1, -81.9], [65.7, -82.9], [58.8, -78.4],
  [62.8, -77.5], [55.7, -76], [52.1, -73.7], [62.1, -72.9], [70.4, -107.1],
  [73.9, -105.6], [71.1, -103.6], [67.2, -102.8], [68.9, -99.3],
  [73.1, -98.3], [65.4, -89.6], [58.5, -86.5], [60.7, -85], [64, -85.1],
];
// Surveyed park curb endpoints from block.json. The spacing and inset
// interpret the Street View perspective at 203 Fifth, not a tree census.
function alongCurb([x,z],[u,v],count) {
  const length = Math.hypot(u-x,v-z), dx=(u-x)/length, dz=(v-z)/length;
  return Array.from({length:count}, (_,i)=>{
    const d=(i+.5)*length/count;
    return [x+d*dx-.91*dz,z+d*dz+.91*dx];
  });
}
export const parkEdge = [
  ...alongCurb([93.66,-144.61],[101.64,-159.37],6),
  ...alongCurb([103.88,-160.31],[116.47,-182.85],9),
];
// Keep the section occupied by the live work zone open.
export const dividerPosts = Array.from({length:16},(_,i)=>{
  const d=2.5+3*i;
  return [71.7-.486*d-.87,-125.6+.874*d-.49];
});
const TUBS = [
  [60.4, -31.6], [59.5, -27.6], [58.6, -24.5], [57.7, -20], [57.5, -17.4],
  [57.4, -14.8], [56.4, -10.6], [55.4, -6.8], [54.7, -3.3], [53.9, 0],
  [53, 3.4], [51.4, 5.2], [45.1, 13], [44.2, 16.3], [57.8, -37.4],
  [49.6, -33.8], [70.5, -118.4], [68.4, -114.1], [63.6, -106.5],
  [65.4, -100.1], [56.2, -93.5], [78.4, -120.8], [78.3, -116.3],
  [76.3, -101.3], [74.6, -96.1], [70.1, -82],
];
const BOULDERS = [
  [51.8, -41.8], [54, -40.5], [56.5, -38.8], [60.1, -36.2], [73, -26],
  [70, -29], [78.3, -122.4], [59, -97.7], [57.2, -94.4], [73.4, -90.9],
];
const TURF = [
  [62.5, -95.4], [64.6, -94.9], [59.5, -78.9], [56.7, -67.1], [48.9, -72.3],
  [52.2, -78.9],
];
// Pole, mast-arm tip, then the two street names on its blades.
const SIGNALS = [
  [60.9, -36.5, 65.2, -39.9, "Broadway", "E 23 St"],
  [73.2, -30.8, 77.6, -36.2, "Broadway", "E 23 St"],
  [57.3, -96, 50.8, -95, "5 Av", "Broadway"],
  [73.9, -86.2, 79.4, -84.9, "Broadway", ""],
  [19, -58, 24.4, -55.2, "5 Av", "W 23 St"],
  [-23, 15, -17.2, 17.6, "5 Av", "W 22 St"],
];
// Bishop's-crook lamps, with the side their arm reaches toward.
const LAMPS = [
  [87.5,-169.8,1,.52],[94,-182,1,.52],[99.7,-155.4,-1,-.52],[93.5,-141,-1,-.52],
  [43.5, -36.5, -1, -0.5], [58.4, -22.2, 1, 0.2], [54.2, -1.6, 1, 0.2],
  [61.6, -101.5, -0.9, -0.5], [75.4, -98.6, 1, 0.1], [67.2, -112.2, -0.9, -0.5],
  [52.4, -84, -0.9, -0.5], [13, 6.4, -0.9, -0.5], [27, -19.4, -0.9, -0.5],
];

// People standing about: groups in conversation [x, z, how many], and lines
// at the two kiosk windows [window x, z, step away x, z, how many].
export const CHATS = [
  [79.1,-171,3],[100.2,-153,2],[97,-147,3],[87.2,-180,2],
  [66.6, -75.6, 3], [70.4, -94.6, 2], [57, -34.6, 2], [51.4, -5.6, 3],
  [72.4, -113.9, 2],
];
export const LINES = [
  [50.5, -14.6, -0.98, -0.18, 3], [72.1, -111.8, -0.96, 0.28, 3],
];
// Everyone who is not walking: { x, z, heading, id, sit, talking }.
export function lingering(chairs) {
  const people = [];
  let id = 5000;
  const next = (ok = () => true) => {
    do id++; while (!ok(outfit(id)));
    return id;
  };
  chairs.forEach(({ x, z, turn }, i) => {
    // A little over half the chairs are taken, never with a backpack on.
    if ((i * 7) % 12 < 5) return;
    people.push({
      x: x + Math.sin(turn) * 0.06, z: z + Math.cos(turn) * 0.06,
      heading: turn + Math.PI, id: next((kind) => kind !== "hood"), sit: true,
    });
  });
  for (const [x, z, n] of CHATS)
    for (let k = 0; k < n; k++) {
      const a = x + (k / n) * Math.PI * 2, r = n > 2 ? 0.62 : 0.5;
      people.push({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, heading: a + Math.PI, id: next(), talking: true });
    }
  for (const [x, z, dx, dz, n] of LINES)
    for (let k = 0; k < n; k++)
      people.push({ x: x + dx * k * 0.95, z: z + dz * k * 0.95, heading: Math.atan2(-dx, -dz), id: next() });
  return people;
}

export function furniture(group, data, elevation) {
  let seed = 2323;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const shapes = {
    box: new T.BoxGeometry(),
    tube: new T.CylinderGeometry(0.5, 0.5, 1, 10),
    trunk: new T.CylinderGeometry(0.36, 0.5, 1, 8),
    cone: new T.ConeGeometry(0.5, 1, 8, 1, true),
    ball: new T.IcosahedronGeometry(0.5, 1),
    rock: new T.DodecahedronGeometry(0.5, 0),
    spike: new T.ConeGeometry(0.5, 1, 4).rotateY(Math.PI / 4),
    stone: new T.CylinderGeometry(0.36, 0.5, 1, 4).rotateY(Math.PI / 4),
    hook: new T.TorusGeometry(0.5, 0.045, 6, 14, Math.PI),
    ring: new T.TorusGeometry(0.5, 0.03, 6, 24),
  };
  const lots = {},
    o = new T.Object3D(),
    tint = new T.Color();
  function add(shape, x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0) {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz, "YXZ");
    o.scale.set(w, h, d);
    o.updateMatrix();
    (lots[shape] ??= []).push([o.matrix.clone(), color]);
  }
  const floor = (x, z) => elevation(x, z) || 0.03,
    pick = (list) => list[Math.floor(rand() * list.length)];

  // Recessed black base, white stem, reflective collars and cap.
  for (const [x,z] of dividerPosts) {
    add("tube",x,.065,z,.22,.044,.22,0x323338);
    add("tube",x,.104,z,.115,.04,.115,0x585959);
    add("tube",x,.54,z,.077,.85,.077,0xe3e0d5);
    for(const y of [.76,.89]) add("tube",x,y,z,.079,.059,.079,0x999b91);
    add("tube",x,.965,z,.082,.022,.082,0xc9c9c3);
  }
  // Tables, chairs and market umbrellas.
  const chairs = [];
  for (const [x, z] of UMBRELLAS) {
    const y = floor(x, z),
      turn = rand() * 6;
    add("tube", x, y + 1.4, z, 0.05, 2.8, 0.05, 0xd8d2c4);
    add("tube", x, y + 0.04, z, 0.6, 0.08, 0.6, 0x3a3c3e);
    add("tube", x, y + 0.73, z, 0.76, 0.03, 0.76, 0x2b8cb7);
    const seats = 2 + Math.floor(rand() * 3),
      tone = pick([0x238dc3, 0x367fa5, 0x267da4]);
    for (let i = 0; i < seats; i++) {
      const a = turn + (i * 6.283) / seats + rand() * 0.5,
        r = 0.72 + rand() * 0.3,
        X = x + Math.sin(a) * r,
        Z = z + Math.cos(a) * r,
        s = Math.sin(a),
        c = Math.cos(a);
      chairs.push({ x: X, z: Z, turn: a });
      add("box", X, y + 0.45, Z, 0.4, 0.03, 0.4, tone, a);
      for (let j = 0; j < 6; j++) {
        const offset = 0.183 + j * 0.007;
        add("box", X + s * offset, y + 0.556 + j * 0.046, Z + c * offset, 0.38, 0.033, 0.018, tone, a, 0.15);
      }
      for (const p of [-0.17, 0.17])
        for (const q of [-0.17, 0.19])
          add("box", X + c * p + s * q, y + (q > 0 ? 0.4 : 0.22), Z - s * p + c * q, 0.022, q > 0 ? 0.8 : 0.44, 0.022, tone, a);
    }
  }
  // Preserve the old seed sequence once. Live swaps must never advance it.
  for (let i = 0; i < TUBS.length; i++)
    for (let j = 0; j < (i % 4 === 1 ? 4 : 64); j++) rand();
  mountPlazaPart(group, "plaza-garden", garden, mod => {
    const patch = new T.Group();
    mod.plazaGarden(patch, UMBRELLAS, TUBS.concat(parkEdge), floor);
    return patch;
  });
  for (const [x, z] of BOULDERS)
    add("rock", x, floor(x, z) + 0.28, z, 1.35 + rand() * 0.5, 0.8, 0.95, 0x9c958b, 0.5 + rand() * 0.5);

  mountPlazaPart(group, "plaza-kiosks", kiosks, mod => mod.plazaKiosks(floor));

  // Traffic signals: steel pole, truss arm, yellow three-lamp heads.
  const blades = [],
    lenses = [];
  for (const [x, z, u, v, a, b] of SIGNALS) {
    const y = floor(x, z),
      len = Math.hypot(u - x, v - z),
      ry = Math.atan2(u - x, v - z);
    add("tube", x, y + 3.3, z, 0.2, 6.6, 0.2, 0x7d8284);
    add("tube", x, y + 0.25, z, 0.42, 0.5, 0.42, 0x6b7072);
    add("box", (x + u) / 2, y + 6.2, (z + v) / 2, 0.09, 0.09, len, 0x7d8284, ry, -0.03);
    add("box", (x * 3 + u) / 4, y + 5.85, (z * 3 + v) / 4, 0.05, 0.05, len * 0.52, 0x7d8284, ry, -0.22);
    for (const [X, Y, Z] of [
      [u, y + 5.7, v],
      [x + (u - x) * 0.06, y + 3, z + (v - z) * 0.06],
    ])
      for (const face of [0, Math.PI]) {
        const r = Math.PI * 0.846 + face, // the avenue's bearing
          s = Math.sin(r),
          c = Math.cos(r);
        add("box", X + s * 0.12, Y, Z + c * 0.12, 0.34, 1, 0.2, 0xd99a15, r);
        ["red", "amber", "green"].forEach((lamp, i) => {
          add("ball", X + s * 0.23, Y + 0.31 - i * 0.31, Z + c * 0.23, 0.21, 0.21, 0.06, 0x222222, r);
          lenses.push([lots.ball.length - 1, lamp]);
        });
      }
    if (a) blades.push([a, x, y + 4.1, z, a === "Broadway" ? 0.2 : 0.53]);
    if (b) blades.push([b, x, y + 4.4, z, b === "Broadway" ? 0.2 : -1.06]);
  }
  const crowns = [],
    baskets = [];
  // Bishop's-crook lampposts with hanging baskets.
  for (const [x, z, dx, dz] of LAMPS) {
    const y = floor(x, z),
      l = Math.hypot(dx, dz),
      a = dx / l,
      b = dz / l,
      ry = Math.atan2(-b, a),
      black = 0x17191a;
    add("tube", x, y + 0.5, z, 0.42, 1, 0.42, black);
    add("trunk", x, y + 3.6, z, 0.22, 6, 0.22, black);
    add("hook", x + a * 0.55, y + 6.5, z + b * 0.55, 1.1, 1.5, 1.1, black, ry);
    add("cone", x + a * 1.1, y + 6.42, z + b * 1.1, 0.56, 0.24, 0.56, black);
    add("ball", x + a * 1.1, y + 6.2, z + b * 1.1, 0.4, 0.44, 0.4, 0xffd99a);
    add("ball", x + a * 0.5, y + 4, z + b * 0.5, 0.4, 0.34, 0.4, 0x3b2f25);
    baskets.push([x + a * 0.5, y + 3.2, z + b * 0.5, 1.35, 0x6f9440, true]);
  }
  // 23 St subway stair: dark well, green railings, globes.
  {
    const x = 81, z = -62, ry = -0.17, y = floor(x, z),
      s = Math.sin(ry), c = Math.cos(ry),
      at = (l, f) => [x + l * c + f * s, z - l * s + f * c];
    add("box", x, y + 0.02, z, 1.8, 0.03, 5.4, 0x0b0c0d, ry);
    for (let i = 0; i < 6; i++) {
      const [X, Z] = at(0, 2.5 - i * 0.32);
      add("box", X, y + 0.04, Z, 1.7, 0.02, 0.05, 0xb9a23c, ry);
    }
    for (const l of [-1, 1]) {
      const [X, Z] = at(l, 0);
      for (const h of [0.2, 1.05]) add("box", X, y + h, Z, 0.06, 0.06, 5.6, 0x1f4a36, ry);
      for (let f = -2.75; f <= 2.8; f += 0.25) {
        const [U, V] = at(l, f);
        add("box", U, y + 0.55, V, 0.03, 1, 0.03, 0x1f4a36, ry);
      }
      const [U, V] = at(l, 2.8);
      add("tube", U, y + 1.2, V, 0.1, 2.4, 0.1, 0x1f4a36);
      add("ball", U, y + 2.55, V, 0.42, 0.42, 0.42, 0x8dffb0);
    }
    for (let l = -1; l <= 1; l += 0.25) {
      const [U, V] = at(l, -2.8);
      add("box", U, y + 0.55, V, 0.03, 1, 0.03, 0x1f4a36, ry);
    }
  }
  // Worth Monument: 15.5 m granite obelisk with bronze bands, fenced bed.
  {
    const x = 82.7, z = -195.4, y = floor(x, z), ry = 0.48;
    add("tube", x, y + 0.12, z, 10, 0.24, 10, 0x3f5a2b);
    add("ring", x, y + 1, z, 10.2, 10.2, 1.6, 0x1b1d1e, 0, Math.PI / 2);
    for (let i = 0; i < 56; i++)
      add("box", x + Math.cos(i * 0.1122) * 5.1, y + 0.5, z + Math.sin(i * 0.1122) * 5.1, 0.04, 1.15, 0.04, 0x1b1d1e);
    const stone = 0xb8b0a4;
    add("box", x, y + 0.5, z, 4.4, 1, 4.4, stone, ry);
    add("box", x, y + 2.2, z, 3, 2.6, 3, stone, ry);
    add("box", x, y + 3.6, z, 3.4, 0.35, 3.4, stone, ry);
    // A four-sided cylinder is measured corner to corner.
    add("stone", x, y + 9, z, 2.9, 10.6, 2.9, stone, ry);
    add("spike", x, y + 14.9, z, 2.09, 1.2, 2.09, stone, ry);
    for (let i = 0; i < 4; i++) {
      const w = 2.05 - (i + 1) * 0.115;
      add("box", x, y + 5.2 + i * 2.1, z, w, 0.22, w, 0x5d4a2c, ry);
    }
  }

  // Trees: trunk, limbs and and a shared crown from trees.js.
  function tree(x, z, dbh, tone, grow = 1) {
    const y = elevation(x, z),
      h = (4.4 + dbh * 30) * grow,
      r = h * 0.3;
    add("trunk", x, y + h * 0.27, z, dbh * 1.25, h * 0.56, dbh * 1.25, 0x4d4238);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + rand(),
        lean = 0.45 + rand() * 0.4,
        len = h * 0.36;
      add("trunk", x + (Math.sin(a) * Math.sin(lean) * len) / 2, y + h * 0.42 + (Math.cos(lean) * len) / 2, z + (Math.cos(a) * Math.sin(lean) * len) / 2, dbh * 0.42, len, dbh * 0.42, 0x4d4238, a, lean);
    }
    crowns.push([x, y, z, h * (1 + (rand() - 0.5) * 0.08), tone, true]);
  }
  const TONES = {
    ginkgo: 0x9aa63f, honeylocust: 0x93a04a, cherry: 0x7f7a3e, Sophora: 0x6c8a3c,
  };
  for (const [x, z, dbh, species] of data.trees) {
    add("box", x, elevation(x, z) + 0.012, z, 1.3, 0.02, 1.5, 0x3a2e25, 0.5);
    tree(x, z, dbh, TONES[species] ?? 0x6d8a42);
  }
  const inside = (x, z, rings) =>
    rings.reduce((hit, ring) => {
      ring.forEach(([u, w], i) => {
        const [a, b] = ring.at(i - 1);
        if (b > z !== w > z && x < ((u - a) * (z - b)) / (w - b) + a) hit = !hit;
      });
      return hit;
    }, false);
  const park = data.park[1];
  for (let gx = 86; gx < 127; gx += 9)
    for (let gz = -205; gz < -28; gz += 10) {
      const x = gx + rand() * 6,
        z = gz + rand() * 6;
      const clear = [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(
        ([a, b]) =>
          inside(x + a, z + b, park) &&
          !data.walk.some((w) => inside(x + a, z + b, w)),
      );
      if (clear) tree(x, z, 0.3 + rand() * 0.14, pick([0x5f7d38, 0x71893a, 0x55753a]), 1.05);
    }

  squareEdge(group,add,floor);
  group.add(grove(parkTrees(data.walk),{cards:310,size:.163,variants:4}));
  let balls;
  for (const [name, list] of Object.entries(lots)) {
    const m = new T.InstancedMesh(
      shapes[name],
      new T.MeshLambertMaterial({
        flatShading: ["rock", "stone", "spike", "cone"].includes(name),
        side: name === "cone" ? T.DoubleSide : T.FrontSide,
      }),
      list.length,
    );
    list.forEach(([matrix, color], i) => {
      m.setMatrixAt(i, matrix);
      tint.set(color);
      // Lamps and signal lenses read as lit.
      if ([0xffd99a, 0x35ff9a, 0x8dffb0].includes(color)) tint.multiplyScalar(4);
      m.setColorAt(i, tint);
    });
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    if (name === "ball") balls = m;
  }

  function canvas(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"));
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  group.add(grove(crowns, { cards: 330, size: 0.145, variants: 4 }));
  group.add(grove(baskets, { cards: 60, size: 0.2, variants: 1 }));

  // Artificial turf under the umbrellas opposite 23 St.
  const turf = new T.Mesh(
    new T.ShapeGeometry(
      new T.Shape(TURF.map(([x, z]) => new T.Vector2(x, -z))),
    ).rotateX(-Math.PI / 2),
    new T.MeshLambertMaterial({
      color: 0x3f7a2c,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -90,
    }),
  );
  turf.position.y = 0.034;
  turf.receiveShadow = true;
  group.add(turf);

  // Green street-name blades, readable from both sides.
  const names = {};
  for (const [name, x, y, z, ry] of blades) {
    names[name] ??= new T.MeshLambertMaterial({
      map: canvas(384, 96, (g) => {
        g.fillStyle = "#0b5b3b";
        g.fillRect(0, 0, 384, 96);
        g.strokeStyle = "#fff";
        g.lineWidth = 4;
        g.strokeRect(5, 5, 374, 86);
        g.fillStyle = "#fff";
        g.font = "600 62px Helvetica, Arial, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(name, 192, 51, 350);
      }),
    });
    for (const back of [0, Math.PI]) {
      const m = new T.Mesh(new T.PlaneGeometry(1.1, 0.275), names[name]);
      m.rotation.y = ry + back;
      m.position.set(
        x + Math.cos(ry) * 0.65 + Math.sin(ry + back) * 0.012,
        y,
        z - Math.sin(ry) * 0.65 + Math.cos(ry + back) * 0.012,
      );
      group.add(m);
    }
  }

  // The gilded 1909 sidewalk clock, set to New York time on arrival.
  {
    const x = 48.3, z = -107.8, y = floor(x, z), ry = 2.62,
      gold = new T.MeshStandardMaterial({ color: 0xb98a35, metalness: 0.7, roughness: 0.4 });
    const [hour, minute] = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(new Date()).split(":").map(Number);
    const dial = new T.MeshBasicMaterial({
      map: canvas(256, 256, (g) => {
        g.fillStyle = "#f4ecd6";
        g.fillRect(0, 0, 256, 256);
        g.translate(128, 128);
        g.fillStyle = g.strokeStyle = "#1c1a17";
        g.font = "600 27px Georgia, serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        "XII I II III IIII V VI VII VIII IX X XI".split(" ").forEach((n, i) =>
          g.fillText(n, Math.sin((i * Math.PI) / 6) * 98, -Math.cos((i * Math.PI) / 6) * 98));
        g.lineCap = "round";
        for (const [turn, length, width] of [
          [((hour % 12) + minute / 60) / 12, 55, 9],
          [minute / 60, 84, 6],
        ]) {
          g.lineWidth = width;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(Math.sin(turn * 6.2832) * length, -Math.cos(turn * 6.2832) * length);
          g.stroke();
        }
      }),
    });
    const clock = new T.Group();
    const part = (geometry, material, py, pz = 0) => {
      const m = new T.Mesh(geometry, material);
      m.position.set(0, py, pz);
      m.castShadow = true;
      clock.add(m);
      return m;
    };
    part(new T.CylinderGeometry(0.34, 0.42, 1.1, 12), gold, 0.55);
    part(new T.CylinderGeometry(0.13, 0.19, 2.5, 16), gold, 2.3);
    part(new T.CylinderGeometry(0.3, 0.14, 0.3, 16), gold, 3.6);
    part(new T.CylinderGeometry(0.68, 0.68, 0.34, 32).rotateX(Math.PI / 2), gold, 4.35);
    part(new T.ConeGeometry(0.2, 0.5, 10), gold, 5.2);
    part(new T.CircleGeometry(0.56, 32), dial, 4.35, 0.18);
    part(new T.CircleGeometry(0.56, 32), dial, 4.35, -0.18).rotation.y = Math.PI;
    clock.position.set(x, y, z);
    clock.rotation.y = ry;
    group.add(clock);
  }
  // Avenue-facing heads change with the traffic they control.
  const LIT = { red: [5, 0.25, 0.15], amber: [5, 2.4, 0.2], green: [0.3, 4.4, 2.2] },
    DARK = { red: [0.14, 0.02, 0.02], amber: [0.14, 0.08, 0.01], green: [0.01, 0.1, 0.06] };
  let showing;
  const signals = (t) => {
    const now = signal("avenue", t);
    if (now === showing) return;
    showing = now;
    for (const [i, lamp] of lenses)
      balls.setColorAt(i, tint.setRGB(...(lamp === now ? LIT : DARK)[lamp]));
    balls.instanceColor.needsUpdate = true;
  };
  const people = lingering(chairs).map((p) => ({ ...p, y: floor(p.x, p.z) }));
  return { signals, people };
}
