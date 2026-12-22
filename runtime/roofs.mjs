// Writes public/roofs.json: what the city knows about each building's roof.
// NYC Open Data: building footprints (5zhs-2jue) give the year built, PLUTO
// (64uk-42ks) the floor area, drinking water tank inspections (gjm4-k24g) the
// roof tanks, and cooling tower registrations (y4fw-iqfr) the cooling towers.
// Row: lot id -> [year, tanks, cooling towers, percent of the full box that is
// really floor space (0 unknown), ...edges of the polygon that face a street].
import fs from "node:fs";
const root = new URL("../public/", import.meta.url), lots = new Map(), roads = new Map();
const take = (d) => {
  for (const l of d.lots) lots.set(l.id, l);
  for (const r of d.roads) roads.set(JSON.stringify(r[1]), r);
};
const read = (name) => JSON.parse(fs.readFileSync(new URL(name, root)));
take(read("city.json"));
for (const file of fs.readdirSync(new URL("tiles/", root), { recursive: true }))
  if (file.endsWith(".json")) take(read("tiles/" + file));

async function rows(id, select, where, extra = {}) {
  const q = new URLSearchParams({ $select: select, $where: where, $limit: 50000, ...extra });
  const r = await fetch(`https://data.cityofnewyork.us/resource/${id}.json?${q}`);
  if (!r.ok) throw Error(id + " " + r.status + " " + (await r.text()).slice(0, 200));
  return r.json();
}
let west = 1e9, east = -1e9, north = 1e9, south = -1e9;
for (const l of lots.values()) for (const [x, z] of l.p) {
  west = Math.min(west, x); east = Math.max(east, x); north = Math.min(north, z); south = Math.max(south, z);
}
const lat = (z) => (40.741 - z / 111054).toFixed(5), lon = (x) => (x / 84460 - 73.99).toFixed(5);
const [prints, pluto, tanks, towers] = await Promise.all([
  rows("5zhs-2jue", "doitt_id,bin,construction_year,mappluto_bbl", `within_box(the_geom,${lat(north - 60)},${lon(west - 60)},${lat(south + 60)},${lon(east + 60)})`),
  rows("64uk-42ks", "bbl,bldgarea,numfloors,numbldgs", "borough='MN'"),
  rows("gjm4-k24g", "bin,max(tank_num::number) as n", "borough='MANHATTAN'", { $group: "bin" }),
  rows("y4fw-iqfr", "bin,sum(activeequipment::number) as n", "borough='Manhattan'", { $group: "bin" }),
]);
const print = new Map(prints.map((r) => [+r.doitt_id, r])), lot = new Map(pluto.map((r) => [String(parseInt(r.bbl)), r])),
  tank = new Map(tanks.map((r) => [r.bin, +r.n || 1])), tower = new Map(towers.map((r) => [r.bin, +r.n || 0]));

const area = (p) => p.reduce((s, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * z; }, 0) / 2;
const cross = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
const all = [...lots.values()].map((l) => {
  const xs = l.p.map((q) => q[0]), zs = l.p.map((q) => q[1]);
  return { ...l, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
});
const legs = [...roads.values()].flatMap(([, path, width = 9.1]) => path.slice(1).map((b, i) => [path[i], b, width]));
function street(l, i, near, ways) {
  const a = l.p[i], b = l.p[(i + 1) % l.p.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 1.2) return false;
  const turn = Math.sign(area(l.p)) || 1, nx = ((b[1] - a[1]) / len) * turn, nz = (-(b[0] - a[0]) / len) * turn,
    m = [(a[0] + b[0]) / 2 + nx * 0.05, (a[1] + b[1]) / 2 + nz * 0.05];
  return ways.some(([c, d, width]) => {
    const far = [m[0] + nx * (width / 2 + 13), m[1] + nz * (width / 2 + 13)];
    return cross(m, far, c, d) && !near.some((o) => o.p.some((p, k) => cross(m, far, p, o.p[(k + 1) % o.p.length])));
  });
}
const out = {}, tally = { matched: 0, tanks: 0, towers: 0, stepped: 0 };
for (const l of all) {
  const [x0, z0, x1, z1] = l.box, r = print.get(l.id), p = r && lot.get(String(parseInt(r.mappluto_bbl))),
    near = all.filter((o) => o !== l && o.box[2] > x0 - 25 && o.box[0] < x1 + 25 && o.box[3] > z0 - 25 && o.box[1] < z1 + 25),
    ways = legs.filter(([a, b]) => Math.max(a[0], b[0]) > x0 - 40 && Math.min(a[0], b[0]) < x1 + 40 && Math.max(a[1], b[1]) > z0 - 40 && Math.min(a[1], b[1]) < z1 + 40),
    full = Math.abs(area(l.p)) * 10.7639 * (+p?.numfloors || 0),
    fill = p && +p.numbldgs === 1 && full ? Math.min(100, Math.round((100 * p.bldgarea) / full)) : 0;
  const row = [+r?.construction_year || 0, tank.get(r?.bin) ?? 0, tower.get(r?.bin) ?? 0, fill];
  tally.matched += !!r; tally.tanks += row[1] > 0; tally.towers += row[2] > 0; tally.stepped += fill > 0 && fill < 90 && l.h > 45;
  l.p.forEach((_, i) => street(l, i, near, ways) && row.push(i));
  out[l.id] = row;
}
fs.writeFileSync(new URL("roofs.json", root), JSON.stringify(out));
console.log(all.length, tally);
