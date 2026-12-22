import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, Scene } from "../public/three.module.min.js";
import { connect } from "../public/online.js";

test("server disconnect resets driving input and reconnect reconciles remote cars", (t) => {
  const sockets = [];
  class Socket {
    readyState = 1;
    sent = [];
    constructor() {
      sockets.push(this);
    }
    send(data) {
      assert.equal(this.readyState, 1);
      this.sent.push(JSON.parse(data));
    }
    receive(packet) {
      this.onmessage({ data: JSON.stringify(packet) });
    }
    welcome(self) {
      this.receive({ self, revision: 1, snapshot: [], modules: [] });
    }
  }
  const globals = {
    location: new URL("https://example.org/"),
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), {
      hidden: false,
      querySelector: () => null,
    }),
    WebSocket: Socket,
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
    globalThis[key] = value;
  }
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const scene = new Scene();
  const car = new Group().add(new Mesh());
  const status = {};
  const body = (id, x) => ({ id, x, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0 });
  let gas = 1, turn = -1;
  const session = connect({
    endpoint: "/play",
    scene, car, status,
    elevation: () => 0,
    apply() {},
    exhibits: { clear() {} },
    clearInput() { gas = turn = 0; },
  });
  const step = () => session.step(1 / 60, gas, turn, false);
  const [first] = sockets;
  first.welcome("a001");
  first.receive({ players: [body("a001", 10), body("b002", 20), body("c003", 30)] });
  assert.equal(step().x, 10);
  assert.deepEqual(first.sent, [{ gas: 1, turn: -1, brake: false, reset: false }]);
  assert.equal(scene.children.length, 2);
  const departed = session.peers.get("c003").mesh;
  let disposals = 0;
  for (const { mesh } of session.peers.values())
    mesh.userData.privatePaint.addEventListener("dispose", () => disposals++);
  first.readyState = 3;
  first.onclose({ code: 1001 });
  assert.equal(step(), null);
  assert.equal(session.peers.size, 0);
  assert.equal(scene.children.length, 0);
  assert.equal(disposals, 2);
  assert.equal(departed.parent, null);
  assert.deepEqual([gas, turn], [0, 0]);
  assert.equal(first.sent.length, 1);

  t.mock.timers.tick(2000);
  assert.equal(sockets.length, 2);
  const second = sockets[1];
  second.welcome("d004");
  const snapshot = { players: [body("b002", 21), body("d004", 5), body("e005", 40)] };
  second.receive(snapshot);
  second.receive(snapshot);
  assert.deepEqual(step(), body("d004", 5));
  assert.deepEqual(second.sent, [{ gas: 0, turn: 0, brake: false, reset: false }]);
  assert.deepEqual([...session.peers.keys()].sort(), ["b002", "e005"]);
  assert.equal(session.peers.get("b002").mesh.position.x, 21);
  assert.equal(scene.children.length, 2);
  for (const { mesh } of session.peers.values()) assert.equal(mesh.parent, scene);
  gas = -1;
  step();
  assert.equal(second.sent.at(-1).gas, -1);
  assert.equal(first.sent.length, 1);
});
