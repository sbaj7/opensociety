import { test } from "node:test";
import assert from "node:assert/strict";
import { compile } from "../src/program.js";
import { spawn } from "../src/simulation.js";
import { coupe, rollWheels } from "../public/coupe.js";

const step = compile({
  id: "turn-test",
  name: "Turn test",
  parts: [{ shape: "box", color: "#fedcba", size: [1, 1, 1], at: [0, 0, 0] }],
  step: {
    heading: ["-", "heading", ["*", ["*", "dt", "turn"], ["/", "speed", 12]]],
  },
});
test("extension cars visibly steer through a 12 m turn without altering their authored path", () => {
  for (const speed of [9, -5])
    for (const turn of [-1, 1]) {
      const b = { ...spawn(), speed, heading: 0 };
      for (let i = 0; i < 4; i++) step(b, [0, turn, false]);
      assert.ok(Math.abs(b.heading + (turn * speed * 0.2) / 12) < 1e-10);
      assert.ok(Math.abs(b.steer + turn * Math.atan(2.82 / 12)) < 1e-10);
      const car = coupe();
      rollWheels(car, b, 0.05);
      for (const wheel of car.children.filter(
        (w) => w.userData.wheel && w.position.z < 0,
      ))
        assert.equal(Math.sign(wheel.rotation.y), -turn);
      for (let i = 0; i < 5; i++) step(b, [0, 0, false]);
      assert.equal(b.steer, 0);
    }
});
test("steering works at a standstill without yaw or stale angles", () => {
  const b = spawn(),
    heading = b.heading;
  step(b, [0, 1, false]);
  assert.equal(b.steer, -0.12);
  assert.equal(b.heading, heading);
  step(b, [0, 0, false]);
  assert.equal(b.steer, 0);
});
