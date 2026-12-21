// Usage: node scripts/live-rules-proof.mjs https://your-world.example
// Writes two revisions and a disable revision to relay-proof. No other IDs change.
import { WebSocket } from "ws";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

const origin = new URL(process.argv[2]).origin;
assert(/^https?:/.test(origin), "Supply an HTTP(S) origin");
const id = "relay-proof",
  name = "Relay",
  run = crypto.randomUUID();
const report = {
  origin,
  id,
  started: new Date().toISOString(),
  events: [],
  ok: false,
};
const clients = [];
let interrupted,
  attempted = false;
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    interrupted = signal;
  });
function record(event, detail) {
  report.events.push({ event, time: new Date().toISOString(), ...detail });
}
async function request(body) {
  const response = await fetch(origin + "/world" + (body ? "" : "?id=" + id), {
    signal: AbortSignal.timeout(4500),
    redirect: "error",
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const result = await response.json();
  if (!response.ok)
    throw Error("HTTP " + response.status + ": " + result.error);
  return result;
}
function connect() {
  const ws = new WebSocket(origin.replace(/^http/, "ws") + "/play", {
    handshakeTimeout: 4000,
  });
  const c = { ws, players: [], greetings: 0 };
  clients.push(c);
  ws.on("error", (err) => {
    c.error = err.message;
  });
  ws.on("close", () => {
    c.error = "Session disconnected";
  });
  ws.on("message", (raw) => {
    try {
      const m = JSON.parse(raw);
      if (m.self) {
        c.self = m.self;
        if (++c.greetings !== 1) c.error = "Unexpected reconnect";
      }
      if (m.frames) c.frame = m.frames.find((f) => f.id === id);
      if (m.players) c.players = m.players;
    } catch {
      c.error = "Invalid socket message";
    }
  });
  return c;
}
async function wait(stage, predicate) {
  const end = Date.now() + 4500;
  while (Date.now() < end) {
    if (interrupted) throw Error(interrupted);
    const failed = clients.find((c) => c.error);
    if (failed) throw Error(failed.error);
    if (clients.every(predicate)) {
      record(stage, {
        views: clients.map((c) => ({
          session: c.self.slice(0, 8),
          rev: c.frame?.rev,
          joined: c.frame?.joined,
          hud: c.frame?.hud,
          shape: c.frame?.parts?.[0]?.shape,
          speeds: clients.map(
            (p) => c.players.find((b) => b.id === p.self)?.speed,
          ),
        })),
      });
      return;
    }
    await sleep(15);
  }
  throw Error("Timed out: " + stage);
}
const source = (points, shape, speed) => `/* relay-proof ${run} */
({state,players})=>{
 if(state.run!=="${run}")state={run:"${run}",score:0}
 const effects=[]
 for(const p of players)if(p.key==="f"){
 state.score+=${points}
 effects.push({id:p.id,speed:${speed}})
 }
 return {state,hud:"Relay +${points} | "+state.score,controls:[{key:"f",label:"Pass"}],effects,
 parts:[{shape:"${shape}",at:[3,1,0],size:[1,1,1],color:"#17c9da"}]}
}`;
const base = { id, name, x: 94, z: -169, rule: true };
async function publish(expectedRev, logic) {
  if (interrupted) throw Error(interrupted);
  attempted = true;
  const saved = await request({ ...base, source: logic, expectedRev });
  assert(Number.isSafeInteger(saved.rev) && saved.rev > expectedRev);
  return saved.rev;
}
function verify(stage, rev, hud, shape, actor) {
  return wait(stage, (c) => {
    const f = c.frame;
    return (
      f?.rule === true &&
      f.rev === rev &&
      f.joined &&
      f.hud === hud &&
      f.parts?.[0]?.shape === shape &&
      f.controls?.some((k) => k.key === "f") &&
      (!actor || c.players.some((p) => p.id === actor.self && p.speed > 1))
    );
  });
}
let timer;
try {
  const history = await request();
  assert(Array.isArray(history), "Expected revision history");
  const old = history[0];
  assert(
    !old ||
      (old.id === id &&
        old.disabled === true &&
        old.rule === true &&
        old.name === name &&
        old.source?.startsWith("/* relay-proof ")),
    "Refusing to replace an active or unrelated program",
  );
  const a = connect(),
    b = connect();
  timer = setInterval(() => {
    for (const { ws } of clients)
      if (ws.readyState === WebSocket.OPEN)
        ws.send(JSON.stringify({ gas: 0, turn: 0, brake: false }));
  }, 220);
  await wait(
    "connected before publication",
    (c) =>
      c.self &&
      clients.every((p) => p.self && c.players.some((q) => q.id === p.self)),
  );
  assert.notEqual(a.self, b.self);
  const first = await publish(old?.rev ?? 0, source(1, "box", 5));
  await wait("published", (c) => c.frame?.rev === first);
  for (const c of clients) c.ws.send(JSON.stringify({ join: id }));
  await verify("both joined", first, "Relay +1 | 0", "box");
  a.ws.send(JSON.stringify({ key: "f" }));
  await verify(
    "first input changed score and speed",
    first,
    "Relay +1 | 1",
    "box",
    a,
  );
  const second = await publish(first, source(3, "sphere", 7));
  await verify(
    "hot replacement kept state and both memberships",
    second,
    "Relay +3 | 1",
    "sphere",
  );
  b.ws.send(JSON.stringify({ key: "f" }));
  await verify(
    "second input applied new scoring and speed",
    second,
    "Relay +3 | 4",
    "sphere",
    b,
  );
  report.ok = true;
} catch (e) {
  report.error = e.message;
} finally {
  clearInterval(timer);
  for (const c of clients) c.ws.terminate();
  if (attempted)
    try {
      const [latest] = await request();
      if (
        latest?.source?.startsWith("/* relay-proof " + run + " */") &&
        latest.id === id &&
        latest.name === name
      ) {
        const result = await request({
          ...base,
          source: latest.source,
          disabled: true,
          expectedRev: latest.rev,
        });
        assert.equal(result.disabled, true);
        report.disabledRevision = result.rev;
      } else
        throw Error("Latest revision is not from this run; left unchanged");
    } catch (e) {
      report.cleanupError = e.message;
      report.ok = false;
    }
  report.finished = new Date().toISOString();
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}
