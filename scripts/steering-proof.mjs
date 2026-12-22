// node scripts/steering-proof.mjs https://your-world.example [vehicle-id]
// Two temporary clients. Sends only vehicle selection and zero-throttle controls.
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { WebSocket } from "ws";

const origin = new URL(process.argv[2]).origin;
assert(/^https?:/.test(origin), "Supply an HTTP(S) origin");
const selected = process.argv[3] ?? "tideglass";
const clients = [];
function connect() {
  const ws = new WebSocket(origin.replace(/^http/, "ws") + "/play", {
    handshakeTimeout: 4000,
  });
  const c = { ws, players: [] };
  clients.push(c);
  ws.on("message", (raw) => {
    const msg = JSON.parse(raw);
    if (msg.self) {
      c.id = msg.self;
      if (!msg.modules.some((m) => m.id === selected)) {
        c.error = Error("Vehicle unavailable: " + selected);
        return;
      }
      ws.send(JSON.stringify({ select: selected }));
    }
    if (msg.players) c.players = msg.players;
  });
  ws.on("error", (error) => {
    c.error = error;
  });
  ws.on("close", () => {
    c.error ??= Error("Connection closed during steering check");
  });
  return c;
}
async function waitFor(label, condition) {
  const end = Date.now() + 4500;
  do {
    for (const c of clients) if (c.error) throw c.error;
    if (clients.every(condition)) return;
    await sleep(20);
  } while (Date.now() < end);
  throw Error("Both clients did not confirm " + label);
}
try {
  const driver = connect(),
    observer = connect();
  const player = (c, who) => c.players.find((p) => p.id === who.id);
  await waitFor("vehicle selection", (c) =>
    clients.every((who) => player(c, who)?.module === selected),
  );
  const { x, z } = player(driver, driver);
  for (const turn of [1, -1, 0]) {
    const send = () =>
      driver.ws.send(JSON.stringify({ gas: 0, turn, brake: true }));
    send();
    const timer = setInterval(() => {
      if (driver.ws.readyState === WebSocket.OPEN) send();
    }, 250);
    try {
      await waitFor("parked steering " + turn, (c) => {
        const car = player(c, driver),
          other = player(c, observer);
        return (
          car?.x === x &&
          car.z === z &&
          car.speed === 0 &&
          other?.steer === 0 &&
          (turn === 0 ? car.steer === 0 : car.steer * turn < -0.2)
        );
      });
      console.log({
        turn,
        driver: player(driver, driver).steer,
        observer: player(observer, driver).steer,
      });
    } finally {
      clearInterval(timer);
    }
  }
} finally {
  for (const c of clients) c.ws.terminate();
}
