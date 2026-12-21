// Read-only observer until a program appears. Sends one in-game interaction.
import assert from "node:assert/strict";
const [origin, target] = process.argv.slice(2);
assert(origin && target);
const report = (event, data) =>
  console.log(JSON.stringify({ event, at: new Date().toISOString(), ...data }));
const programs = await (await fetch(origin + "/world")).json();
assert(!programs.some((p) => p.id === target));
const sessions = [],
  active = new Set(),
  seen = new Set(),
  results = new Set();
const clients = [0, 1].map(
  () => new WebSocket(origin.replace(/^http/, "ws") + "/play"),
);
let pressed = false,
  initial;
clients.forEach((socket, i) => {
  socket.onclose = () => process.exit(1);
  socket.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.self) sessions[i] = msg.self;
    if (
      msg.players &&
      sessions[0] &&
      sessions[1] &&
      sessions.every((id) => msg.players.some((p) => p.id === id)) &&
      !active.has(i)
    ) {
      active.add(i);
      report("joined without program", {
        client: i,
        session: sessions[i].slice(0, 8),
      });
    }
    const frame = msg.frames?.find((f) => f.id === target);
    if (!frame) return;
    if (!seen.has(i)) {
      assert.equal(active.size, 2);
      seen.add(i);
      initial = frame.hud;
      report("received new geometry", {
        client: i,
        parts: frame.parts.length,
        hud: frame.hud,
      });
    }
    if (!pressed && seen.size === 2) {
      pressed = true;
      clients[0].send(JSON.stringify({ action: true }));
      report("interact", { client: 0 });
    }
    if (pressed && frame.hud !== initial && !results.has(i)) {
      results.add(i);
      report("result", { client: i, hud: frame.hud });
      if (results.size === 2) {
        report("pass", { reconnects: 0 });
        process.exit(0);
      }
    }
  };
});
setInterval(() => {
  for (const s of clients)
    if (s.readyState === 1)
      s.send(JSON.stringify({ gas: 0, turn: 0, brake: true }));
}, 400);
setTimeout(() => process.exit(1), 120000);
