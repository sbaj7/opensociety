// Observe a live publication across two independent clients. Never publishes.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const [origin, target] = process.argv.slice(2);
assert(origin && target, "node proof.mjs <origin> <new-id>");
const log = (event, data = {}) =>
  console.log(
    JSON.stringify({ time: new Date().toISOString(), event, ...data }),
  );
const fail = (msg) => {
  log("failure", { msg });
  process.exit(1);
};
const sockets = [],
  ids = [],
  received = new Set(),
  passed = new Set(),
  ready = new Set();
let driving = 0,
  hash;
log("start", { origin, target });
for (let i = 0; i < 2; i++) {
  const s = new WebSocket(origin.replace(/^http/, "ws") + "/play");
  sockets.push(s);
  s.onerror = (e) => fail(e.message);
  s.onclose = () => fail("connection lost");
  let ticks = 0;
  const send = (msg) => s.send(JSON.stringify(msg));
  s.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.self) {
      ids[i] = m.self;
      assert(!m.modules.some((x) => x.id === target));
      log("joined", { client: i, session: m.self.slice(0, 8), absent: true });
    }
    if (m.module?.id === target) {
      assert.equal(ready.size, 2);
      const digest = createHash("sha256")
        .update(JSON.stringify(m.module))
        .digest("hex");
      if (hash) assert.equal(hash, digest);
      hash = digest;
      received.add(i);
      log("hot load", {
        client: i,
        rev: m.module.rev,
        parts: m.module.parts.length,
        sha256: hash,
      });
      if (received.size === 2) {
        driving = Date.now();
        for (const socket of sockets) {
          socket.send(
            JSON.stringify({ gas: 0, turn: 0, brake: false, reset: true }),
          );
          socket.send(JSON.stringify({ select: target }));
        }
      }
    }
    if (!m.players) return;
    const players = [ids[0], ids[1]].map((id) =>
      m.players.find((p) => p.id === id),
    );
    if (++ticks % 4 === 1) {
      const gas = driving ? 1 : Math.floor(ticks / 24) % 2 === 0 ? 1 : -1;
      send({
        gas,
        turn: driving && Date.now() - driving > 850 ? (i ? 1 : -1) : 0,
        brake: false,
        reset: !driving && ticks % 96 === 1,
      });
    }
    if (!players.every(Boolean)) return;
    if (!ready.has(i) && players.every((p) => Math.abs(p.speed) > 1)) {
      ready.add(i);
      log("observed both playing", {
        client: i,
        speeds: players.map((p) => p.speed),
      });
    }
    if (
      driving &&
      Date.now() - driving > 1400 &&
      !passed.has(i) &&
      players.every(
        (p) =>
          p.module === target &&
          p.speed > 2 &&
          Math.hypot(p.x - 94, p.z + 169) > 1,
      ) &&
      Math.abs(players[0].heading - players[1].heading) > 0.01
    ) {
      passed.add(i);
      log("observed both driving", {
        client: i,
        ticks,
        players: players.map(({ id, module, x, z, heading, speed }) => ({
          session: id.slice(0, 8),
          module,
          x,
          z,
          heading,
          speed,
        })),
      });
      if (passed.size === 2) {
        log("pass", { reconnects: 0 });
        process.exit(0);
      }
    }
  };
}
setTimeout(() => fail("timeout"), 240000);
