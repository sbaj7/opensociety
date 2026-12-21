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
function clip(ring) {
  const [x0, z0, x1, z1] = REGION;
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
// Drop vertices that deviate less than 3 cm.
function simplify(ring) {
  return ring.filter((p, i) => {
    const a = ring.at(i - 1),
      b = ring[(i + 1) % ring.length],
      len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) return false;
    return (
      Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) /
        len >
      0.03
    );
  });
}
const round = (r) => r.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
async function layer(id) {
  const { features } = await get(id, `intersects(the_geom,'${poly}')`);
  return features.flatMap(({ geometry }) =>
    geometry.coordinates
      .map((rings) =>
        rings
          .map((r) => round(simplify(clip(r.slice(0, -1).map(xy)))))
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
