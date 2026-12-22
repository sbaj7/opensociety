import { test } from "node:test";
import assert from "node:assert/strict";
import { Group } from "../public/three.module.min.js";
import { connect } from "../public/online.js";

test("blur and hidden tabs release the last steering and gas packet without a new frame", () => {
  const packets = [];
  const original = globalThis.WebSocket;
  const schedule = globalThis.setTimeout;
  let socket, reconnect, held = false;
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), {
    querySelector: () => null,
  });
  globalThis.location = new URL("https://example.org/");
  globalThis.WebSocket = class {
    constructor() { socket = this; }
    readyState = 1;
    send(payload) {
      packets.push(JSON.parse(payload));
    }
  };
  try {
    const driver = connect({
      car: new Group(),
      endpoint: "/play",
      clearInput() { held = false; },
      exhibits: { clear() {} },
      status: {},
    });
    for (const source of [window, document]) {
      driver.step(0.016, 1, -1, false);
      assert.equal(packets.at(-1).gas, 1);
      document.hidden = source === document;
      source.dispatchEvent(new Event(document.hidden ? "visibilitychange" : "blur"));
      assert.deepEqual(packets.at(-1), {
        gas: 0, turn: 0, brake: true, reset: false,
      });
      driver.step(0.016, 1, -1, false);
      assert.equal(packets.at(-1).brake, true);
      document.hidden = false;
      window.dispatchEvent(new Event("focus"));
    }
    held = true;
    driver.step(0.016, 1, -1, false);
    globalThis.setTimeout = (fn) => { reconnect = fn; };
    socket.readyState = 3;
    socket.onclose();
    const previous = socket;
    reconnect();
    assert.notEqual(socket, previous);
    driver.step(0.016, Number(held), 0, false);
    assert.equal(packets.at(-1).gas, 0);
  } finally {
    globalThis.setTimeout = schedule;
    globalThis.WebSocket = original;
    delete globalThis.location;
    delete globalThis.document;
    delete globalThis.window;
  }
});
