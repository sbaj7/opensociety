import assert from "node:assert/strict";
const url = process.argv[2] || "http://localhost:8793";
const sockets = [1, 2].map(
  () => new WebSocket(url.replace(/^http/, "ws") + "/play"),
);
const timer = setTimeout(() => {
  console.error("timeout");
  process.exit(1);
}, 9000);
let ids = [],
  finished = new Set();
for (const [i, s] of sockets.entries()) {
  s.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.self) {
      ids[i] = m.self;
      s.send(JSON.stringify({ gas: i ? 0 : 1, turn: 0, brake: false }));
    }
    if (
      m.players?.some((p) => p.id === ids[0] && p.speed > 0) &&
      m.players.some((p) => p.id === ids[1])
    ) {
      finished.add(i);
      if (finished.size === 2) {
        clearTimeout(timer);
        sockets.forEach((x) => x.close());
        console.log(
          "Both clients see both players and server-computed movement.",
        );
        process.exit(0);
      }
    }
  };
  s.onerror = (e) => console.error(e.message);
}
