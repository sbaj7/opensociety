// Bake surveyed ground for the spawn block (5 Ave / Broadway, 22-25 St).
// Source: NYC Planimetric Database (roadbed, sidewalk, plaza, median, open
// space) and the 2015 Street Tree Census. Coordinates are world metres.
// Usage: node runtime/block.mjs
import { writeFileSync } from "node:fs";
const REGION = [-48, -222, 128, 64];
const xy = ([x, y]) => [(x + 73.99) * 84460, (40.741 - y) * 111054];
const poly =
  "POLYGON((-73.9925 40.7393,-73.9865 40.7393,-73.9865 40.7436,-73.9925 40.7436,-73.9925 40.7393))";
async function get(id, query, ext = "geojson") {
  const r = await fetch(
    `https://data.cityofnewyork.us/resource/${id}.${ext}?` +
      new URLSearchParams({ $limit: 5000, $where: query }),
  );
  if (!r.ok) throw Error(id + " " + r.status);
  return r.json();
}
// Sutherland-Hodgman against the region rectangle.
function clip(ring, bounds=REGION) {
  const [x0, z0, x1, z1] = bounds;
  for (const [axis, limit, sign] of [
    [0, x0, 1],
    [0, x1, -1],
    [1, z0, 1],
    [1, z1, -1],
  ]) {
    const out = [],
      ok = (p) => (p[axis] - limit) * sign >= 0;
    ring.forEach((b, i) => {
      const a = ring.at(i - 1);
      if (ok(a) !== ok(b)) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (ok(b)) out.push(b);
    });
    ring = out;
    if (!ring.length) return ring;
  }
  return ring;
}
// Douglas-Peucker, 3 cm tolerance, on a closed ring split at its far point.
function thin(pts) {
  const [a, b] = [pts[0], pts.at(-1)],
    len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
  let far = 0,
    at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i],
      d =
        Math.abs(
          (b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1]),
        ) / len;
    if (d > far) [far, at] = [d, i];
  }
  if (far < 0.03) return [a, b];
  return [...thin(pts.slice(0, at + 1)), ...thin(pts.slice(at)).slice(1)];
}
function simplify(ring) {
  if (ring.length < 4) return ring;
  const d = (p) => Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]),
    k = ring.reduce((m, p, i) => (d(p) > d(ring[m]) ? i : m), 0);
  if (!k) return [];
  return [
    ...thin(ring.slice(0, k + 1)).slice(0, -1),
    ...thin([...ring.slice(k), ring[0]]).slice(0, -1),
  ];
}
const round = (r) => r.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
async function layer(id, bounds) {
  const { features } = await get(id, `intersects(the_geom,'${poly}')`);
  return features.flatMap(({ geometry }) =>
    geometry.coordinates
      .map((rings) =>
        rings
          .map((r) => round(simplify(clip(r.slice(0, -1).map(xy),bounds))))
          .filter((r) => r.length > 2),
      )
      .filter((p) => p.length),
  );
}
const [road, walk, plaza, median, park, trees] = await Promise.all([
  layer("i36f-5ih7"),
  layer("52n9-sdep"),
  layer("ue2e-9jm2"),
  layer("ees7-4ufv"),
  layer("y6ja-fw4f"),
  get(
    "uvpi-gqnh",
    "latitude between 40.7396 and 40.7432 and longitude between -73.9915 and -73.9875 and status='Alive'",
    "json",
  ),
]);
const [x0, z0, x1, z1] = REGION;
const area = (r) =>
  Math.abs(r.reduce((s, p, i) => s + r.at(i - 1)[0] * p[1] - p[0] * r.at(i - 1)[1], 0)) / 2;
// The survey counts street-level plazas as sidewalk. Their long straight edge
// is the original curb line: keep only the sidewalk on its far side.
const within = ([x, z], rings) =>
  rings.reduce(
    (hit, r) =>
      r.reduce((h, [u, w], i) => {
        const [a, b] = r.at(i - 1);
        return b > z !== w > z && x < ((u - a) * (z - b)) / (w - b) + a ? !h : h;
      }, hit),
    false,
  );
for (const [ring] of plaza) {
  let best = 0,
    a,
    b;
  ring.forEach((q, i) => {
    const p = ring.at(i - 1),
      len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len > best) [best, a, b] = [len, p, q];
  });
  const side = (p) =>
      (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]),
    centre = [0, 1].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length),
    sign = Math.sign(side(centre));
  for (let i = walk.length - 1; i >= 0; i--) {
    if (!within(centre, walk[i])) continue;
    if (Math.abs(area(walk[i][0]) - area(ring)) < 5) {
      walk.splice(i, 1);
      continue;
    }
    walk[i] = walk[i]
      .map((r) => {
        const out = [];
        r.forEach((q, k) => {
          const p = r.at(k - 1),
            s = side(p) * sign,
            t = side(q) * sign;
          if (s > 0 !== t > 0) {
            const f = s / (s - t);
            out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
          }
          if (t <= 0) out.push(q);
        });
        return round(out);
      })
      .filter((r) => r.length > 2);
  }
}
// Keep the original road region, but follow the entire park to Madison Ave.
const expanded=[-48,-300,330,64];
const [fullPark,fullWalk]=await Promise.all([layer("y6ja-fw4f",expanded),layer("52n9-sdep",expanded)]);
// Survey landmarks at the west tip of each polygon survive both clip extents.
function extend(list,large,west){
  const matches=([ring])=>Math.abs(Math.min(...ring.map(p=>p[0]))-west)<.015;
  const index=list.findIndex(matches), found=large.filter(matches);
  if(index<0||found.length!==1)throw Error("Check Madison Square geometry at "+west);
  list[index]=found[0];
}
extend(park,fullPark,81.55);
extend(walk,fullWalk,81.55);
extend(walk,fullWalk,96.56);
// A hole can never outgrow its outline; catches bad simplification.
for (const [outer, ...holes] of [...road, ...walk, ...plaza, ...median, ...park])
  if (holes.reduce((s, h) => s + area(h), 0) > area(outer))
    throw Error("hole larger than outline");
const data = {
  region: REGION,
  road,
  walk,
  plaza,
  median,
  park,
  // [x, z, trunk diameter in metres, species]
  trees: trees
    .map((t) => [
      ...round([xy([+t.longitude, +t.latitude])])[0],
      +(t.tree_dbh * 0.0254).toFixed(2),
      t.spc_common,
    ])
    .filter(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1),
};
writeFileSync("public/block.json", JSON.stringify(data));
console.log(
  Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, v.length]),
  ),
  JSON.stringify(data).length,
);
