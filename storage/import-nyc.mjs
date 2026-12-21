import pg from "pg";
import world from "../public/world.json" with { type: "json" };

const args = process.argv.slice(2).map(Number);
const [w, s, e, n] = args;
if (
  args.length !== 4 ||
  !args.every(Number.isFinite) ||
  w >= e ||
  s >= n ||
  w < -74.3 ||
  s < 40.45 ||
  n > 40.95 ||
  e > -73.65
)
  throw Error(
    "Usage: node storage/import-nyc.mjs west south east north (NYC longitude/latitude)",
  );
const poly = `POLYGON((${w} ${s},${e} ${s},${e} ${n},${w} ${n},${w} ${s}))`;
const xy = ([lon, lat]) => [
  +((lon - world.origin.longitude) * 84460).toFixed(2),
  +((world.origin.latitude - lat) * 111054).toFixed(2),
];

async function load(dataset, order, filter = "") {
  const params = new URLSearchParams({
    $where: `intersects(the_geom, "${poly}")${filter}`,
    $order: order,
    $limit: 10001,
  });
  const response = await fetch(
    `https://data.cityofnewyork.us/resource/${dataset}.geojson?${params}`,
    { signal: AbortSignal.timeout(60000) },
  );
  if (!response.ok)
    throw Error(
      dataset +
        " " +
        response.status +
        " " +
        (await response.text()).slice(0, 200),
    );
  const { features } = await response.json();
  if (features.length > 10000)
    throw Error(
      "Split the box into smaller chunks (max 10,000 features per dataset)",
    );
  return features;
}
const [buildings, streets] = await Promise.all([
  load("5zhs-2jue", "doitt_id"),
  load("inkn-q76z", "physicalid", " AND rw_type='1'"),
]);
const lots = buildings.map(({ properties: r, geometry: g }) => ({
  id: Number(r.doitt_id),
  h: Math.min(500, Math.max(3, Math.round(r.height_roof * 0.3048) || 15)),
  p: g.coordinates[0][0].map(xy),
}));
if (lots.some((l) => !Number.isSafeInteger(l.id) || l.id <= 0))
  throw Error("Missing lot identifier");
const roads = streets.flatMap(({ properties: r, geometry: g }) =>
  g.coordinates.map((points) => ({
    label: r.stname_label || r.full_street_name || "Unnamed",
    p: points.map(xy),
  })),
);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query("BEGIN");
  await db.query("LOCK TABLE world.roads IN SHARE ROW EXCLUSIVE MODE");
  const addedLots = await db.query(
    `
 INSERT INTO world.lots(id,h,color,p,geom)
 SELECT id,h,(ARRAY['#dfa38a','#edd6b7','#bc8175','#adbed2','#d9b6a4'])[1+mod(id,5)::int],p,
 ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(
  jsonb_build_object('type','Polygon','coordinates',jsonb_build_array(p))),0)),3))
 FROM jsonb_to_recordset($1) r(id bigint,h int,p jsonb)
 ON CONFLICT(id) DO NOTHING`,
    [JSON.stringify(lots)],
  );
  // Negative IDs are reserved for added roads. The original map uses positive array ordinals.
  const addedRoads = await db.query(
    `
 WITH raw AS (
   SELECT DISTINCT ON (label,p) label,p,ST_SetSRID(ST_GeomFromGeoJSON(
       jsonb_build_object('type','LineString','coordinates',p)),0) AS geom
   FROM jsonb_to_recordset($1) r(label text,p jsonb)
 ), incoming AS MATERIALIZED (
   SELECT DISTINCT ON (label,ST_Normalize(geom)) label,p,geom
   FROM raw ORDER BY label,ST_Normalize(geom),p
 ), fresh AS (
   SELECT i.* FROM incoming i WHERE NOT EXISTS (
     SELECT 1 FROM world.roads r WHERE r.label=i.label AND r.geom && i.geom AND ST_Equals(r.geom,i.geom))
 )
 INSERT INTO world.roads(id,label,p,geom)
 SELECT (SELECT least(0,coalesce(min(id),0)) FROM world.roads)-row_number() OVER(ORDER BY label,p),label,p,geom
 FROM fresh`,
    [JSON.stringify(roads)],
  );
  await db.query("ANALYZE world.roads; ANALYZE world.lots");
  const totals = await db.query(
    "SELECT (SELECT count(*) FROM world.lots) lots, (SELECT count(*) FROM world.roads) roads",
  );
  await db.query("COMMIT");
  console.log({
    fetched: [lots.length, roads.length],
    inserted: [addedLots.rowCount, addedRoads.rowCount],
    total: totals.rows[0],
    bounds: [xy([w, n]), xy([e, s])],
  });
} catch (err) {
  await db.query("ROLLBACK");
  throw err;
} finally {
  await db.end();
}
