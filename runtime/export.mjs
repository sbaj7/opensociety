// Bake public base geometry only. Mutable player and program state never leaves the DB.
import { Client } from "pg";
import { mkdir, writeFile } from "node:fs/promises";
import base from "../public/city.json" with { type: "json" };
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const original = new Set(base.lots.map((l) => l.id));
  const extra = new Map();
  const span = 256;
  const { rows } = await db.query(
    "SELECT ST_XMin(e) x0, ST_YMin(e) z0, ST_XMax(e) x1, ST_YMax(e) z1 FROM (SELECT ST_Extent(geom) e FROM world.lots) b",
  );
  const { x0, z0, x1, z1 } = rows[0];
  let count = 0;
  for (let i = Math.floor(x0 / span); i <= Math.floor(x1 / span); i++) {
    await mkdir("public/tiles/" + i, { recursive: true });
    for (let j = Math.floor(z0 / span); j <= Math.floor(z1 / span); j++) {
      const {
        rows: [{ tile }],
      } = await db.query("SELECT world.tile($1,$2,$3,$4) tile", [
        i * span,
        (j + 1) * span,
        (i + 1) * span,
        j * span,
      ]);
      const lots = tile.lots.map(({ id, h, p }) => ({ id, h, p }));
      for (const l of lots) if (!original.has(l.id)) extra.set(l.id, l);
      await writeFile(
        "public/tiles/" + i + "/" + j + ".json",
        JSON.stringify({ lots, roads: tile.roads }),
      );
      count++;
    }
  }
  await writeFile("src/district.json", JSON.stringify([...extra.values()]));
  console.log({ count, extra: extra.size });
} finally {
  await db.end();
}
