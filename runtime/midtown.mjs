// Extend the existing base northward or southward without replacing any authored state.
// Run from the repository root. NYC Open Data building footprints and CSCL.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const read = path => JSON.parse(readFileSync(path, "utf8"));
const world = read("public/world.json");
const base = read("public/city.json"), district = read("src/district.json");
const existing = new Map([...base.lots, ...district].map(l => [l.id, l]));
// Pass "village" for the adjoining strip through Houston Street.
const village = process.argv[2] === "village";
const [firstRow,lastRow] = village ? [3,7] : [-10,-5];
const area = village
  ? "POLYGON((-74.001 40.723,-73.977 40.723,-73.977 40.732,-74.001 40.732,-74.001 40.723))"
  : "POLYGON((-74.001 40.752,-73.977 40.752,-73.977 40.763,-74.001 40.763,-74.001 40.752))";
async function load(id, fields, order, extra = "") {
  const query = new URLSearchParams({
    $select: fields, $where: "intersects(the_geom,'" + area + "')" + extra,
    $order: order, $limit: 10001,
  });
  const response = await fetch("https://data.cityofnewyork.us/resource/" + id + ".geojson?" + query);
  if (!response.ok) throw Error(id + " " + response.status);
  const { features } = await response.json();
  if (!features.length || features.length > 10000) throw Error("Unexpected dataset size");
  return features;
}
const buildings = await load("5zhs-2jue", "the_geom,doitt_id,height_roof", "doitt_id");
const streets = await load("inkn-q76z", "the_geom,stname_label,trafdir,streetwidth,number_travel_lanes,number_park_lanes,rw_type,physicalid", "physicalid", " AND rw_type='1'");
const xy = ([x,y]) => [
  +((x-world.origin.longitude)*84460).toFixed(2),
  +((world.origin.latitude-y)*111054).toFixed(2),
];
const tiles = new Map();
function distribute(path, add) {
  const xs = path.map(p=>p[0]), zs = path.map(p=>p[1]);
  const cell = n => Math.floor(n/world.tileSize);
  for (let i=Math.max(-4,cell(Math.min(...xs))); i<=Math.min(4,cell(Math.max(...xs))); i++)
    for (let j=Math.max(firstRow,cell(Math.min(...zs))); j<=Math.min(lastRow,cell(Math.max(...zs))); j++) {
      const name = "public/tiles/"+i+"/"+j+".json";
      if (!tiles.has(name)) tiles.set(name, existsSync(name) ? read(name) : {lots:[],roads:[]});
      add(tiles.get(name));
    }
}
const start = district.length;
for (const {geometry:g,properties:r} of buildings) {
  const id = Number(r.doitt_id);
  const lot = existing.get(id) ?? {
    id, h: Math.min(500,Math.max(3, Math.round(r.height_roof*.3048)||15)),
    p: g.coordinates[0][0].map(xy),
  };
  if (!Number.isSafeInteger(id) || id<=0 || lot.p.length<4) throw Error("Invalid footprint");
  if (!existing.has(id)) {
    district.push(lot);
    existing.set(id,lot);
  }
  distribute(lot.p, t => {
    if (!t.lots.some(l=>l.id===id)) t.lots.push(lot);
  });
}
for (const {geometry:g,properties:r} of streets) {
  for (const line of g.coordinates) {
    const path = line.map(xy);
    const road = [r.stname_label || "Unnamed", path, +(r.streetwidth*.3048).toFixed(2)||0,
      +r.number_travel_lanes||0, +r.number_park_lanes||0, r.trafdir==="TW"?0:1];
    const key = JSON.stringify(path);
    distribute(path, t => {
      if (!t.roads.some(s=>JSON.stringify(s[1])===key)) t.roads.push(road);
    });
  }
}
for (let i=-4;i<=4;i++) for(let j=firstRow;j<=lastRow;j++) distribute([[i*256,j*256]],()=>{});
for (const [file,tile] of tiles) writeFileSync(file,JSON.stringify(tile));
if (village) world.coverage[3] = Math.max(world.coverage[3],1999);
else world.coverage[1] = Math.min(world.coverage[1],-2443);
writeFileSync("public/world.json",JSON.stringify(world,null,2)+"\n");
writeFileSync("src/district.json",JSON.stringify(district));
console.log({added:district.length-start, streets:streets.length, tiles:tiles.size});
