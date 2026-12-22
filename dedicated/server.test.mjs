import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createSocket } from "node:dgram";
import { WebSocket } from "ws";
import { start } from "./server.mjs";

async function next(socket, predicate) {
  for (;;) {
    const data = JSON.parse(
      (await once(socket, "message", { signal: AbortSignal.timeout(2200) }))[0],
    );
    if (predicate(data)) return data;
  }
}
async function join(t, server) {
  const ws = new WebSocket("ws://127.0.0.1:" + server.port + "/play");
  const greeting = await next(ws, (m) => m.self);
  const udp = createSocket("udp4");
  udp.bind(0, "127.0.0.1");
  await once(udp, "listening");
  t.after(() => udp.close());
  assert.equal(greeting.udp.port, server.udpPort);
  return {
    ws,
    ...greeting,
    send: (seq, gas, overrides = {}) =>
      udp.send(
        JSON.stringify({
          token: greeting.udp.token,
          gas,
          seq,
          turn: 0,
          brake: false,
          ...overrides,
        }),
        server.udpPort,
        "127.0.0.1",
      ),
  };
}
test(
  "two UDP drivers, sequenced input, endpoint pin, idle braking and WS teardown",
  { timeout: 6000 },
  async (t) => {
    const s = await start({ port: 0, dbPath: ":memory:" });
    t.after(s.close);
    const a = await join(t, s),
      b = await join(t, s);
    assert.notEqual(a.udp.token, b.udp.token);
    const get = (m, p) => m.players?.find((x) => x.id === p.self);
    const both = (m) => get(m, a)?.speed > 0 && get(m, b)?.speed < 0;
    a.send(2, 1, { speed: 777, x: 9000 });
    a.send(1, -1);
    b.send(1, -1);
    const seen = await Promise.all([a, b].map((p) => next(p.ws, both)));
    for (const m of seen) {
      assert(get(m, a).x < 100);
      assert(get(m, a).speed < 20);
      assert(!JSON.stringify(m).includes(b.udp.token));
    }
    const previous = get(seen[0], a).speed;
    b.send(88, -1, { token: a.udp.token });
    a.send(2, -1);
    a.send(4, 99);
    a.send(3, 1);
    await next(b.ws, (m) => get(m, a)?.speed > previous + 1);
    await next(a.ws, (m) => get(m, a)?.speed === 0);
    const closed = once(a.ws, "close");
    a.ws.close();
    await closed;
    await next(b.ws, (m) => m.players?.length === 1);
    assert.equal(s.room.clients.size, 1);
    b.ws.send(JSON.stringify({ gas: 1, turn: 0, brake: false }));
    await next(b.ws, (m) => get(m, b)?.speed > 0);
  },
);
test("HTTP adapter fallback, VM publication and live action", async (t) => {
  const server = await start({
    port: 0,
    dbPath: ":memory:",
    api: (req) =>
      new URL(req.url).pathname === "/tile"
        ? Response.json({ ok: true })
        : undefined,
  });
  t.after(server.close);
  const origin = "http://127.0.0.1:" + server.port;
  assert((await (await fetch(origin + "/tile")).json()).ok);
  assert.equal(
    (
      await fetch(origin + "/health", {
        headers: { Origin: "https://other.invalid" },
      })
    ).status,
    403,
  );
  const { ws } = await join(t, server);
  const response = await fetch(origin + "/world", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: "beam",
      expectedRev: 0,
      name: "Beam",
      x: 94,
      z: -169,
      source:
        '({players,state})=>{if(players.some(p=>p.action))state.on=true;return {hud:state.on?"ON":"OFF",state}}',
    }),
  });
  assert.equal(response.status, 200);
  await next(ws, (m) => m.frames?.some((f) => f.hud === "OFF"));
  ws.send(JSON.stringify({ action: true }));
  await next(ws, (m) => m.frames?.some((f) => f.hud === "ON"));
});

test("standalone host streams southern tiles and indexes their collision footprints", async (t) => {
  const { lots } = await import("../src/simulation.js");
  const server = await start({ port: 0, dbPath: ":memory:" });
  t.after(server.close);
  const origin = "http://127.0.0.1:" + server.port;
  const world = await (await fetch(origin + "/world.json")).json();
  const south = Math.floor(world.coverage[3] / world.tileSize);
  const path = world.tiles.replace("{ix}", 0).replace("{iz}", south);
  const response = await fetch(origin + path);
  assert.equal(response.status, 200);
  const tile = await response.json();
  assert.ok(tile.lots.length > 0);
  for (const lot of tile.lots) assert.deepEqual(lots.get(lot.id), lot);
});
