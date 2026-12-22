// Bake surveyed street furniture into public/furniture/<ix>/<iz>.json.
// Usage: node scripts/furniture.mjs [folder that keeps the downloads]
//
// NYC Open Data: 2015 Street Tree Census uvpi-gqnh, hydrants 5bgh-vtsn, bus
// shelters t4f2-8md7, bicycle parking 592z-n7dk, newsstands w9zq-xm8b, litter
// baskets 8znf-7b2c, LinkNYC kiosks s4kf-3yrf, seating esmy-s8q5, roadbed
// i36f-5ih7 (the true kerbs). data.ny.gov: subway entrances i9wp-a4ja.
// Bike share docks: the operator's public GBFS station feed.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { FIELDS } from "../public/furniture.js";

const PUBLIC = new URL("../public/", import.meta.url), RAD = Math.PI / 180;
export const project = (lon, lat) => [(+lon + 73.99) * 84460, (40.741 - lat) * 111054];

// ---- geometry ----------------------------------------------------------
const within = (x, z, ring) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [u, w] = ring[i], [a, b] = ring[j];
    if (b > z !== w > z && x < ((u - a) * (z - b)) / (w - b) + a) hit = !hit;
  }
  return hit;
};
function toEdge(x, z, [a, b], [c, d]) {
  const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
  return [a + u * t, b + v * t];
}
class Grid {
  constructor(size = 16) { this.size = size; this.cells = new Map(); }
  add(item, x0, z0, x1 = x0, z1 = z0) {
    const s = this.size;
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++)
      for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) {
        const k = i + ":" + j;
        this.cells.has(k) ? this.cells.get(k).push(item) : this.cells.set(k, [item]);
      }
  }
  near(x, z, r) {
    const out = new Set(), s = this.size;
    for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++)
      for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++)
        for (const item of this.cells.get(i + ":" + j) ?? []) out.add(item);
    return out;
  }
}
const bounds = (ring) => [0, 1].flatMap((k) => ring.reduce((m, p) => Math.min(m, p[k]), Infinity))
  .concat([0, 1].map((k) => ring.reduce((m, p) => Math.max(m, p[k]), -Infinity)));

// Kerb lines as polygons with holes: signed distance, negative on the roadway.
export class Kerbs {
  constructor(polygons) {
    this.areas = new Grid(64);
    this.edges = new Grid(8);
    for (const rings of polygons) {
      const [x0, z0, x1, z1] = bounds(rings[0]);
      this.areas.add(rings, x0, z0, x1, z1);
      for (const ring of rings) ring.forEach((b, i) => {
        const a = ring.at(i - 1), n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8) || 1,
          at = (k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        for (let k = 0; k < n; k++) {
          const p = at(k), q = at(k + 1);
          this.edges.add([p, q], Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]));
        }
      });
    }
  }
  inside(x, z) {
    for (const rings of this.areas.near(x, z, 0))
      if (rings.reduce((hit, ring) => hit !== within(x, z, ring), false)) return true;
    return false;
  }
  // { d, nx, nz }: distance behind the kerb and the way out of the roadway.
  at(x, z, reach = 10) {
    let best = reach, px, pz;
    for (const [a, b] of this.edges.near(x, z, reach)) {
      const [u, v] = toEdge(x, z, a, b), d = Math.hypot(x - u, z - v);
      if (d < best) [best, px, pz] = [d, u, v];
    }
    if (px === undefined) return null;
    const side = this.inside(x, z) ? -1 : 1, l = best || 1;
    return { d: side * best, nx: (side * (x - px)) / l, nz: (side * (z - pz)) / l };
  }
}

