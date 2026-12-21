import fs from "node:fs";
async function data(id, query) {
  const r = await fetch(
    "https://data.cityofnewyork.us/resource/" +
      id +
      ".geojson?" +
      new URLSearchParams({ $limit: 9000, $where: query }),
  );
  return (await r.json()).features;
}
const xy = ([x, y]) => [
  +((x + 73.99) * 84460).toFixed(2),
  +((40.741 - y) * 111054).toFixed(2),
];
const lots = (
  await data("5zhs-2jue", "within_box(the_geom,40.748,-73.996,40.736,-73.982)")
).map(({ properties: p, geometry: g }) => ({
  id: +p.doitt_id,
  h: Math.max(3, Math.round(p.height_roof * 0.3048) || 15),
  p: g.coordinates[0][0].map(xy),
}));
const roads = (
  await data(
    "inkn-q76z",
    'intersects(the_geom, "POLYGON((-73.998 40.735,-73.980 40.735,-73.980 40.749,-73.998 40.749,-73.998 40.735))")',
  )
)
  .filter((f) => f.properties.rw_type == "1")
  .map((f) => [f.properties.stname_label, f.geometry.coordinates[0].map(xy)]);
console.log(
  lots.length,
  roads.length,
  new Set(lots.map((l) => l.id)).size,
  lots
    .filter((l) => l.p.some(([x, z]) => Math.hypot(x - 47, z + 32) < 14))
    .map((l) => [l.id, l.h]),
);
fs.writeFileSync("public/city.json", JSON.stringify({ lots, roads }));
