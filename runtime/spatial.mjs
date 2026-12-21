// The native district owns one simulation and replays committed edits in revision order.
import { Pool } from "pg";
import { DatabaseSync } from "node:sqlite";
import { start } from "../dedicated/server.mjs";
import { Room } from "../src/room.js";
import { indexLot, lots } from "../src/simulation.js";
import { sandbox } from "../src/sandbox.js";
export async function spatial({
  pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }),
  dbPath = "programs.sqlite",
  host = "127.0.0.1",
  port = 8080,
  udpPort = port,
} = {}) {
  const query = async (sql, values = []) =>
    (await pool.query(sql, values)).rows[0].result;
  const extra = await pool.query(
    "select id::integer as id,h,p from world.lots",
  );
  for (const l of extra.rows) if (!lots.has(l.id)) indexLot(l);
  const initial = await query("select world.snapshot() result");
  const db = new DatabaseSync(dbPath);
  const room = new Room(
    (q, ...args) => db.prepare(q).all(...args),
    await sandbox(),
  );
  room.latest.clear();
  room.rev = 0;
  for (const row of initial) {
    room.latest.set(row.lot, row);
    room.rev = Math.max(room.rev, row.rev);
  }
  room.history = (lot, before) =>
    query("select world.history($1,$2) result", [
      lot,
      before ?? Number.MAX_SAFE_INTEGER,
    ]);
  room.since = (after) => query("select world.since($1) result", [after]);
  let queue = Promise.resolve();
  function sync() {
    queue = queue
      .catch(() => {})
      .then(async () => {
        let rows;
        do {
          rows = await room.since(room.rev);
          for (const row of rows) {
            room.latest.set(row.lot, row);
            room.rev = row.rev;
            room.broadcast({ edit: row });
          }
        } while (rows.length === 500);
      });
    return queue;
  }
  room.build = async ({
    lot,
    height,
    color,
    tiers = [],
    expectedRev,
    restoreRev,
  }) => {
    if (
      !Number.isSafeInteger(lot) ||
      !Number.isSafeInteger(expectedRev) ||
      expectedRev < 0
    )
      return { error: "Expected lot and expectedRev" };
    try {
      const row =
        restoreRev !== undefined
          ? await query("select world.restore($1,$2,$3) result", [
              lot,
              expectedRev,
              restoreRev,
            ])
          : await query("select world.edit($1,$2,$3,$4,$5) result", [
              lot,
              expectedRev,
              height,
              color,
              JSON.stringify(tiers),
            ]);
      await sync();
      return row;
    } catch (e) {
      if (e.code?.startsWith("22")) return { error: "Invalid edit" };
      throw e;
    }
  };
  const api = async (req) => {
    const pathname = new URL(req.url).pathname;
    const match = /^\/tiles\/(-?\d{1,5})\/(-?\d{1,5})\.json$/.exec(pathname);
    if (match && req.method === "GET") {
      const x = +match[1] * 256,
        z = +match[2] * 256;
      const tile = await query("select world.tile($1,$2,$3,$4) result", [
        x,
        z + 256,
        x + 256,
        z,
      ]);
      for (const l of tile.lots) if (!lots.has(l.id)) indexLot(l);
      return Response.json(tile, { headers: { "cache-control": "no-cache" } });
    }
  };
  const server = await start({ host, port, udpPort, room, api });
  let busy = false;
  const watcher = setInterval(async () => {
    if (!busy && room.clients.size) {
      busy = true;
      try {
        await sync();
      } catch {
        console.warn("Spatial sync unavailable");
      } finally {
        busy = false;
      }
    }
  }, 1000);
  return {
    ...server,
    async close() {
      clearInterval(watcher);
      await server.close();
      await queue.catch(() => {});
      db.close();
      await pool.end();
    },
  };
}
if (import.meta.main) {
  const server = await spatial({
    port: Number(process.env.PORT || 8090),
    host: process.env.HOST,
    dbPath: process.env.DB_PATH,
  });
  console.log("opensociety spatial server", server.port, server.udpPort);
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => server.close());
}