// The ground as players see it: road strips, building footprints, the
// hand-built block, and everything already set down.
export class Ground {
  constructor({ roads, lots, region, kerbs, blocks = [] }) {
    this.strips = new Grid();
    this.lots = new Grid();
    this.taken = new Grid(8);
    this.region = region;
    this.kerbs = kerbs;
    for (const [name, [a, b], w] of roads) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.05) continue;
      const half = (w || (/AVE|BROADWAY|23 ST/.test(name) ? 17 : 9.1)) / 2;
      this.strips.add({ name, a, l, half, u: (b[0] - a[0]) / l, v: (b[1] - a[1]) / l },
        Math.min(a[0], b[0]) - half, Math.min(a[1], b[1]) - half, Math.max(a[0], b[0]) + half, Math.max(a[1], b[1]) + half);
    }
    for (const ring of lots) this.lots.add(ring, ...bounds(ring));
    for (const [x, z, r] of blocks) this.take(x, z, r);
  }
  local(x, z) {
    const [a, b, c, d] = this.region ?? [];
    return x > a && z > b && x < c && z < d;
  }
  // Nearest drawn roadway: signed distance, outward normal, and its strip.
  road(x, z, reach = 14) {
    if (this.local(x, z)) return this.kerbs.at(x, z, reach);
    let best = null;
    for (const s of this.strips.near(x, z, reach)) {
      const dx = x - s.a[0], dz = z - s.a[1], along = dx * s.u + dz * s.v, across = dz * s.u - dx * s.v,
        side = across < 0 ? -1 : 1, off = Math.abs(across) - s.half, past = Math.max(-along, along - s.l);
      const d = past <= 0 ? off : off <= 0 ? past : Math.hypot(off, past);
      if (d > reach || (best && d >= best.d)) continue;
      best = { d, strip: s, along, side, nx: -s.v * side, nz: s.u * side };
    }
    return best;
  }
  building(x, z, r = 0) {
    for (const ring of this.lots.near(x, z, r)) {
      if (within(x, z, ring)) return true;
      if (r) for (let i = 0; i < ring.length; i++) {
        const [u, v] = toEdge(x, z, ring.at(i - 1), ring[i]);
        if (Math.hypot(x - u, z - v) < r) return true;
      }
    }
    return false;
  }
  // Discs [x, z, radius] covering an item; `street` lets it stand in the road.
  clear(discs, street = false) {
    return discs.every(([x, z, r]) => {
      if (!street) {
        const kerb = this.road(x, z, r + 1);
        if (kerb && kerb.d < r - 1e-6) return false;
      }
      if (this.building(x, z, r)) return false;
      for (const [u, v, q] of this.taken.near(x, z, r + 1)) if (Math.hypot(x - u, z - v) < r + q - 1e-6) return false;
      return true;
    });
  }
  take(x, z, r) { this.taken.add([x, z, r], x - r, z - r, x + r, z + r); }
}

// The nearest free standing place within `limit` metres, or null.
export function settle(ground, x, z, shape, limit, street) {
  for (let r = 0; r <= limit + 1e-9; r += 0.25) {
    const n = r ? Math.max(8, Math.ceil((r * 6.283) / 0.35)) : 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r;
      if (ground.clear(shape(X, Z), street)) return [X, Z, r];
    }
  }
  return null;
}
// Discs along a line through (x, z): heading `a`, total length l, depth d.
export const line = (a, l, d) => (x, z) => {
  const r = d / 2, span = Math.max(0, l - d), n = Math.ceil(span / d) + 1;
  return Array.from({ length: n }, (_, i) => {
    const s = n > 1 ? (i / (n - 1) - 0.5) * span : 0;
    return [x + Math.sin(a) * s, z + Math.cos(a) * s, r];
  });
};

