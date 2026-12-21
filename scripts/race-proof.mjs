import { definition, variant } from "../examples/moving-finish.mjs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
// This integration test publishes a race and leaves its revised course live.
// Run in a test room with Tideglass installed. Never replace unrelated code.
assert(
  process.argv[3] === "--publish",
  "Supply an origin and --publish to change the course",
);
const origin = new URL(process.argv[2]).origin,
  log = [];
const get = async (path) => await (await fetch(origin + path)).json();
assert.equal((await get("/health")).rulesVersion, 1);
const existing = (await get("/world?id=moving-finish"))[0];
if (existing)
  assert(
    [definition.source, variant(1).source].includes(existing.source) &&
      !existing.disabled,
  );
const drivers = [0, 1].map((i) => {
  const socket = new WebSocket(origin.replace(/^http/, "ws") + "/play");
  const d = { socket, gas: 0, send: (m) => socket.send(JSON.stringify(m)) };
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.self) {
      d.id = m.self;
      d.send({ select: "tideglass" });
    }
    if (m.players) d.p = m.players.find((p) => p.id === d.id);
    if (m.frames) d.frame = m.frames.find((f) => f.id === definition.id);
  };
  return d;
});
const beat = setInterval(() => {
  for (const d of drivers)
    if (d.socket.readyState === 1)
      d.send({ gas: d.gas, turn: 0, brake: false });
}, 120);
async function wait(event, test, limit = 6000) {
  const end = Date.now() + limit;
  while (!drivers.every(test)) {
    if (Date.now() > end)
      throw Error(event + JSON.stringify(drivers.map((d) => d.frame?.hud)));
    await delay(20);
  }
  const detail = {
    event,
    time: new Date().toISOString(),
    drivers: drivers.map((d) => ({
      session: d.id.slice(0, 8),
      speed: d.p.speed,
      rev: d.frame?.rev,
      joined: d.frame?.joined,
      hud: d.frame?.hud,
      gate: d.frame?.parts?.[0].at,
    })),
  };
  console.error(
    event,
    detail.drivers.map((p) => p.hud),
  );
  log.push(detail);
}
async function post(def) {
  const r = await fetch(origin + "/world", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(def),
  });
  if (!r.ok) throw Error(r.status + " " + (await r.text()));
  return (await r.json()).rev;
}
try {
  await wait("Both connected", (d) => d.p?.module === "tideglass");
  const first = existing?.rev ?? (await post(definition));
  await wait("Course visible", (d) => d.frame?.rev === first);
  for (const d of drivers) d.send({ join: definition.id });
  await wait("Joined", (d) => d.frame?.joined);
  for (const d of drivers) d.send({ action: true });
  await wait("Timers running", (d) => d.frame?.hud.includes("W drive"));
  for (const d of drivers) d.gas = 1;
  await wait("Driving", (d) => d.p.speed > 8);
  const next = await post(
    variant(first, existing?.source === variant(1).source ? 55 : 95),
  );
  await wait(
    "Finish moved during play",
    (d) =>
      d.frame?.joined &&
      d.frame.rev === next &&
      d.frame.hud.includes("GATE MOVED") &&
      d.p.speed > 0,
  );
  drivers[0].send({ key: "g" });
  await wait(
    "Boost changed one driver",
    (d) => drivers[0].p.speed > drivers[1].p.speed + 6,
  );
  await wait("Both finished", (d) => d.frame?.hud.startsWith("FINISH"), 11000);
  console.log(JSON.stringify({ origin, log }, null, 2));
} finally {
  clearInterval(beat);
  drivers.forEach((d) => d.socket.close());
}
