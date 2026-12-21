import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";
import { spatial } from "./spatial.mjs";
import { world } from "../sdk/index.mjs";
import { once } from "node:events";
import { WebSocket } from "ws";
test(
  "real PostGIS tile, HTTP edit, WS fanout, reopen, restore",
  { timeout: 15000 },
  async (t) => {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    const pool = {
      query: (...args) => client.query(...args),
      end: async () => {},
    };
    let s;
    t.after(async () => {
      await s?.close();
      await client.query("ROLLBACK");
      await client.end();
    });
    await client.query("BEGIN");
    const open = async () => {
      s = await spatial({ pool, dbPath: ":memory:", port: 0 });
      return world("http://127.0.0.1:" + s.port);
    };
    let api = await open();
    const lot = 507159,
      before = (await api.history(lot))[0];
    const tile = await api.tile(43, -31);
    assert(tile.lots.some((r) => r.id === lot));
    const peers = [0, 1].map(
      () => new WebSocket("ws://127.0.0.1:" + s.port + "/play"),
    );
    await Promise.all(peers.map((p) => once(p, "open")));
    const edits = peers.map(
      (p) =>
        new Promise((resolve) =>
          p.on("message", (raw) => {
            const msg = JSON.parse(raw);
            if (msg.edit) resolve(msg.edit);
          }),
        ),
    );
    const row = await api.edit({
      lot,
      expectedRev: before.rev,
      color: "#123456",
      height: 113,
    });
    for (const edit of await Promise.all(edits)) assert.deepEqual(edit, row);
    await assert.rejects(
      api.edit({ lot, expectedRev: before.rev, color: "#654321", height: 100 }),
      (e) => e.status === 409,
    );
    peers.forEach((p) => p.close());
    await s.close();
    s = null;
    api = await open();
    assert.equal((await api.history(lot))[0].rev, row.rev);
    assert.equal(
      (await api.tile(43, -31)).lots.find((r) => r.id === lot).height,
      113,
    );
    const restored = await api.edit({
      lot,
      expectedRev: row.rev,
      restoreRev: before.rev,
    });
    assert.equal(restored.height, before.height);
  },
);