// ---- tiles -------------------------------------------------------------
const turn = (a) => ((Math.round(a / RAD) % 360) + 360) % 360;
// items: { kind, x, z, a, ...FIELDS }. Positions are whole centimetres from
// the tile's north-west corner, headings whole degrees.
export function pack(items, size = 256) {
  const tiles = new Map();
  for (const item of items) {
    const cx = Math.round(item.x * 100), cz = Math.round(item.z * 100), S = size * 100,
      ix = Math.floor(cx / S), iz = Math.floor(cz / S), key = ix + "/" + iz;
    if (!tiles.has(key)) tiles.set(key, {});
    const tile = tiles.get(key), row = (tile[item.kind] ??= []);
    for (const f of FIELDS[item.kind])
      if (f === "x") row.push(cx - ix * S);
      else if (f === "z") row.push(cz - iz * S);
      else if (f === "a") row.push(turn(item.a));
      else if (f === "name") {
        const names = (tile.names ??= []);
        if (!names.includes(item.name)) names.push(item.name);
        row.push(names.indexOf(item.name));
      } else row.push(Math.round(item[f]));
  }
  return tiles;
}

// ---- what the surveys say ------------------------------------------------
// Height = 1.37 + a(1 - e^(-b dbh)), least-squares fits to the street trees
// measured in Queens, NY: McPherson, van Doorn & Peper 2016, Urban Tree
// Database, doi.org/10.2737/RDS-2016-0005. Typical error 2 to 3 m.
const GROWTH = {
  honeylocust: [22, 2.5], ginkgo: [22, 2.5], "Callery pear": [13, 4], "London planetree": [25, 1.75],
  "Japanese zelkova": [21.5, 2], "littleleaf linden": [24.5, 1.5], "American linden": [24.5, 1.5],
  "silver linden": [17, 2.5], "pin oak": [34.5, 1.25], "northern red oak": [26, 1.75], "willow oak": [21.5, 2.25],
  "American elm": [27, 1.5], "green ash": [30.5, 1.25], "red maple": [28, 1.25], "Norway maple": [32, 1],
  sweetgum: [31.5, 1.25], cherry: [19.5, 1],
};
export function treeHeight(species, inches) {
  // One census trunk reads 199 inches; nothing here is over 1.2 m across.
  const [a, b] = GROWTH[species] ?? [25, 1.6], d = Math.min(1.2, Math.max(0.05, inches * 0.0254));
  return 1.37 + a * (1 - Math.exp(-b * d));
}
// Index into TONES in public/furniture.js.
export const tone = (s = "") => /honeylocust|black locust|coffeetree/.test(s) ? 0 : /ginkgo/.test(s) ? 1 : /Sophora|raintree/.test(s) ? 2
  : /pear|hornbeam|holly/.test(s) ? 3 : /plane|sycamore/.test(s) ? 4 : /oak/.test(s) ? 5
  : /Schubert|purple|crimson/.test(s) ? 7 : /cherry|magnolia|plum|crab/.test(s) ? 8 : 6;
const BASKET = (t = "") => /Compactor/.test(t) ? 3 : /PSR/.test(t) ? 4 : /High-end|Parks/.test(t) ? 2 : /Better|Citi/.test(t) ? 1 : 0;
const RACK = (t = "") => /Large/.test(t) ? 0 : /Small/.test(t) ? 1 : /Wave/.test(t) ? 3 : 2;

