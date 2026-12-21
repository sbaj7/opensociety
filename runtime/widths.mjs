// Annotate base roads with surveyed NYC roadway dimensions (curb to curb).
// Source: NYC Street Centerline (CSCL) inkn-q76z, fields streetwidth (ft),
// number_travel_lanes, number_park_lanes and trafdir.
// Each road becomes [name, path, widthMeters, travelLanes, parkingLanes, oneWay].
// Readers that only use [name, path] are unaffected.
// Usage: node runtime/widths.mjs [segments.geojson]
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const xy = ([x, y]) => [(x + 73.99) * 84460, (40.741 - y) * 111054];
let features;
if (process.argv[2])
  features = JSON.parse(readFileSync(process.argv[2], "utf8")).features;
else {
  const q = new URLSearchParams({
    $select:
      "the_geom,stname_label,trafdir,streetwidth,number_travel_lanes,number_park_lanes,rw_type",
    $where:
      "intersects(the_geom,'POLYGON((-74.004 40.729,-73.974 40.729,-73.974 40.756,-74.004 40.756,-74.004 40.729))')",
    $limit: 50000,
  });
  const r = await fetch(
    "https://data.cityofnewyork.us/resource/inkn-q76z.geojson?" + q,
  );
  features = (await r.json()).features;
}
const segments = [];
for (const { properties: p, geometry: g } of features) {
  if (p.rw_type !== "1" || !g) continue;
  const lines =
    g.type === "MultiLineString" ? g.coordinates : [g.coordinates];
  const ft = Number(p.streetwidth);
  for (const line of lines)
    segments.push({
      name: p.stname_label,
      pts: line.map(xy),
      width: ft > 0 ? +(ft * 0.3048).toFixed(2) : 0,
      lanes: Number(p.number_travel_lanes) || 0,
      park: Number(p.number_park_lanes) || 0,
      oneWay: p.trafdir === "TW" ? 0 : 1,
    });
}
function distance([x, z], pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = pts[i - 1],
      [u, v] = pts[i],
      dx = u - a,
      dz = v - b,
      t = Math.max(
        0,
        Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)),
      );
    best = Math.min(best, Math.hypot(x - a - dx * t, z - b - dz * t));
  }
  return best;
}
// Typical Manhattan roadways when the survey has no width for a segment.
function fallback(name) {
  if (/AVE|BROADWAY|AMERICAS/.test(name)) return [17, 4, 2, 1];
  if (/\b(14|23|34|42|57) ST/.test(name)) return [18, 4, 2, 0];
  return [9.1, 1, 2, 1];
}
let matched = 0,
  total = 0;
function annotate(road) {
  const [name, path] = road;
  total++;
  let best = null,
    score = Infinity;
  for (let i = 1; i < path.length; i++) {
    const mid = [
      (path[i - 1][0] + path[i][0]) / 2,
      (path[i - 1][1] + path[i][1]) / 2,
    ];
    for (const s of segments) {
      const d = distance(mid, s.pts) + (s.name === name ? 0 : 25);
      if (d < score && s.width) {
        score = d;
        best = s;
      }
    }
  }
  const dims =
    best && score < 6
      ? (matched++, [best.width, best.lanes, best.park, best.oneWay])
      : fallback(name || "");
  return [name, path, ...dims];
}
function rewrite(file) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  data.roads = data.roads.map((r) => annotate(r.slice(0, 2)));
  writeFileSync(file, JSON.stringify(data));
}
rewrite("public/city.json");
for (const ix of readdirSync("public/tiles"))
  for (const f of readdirSync("public/tiles/" + ix))
    rewrite("public/tiles/" + ix + "/" + f);
console.log({ segments: segments.length, roads: total, matched });