async function main(cache = join(tmpdir(), "nyc-furniture")) {
  mkdirSync(cache, { recursive: true });
  const world = JSON.parse(readFileSync(new URL("world.json", PUBLIC))), [W, N, E, S] = world.coverage,
    lat = [40.741 - S / 111054, 40.741 - N / 111054], lon = [W / 84460 - 73.99, E / 84460 - 73.99];
  async function load(name, url) {
    const file = join(cache, name + ".json");
    if (!existsSync(file)) {
      const r = await fetch(url);
      if (!r.ok) throw Error(name + " " + r.status);
      writeFileSync(file, await r.text());
    }
    return JSON.parse(readFileSync(file));
  }
  const soda = (name, id, { host = "data.cityofnewyork.us", x = "longitude", z = "latitude", ext = "json", where, select } = {}) =>
    load(name, `https://${host}/resource/${id}.${ext}?` + new URLSearchParams({
      $limit: 50000, ...(select && { $select: select }),
      // Some of these tables store coordinates as text.
      $where: where ?? `${z}::number between ${lat[0]} and ${lat[1]} and ${x}::number between ${lon[0]} and ${lon[1]}`,
    }));
  const box = `POLYGON((${[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]].map(([i, j]) => `${lon[i]} ${lat[j]}`).join(",")}))`;
  const [trees, hydrants, shelters, racks, stands, baskets, links, seats, entrances, gbfs, roadbed] = await Promise.all([
    soda("trees", "uvpi-gqnh"), soda("hydrants", "5bgh-vtsn"), soda("shelters", "t4f2-8md7"), soda("racks", "592z-n7dk"),
    soda("newsstands", "w9zq-xm8b"), soda("baskets", "8znf-7b2c"), soda("links", "s4kf-3yrf"), soda("seats", "esmy-s8q5"),
    soda("subway", "i9wp-a4ja", { host: "data.ny.gov", x: "entrance_longitude", z: "entrance_latitude" }),
    load("docks", "https://gbfs.citibikenyc.com/gbfs/en/station_information.json"),
    soda("roadbed", "i36f-5ih7", { ext: "geojson", select: "the_geom", where: `intersects(the_geom,'${box}')` }),
  ]);
  const kerbs = new Kerbs(roadbed.features.flatMap((f) => f.geometry.coordinates)
    .map((rings) => rings.map((r) => r.slice(0, -1).map((p) => project(...p)))));

  // Everything the game draws: the resident district and the streamed tiles.
  const files = [new URL("city.json", PUBLIC)], roads = new Map(), lots = new Map();
  for (const ix of readdirSync(new URL("tiles/", PUBLIC)))
    for (const f of readdirSync(new URL(`tiles/${ix}/`, PUBLIC))) files.push(new URL(`tiles/${ix}/${f}`, PUBLIC));
  const district = JSON.parse(readFileSync(files[0]));
  for (const f of files) {
    const data = f === files[0] ? district : JSON.parse(readFileSync(f));
    for (const l of data.lots) if (!lots.has(l.id)) lots.set(l.id, l.p);
    for (const [name, path, w] of data.roads) for (let i = 1; i < path.length; i++) {
      const key = [path[i - 1], path[i]].map(String).sort().join("/");
      if (!roads.has(key)) roads.set(key, [name, [path[i - 1], path[i]], w]);
    }
  }
  const region = JSON.parse(readFileSync(new URL("block.json", PUBLIC))).region, blocks = [];
  // plaza.js keeps its layout to itself, so read the tables out of the source.
  const plaza = readFileSync(new URL("plaza.js", PUBLIC), "utf8");
  for (const [name, r] of [["UMBRELLAS", 1.5], ["TUBS", 0.7], ["BOULDERS", 0.9], ["SIGNALS", 0.4], ["LAMPS", 0.4]]) {
    const table = new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n\\]);`).exec(plaza);
    for (const [x, z] of Function("return " + table[1])()) blocks.push([x, z, r]);
  }
  // Kiosks, subway stair, sidewalk clock and the Worth Monument.
  blocks.push([53.2, -14.8, 4], [74, -111.6, 2.2], [81, -63.5, 1.6], [81, -60.5, 1.6], [48.3, -107.8, 0.8], [82.7, -195.4, 5.6]);
  // Lampposts that street.js stands along the resident district.
  let id = 0;
  for (const [name, pts, width] of district.roads) for (let j = 1; j < pts.length; j++) {
    const [x, z] = pts[j - 1], [u, v] = pts[j], len = Math.hypot(u - x, v - z);
    if (len < 32) continue;
    const a = (u - x) / len, b = (v - z) / len, w = (width || (/AVE|BROADWAY|23 ST/.test(name) ? 17 : 9.1)) / 2 + 0.72;
    for (const side of [-1, 1]) for (let i = 17; i < len - 12; i += 28)
      if ((i + id) % 3 === 0) blocks.push([x + a * i + b * w * side, z + b * i - a * w * side, 0.3]);
    id++;
  }
  const ground = new Ground({ roads: [...roads.values()], lots: [...lots.values()], region, kerbs, blocks }),
    nodes = new Grid(32), items = [], report = {};
  for (const [, ends, w] of roads.values()) for (const p of ends) nodes.add([...p, w], ...p);
  const corner = (x, z, reach = 60) => {
    let best = null, far = reach;
    for (const n of nodes.near(x, z, reach)) {
      const d = Math.hypot(n[0] - x, n[1] - z);
      if (d < far) [best, far] = [n, d];
    }
    return best;
  };

  // Each layer sits a little off the kerbs as a whole (the projections
  // differ). Compare how far its points lie behind kerbs that face each way.
  function drift(points) {
    const sums = [0, 0, 0, 0, 0], list = points.map(([x, z]) => kerbs.at(x, z, 5)).filter((k) => k && k.d < 4);
    list.sort((a, b) => a.d - b.d);
    const mid = list[list.length >> 1]?.d ?? 0;
    // Normal equations for d = mid + drift . n
    for (const { d, nx, nz } of list) {
      if (Math.abs(d - mid) > 2) continue;
      sums[0] += nx * nx; sums[1] += nx * nz; sums[2] += nz * nz; sums[3] += nx * (d - mid); sums[4] += nz * (d - mid);
    }
    const [a, b, c, p, q] = sums, det = a * c - b * b;
    return det ? [(p * c - q * b) / det, (q * a - p * b) / det] : [0, 0];
  }

  // Put one layer down. `kerb` = [least, most] metres from kerb to centre.
  function layer(kind, rows, { kerb = [0.5, 9], shape, limit = 4, make, steer = true, prepare }) {
    const points = rows.map((r) => r.at), [ox, oz] = steer ? drift(points) : [0, 0],
      r = (report[kind] ??= { surveyed: 0, onRoad: 0, inBuilding: 0, nudged: 0, dropped: 0, placed: 0 });
    r.drift = [+ox.toFixed(2), +oz.toFixed(2)];
    for (const row of rows) {
      let [x, z] = row.at;
      if (x < W || x > E || z < N || z > S) continue;
      r.surveyed++;
      x -= ox; z -= oz;
      const first = ground.road(x, z), off = !!first && first.d < 0, inBuilding = ground.building(x, z);
      if (off) r.onRoad++;
      else if (inBuilding) r.inBuilding++;
      const from = [x, z];
      if (prepare) [x, z] = prepare(x, z);
      // Stand as far behind the drawn kerb as the survey has it behind the true one.
      const true_ = kerbs.at(x, z), seen = ground.road(x, z);
      if (seen && (seen.d < 4 || kerb[1] < 9)) {
        const want = Math.min(kerb[1], Math.max(kerb[0], true_ ? true_.d : seen.d)), move = want - seen.d;
        if (Math.abs(move) < 6) { x += seen.nx * move; z += seen.nz * move; }
      }
      const face = ground.road(x, z, 40) ?? { nx: 1, nz: 0 }, a = Math.atan2(face.nx, face.nz),
        spot = settle(ground, x, z, shape(a, row), limit);
      if (!spot) { r.dropped++; continue; }
      const moved = Math.hypot(spot[0] - from[0], spot[1] - from[1]);
      if (off || inBuilding) r.nudged++;
      (r.moves ??= []).push(moved);
      for (const disc of shape(a, row)(spot[0], spot[1])) ground.take(...disc);
      items.push({ kind, x: spot[0], z: spot[1], a, ...make?.(row, a, spot) });
      r.placed++;
    }
  }
  const at = (r, x = "longitude", z = "latitude") => ({ ...r, at: project(r[x], r[z]) }),
    along = (l, d) => (a) => line(a + Math.PI / 2, l, d);

  // Largest first, so small things make room.
  const stairs = entrances.filter((e) => /^Stair/.test(e.entrance_type)).map((e) => at(e, "entrance_longitude", "entrance_latitude"))
    // The block around the spawn has its own stair.
    .filter((e) => !ground.local(...e.at));
  // Stairs go down toward the crossing they serve (checked on Street View at
  // three 28 St stations); the survey itself gives no direction.
  layer("stair", stairs, {
    kerb: [1.45, 9], limit: 6, steer: false, shape: along(5.4, 1.9),
    make: (e, a, [x, z]) => {
      const n = corner(x, z), t = a + Math.PI / 2, s = n && (n[0] - x) * Math.sin(t) + (n[1] - z) * Math.cos(t) < 0 ? -1 : 1;
      return { a: t + (s < 0 ? Math.PI : 0), name: e.constituent_station_name ?? e.stop_name };
    },
  });
  layer("shelter", shelters.map((r) => at(r)), { kerb: [1.7, 4], limit: 5, shape: along(4.4, 1.55), make: () => ({}) });
  layer("news", stands.map((r) => at(r)), { kerb: [1.3, 5], limit: 5, shape: along(3.8, 1.6) });
  // Hydrants are all drawn eight feet off the kerb line; they really stand
  // just behind it.
  layer("hydrant", hydrants.map((r) => at(r)), { kerb: [0.55, 0.55], shape: () => line(0, 0.5, 0.5) });
  layer("link", links.filter((l) => l.link_installation_status === "Live").map((r) => at(r)), {
    kerb: [0.95, 3], shape: (a) => line(a, 1, 0.4), make: (l) => ({ type: /5G/.test(l.planned_kiosk_type) ? 1 : 0 }),
  });
  layer("tree", trees.filter((t) => t.status === "Alive" && !ground.local(...project(t.longitude, t.latitude))).map((r) => at(r)), {
    kerb: [0.65, 9], limit: 3, shape: () => line(0, 0.6, 0.6),
    make: (t) => ({ h: treeHeight(t.spc_common, t.tree_dbh) * 10, tone: tone(t.spc_common) }),
  });

  // Rows that belong to the kerb lane or the furnishing strip: bike share
  // stations and corrals. Slide each to fit between the crossings.
  function rows(kind, list, { pitch, depth, count, street, least = 3 }) {
    const r = (report[kind] = { surveyed: 0, dropped: 0, placed: 0, shortened: 0, units: 0 });
    for (const row of list) {
      const [x, z] = row.at;
      if (x < W || x > E || z < N || z > S) continue;
      r.surveyed++;
      const seen = ground.road(x, z, 14), want = count(row), s = seen?.strip, real = kerbs.at(x, z),
        // Shallower than this and passing traffic would drive through the bikes.
        lane = s && s.half > 4.7 && (street || (real && real.d < 0.3)), offset = s && s.half + (lane ? -depth / 2 - 0.15 : depth / 2 + 0.4);
      if (!s) { r.dropped++; continue; }
      const a = Math.atan2(seen.nx, seen.nz), run = seen.side,
        spot = (k) => [s.a[0] + s.u * k - s.v * offset * run, s.a[1] + s.v * k + s.u * offset * run],
        good = (k) => {
          if (k < 3 || k > s.l - 3) return false;
          const p = spot(k), disc = [[...p, pitch * 0.5]];
          if (!ground.clear(disc, lane)) return false;
          if (lane) for (const o of ground.strips.near(...p, 4)) {
            if (o === s) continue;
            const dx = p[0] - o.a[0], dz = p[1] - o.a[1], q = dx * o.u + dz * o.v;
            // Another street crosses here, not the next piece of this one.
            if (Math.abs(o.u * s.u + o.v * s.v) < 0.9 && q > 0 && q < o.l && Math.abs(dz * o.u - dx * o.v) < o.half + 4) return false;
          }
          return true;
        };
      // Work outward from the surveyed middle, stepping over tree beds and
      // hydrants as the real plates do, until every unit has a place.
      const slots = [], start = Math.min(Math.max(seen.along, 0), s.l);
      for (let i = 0, misses = 0; slots.length < want && i < 160 && misses < 40; i++) {
        const k = start + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * pitch;
        good(k) ? (slots.push(k), (misses = 0)) : misses++;
      }
      slots.sort((p, q) => p - q);
      const runs = [];
      for (const k of slots) runs.length && k - runs.at(-1).at(-1) < pitch * 1.01 ? runs.at(-1).push(k) : runs.push([k]);
      const kept = runs.filter((q) => q.length >= least), units = kept.reduce((n, q) => n + q.length, 0);
      if (!units) { r.dropped++; continue; }
      if (units < want) r.shortened++;
      kept.forEach((q, i) => {
        const p = spot((q[0] + q.at(-1)) / 2);
        for (const k of q) ground.take(...spot(k), pitch * 0.5);
        items.push({ kind, x: p[0], z: p[1], a, n: q.length, post: +!i });
      });
      r.units += units;
      r.wanted = (r.wanted ?? 0) + want;
      r[lane ? "lane" : "walk"] = (r[lane ? "lane" : "walk"] ?? 0) + 1;
      r.placed++;
    }
  }
  // City design manual: ten-foot plates of four docks, six feet with bikes.
  rows("dock", gbfs.data.stations.map((s) => at(s, "lon", "lat")), { pitch: 0.762, depth: 1.83, count: (s) => s.capacity });
  // Each corral row is one rack; neighbours stand about 3 m apart.
  rows("corral", racks.filter((r) => r.program === "Bike Corral").map((r) => at(r)), { pitch: 1.52, depth: 1.8, count: () => 2, street: true, least: 1 });

  layer("bench", seats.filter((s) => s.asset_subtype !== "UNKNOWN BENCH").map((r) => at(r)), {
    kerb: [1.2, 9], shape: along(2.4, 0.55),
    make: (s) => ({ type: /LEAN/.test(s.asset_subtype) ? 2 : /BACKED/.test(s.asset_subtype) ? 0 : 1 }),
  });
  layer("rack", racks.filter((r) => r.program !== "Bike Corral").map((r) => at(r)), {
    kerb: [0.6, 5], limit: 3, shape: along(0.9, 0.3), make: (r) => ({ type: RACK(r.racktype) }),
  });
  // Baskets are plotted well back from the crossing, inside the corner lot:
  // walk each one out toward the crossing until it reaches the kerb.
  layer("basket", baskets.map((r) => at(r)), {
    kerb: [0.65, 1.6], limit: 6, steer: false, shape: () => line(0, 0.7, 0.7), make: (b) => ({ type: BASKET(b.baskettype) }),
    prepare: (x, z) => {
      const n = corner(x, z), l = n && Math.hypot(n[0] - x, n[1] - z);
      for (let s = 0; n && s < l; s += 0.25) {
        const X = x + ((n[0] - x) * s) / l, Z = z + ((n[1] - z) * s) / l, k = ground.road(X, Z);
        if (k && k.d < 1) return [X, Z];
      }
      return [x, z];
    },
  });

  // Every tile inside the coverage exists, so the client never asks in vain.
  const size = world.tileSize, tiles = pack(items, size), out = new URL("furniture/", PUBLIC);
  rmSync(out, { recursive: true, force: true });
  let bytes = 0;
  for (let ix = Math.floor(W / size); ix * size <= E; ix++) {
    mkdirSync(new URL(ix + "/", out), { recursive: true });
    for (let iz = Math.floor(N / size); iz * size <= S; iz++) {
      const text = JSON.stringify(tiles.get(ix + "/" + iz) ?? {});
      bytes += text.length;
      writeFileSync(new URL(`${ix}/${iz}.json`, out), text);
    }
  }
  for (const r of Object.values(report)) {
    r.moves?.sort((a, b) => a - b);
    if (r.moves) r.moved = [0.5, 0.9].map((q) => +(r.moves[Math.floor(r.moves.length * q)] ?? 0).toFixed(2)).join(" / ");
    delete r.moves;
  }
  console.table(report);
  console.log(items.length, "items,", bytes, "bytes,", tiles.size, "tiles in use");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
