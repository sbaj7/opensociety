import test from "node:test";
import assert from "node:assert/strict";
import { orient, turnDelta } from "../public/online.js";
import { coupe } from "../public/coupe.js";
import { Vector3 } from "../public/three.module.min.js";

test("steering and suspension move between snapshots with planted tyres", () => {
  const car = coupe(),
    dt = 1 / 60,
    blend = 1 - Math.exp(-22 * dt);
  const body = Object.freeze({
    heading: 0,
    pitch: 0,
    roll: 0,
    steer: 0,
    speed: 8,
  });
  orient(car, body, dt, blend);
  const turn = Object.freeze({
    ...body,
    heading: 0.09,
    pitch: -0.03,
    roll: 0.05,
    steer: 0.12,
  });
  let last = 0;
  for (let i = 0; i < 3; i++) {
    const yaw = orient(car, turn, dt, blend);
    assert.ok(yaw > last && yaw - last < 0.04);
    assert.ok(car.rotation.x < 0 && car.rotation.x > turn.pitch);
    assert.ok(car.rotation.z > 0 && car.rotation.z < turn.roll);
    for (const wheel of car.children.filter((w) => w.userData.wheel)) {
      const hub = wheel.getWorldPosition(new Vector3());
      assert.ok(Math.abs(hub.y - wheel.userData.hub[1]) < 1e-6);
    }
    last = yaw;
  }
});

test("camera and peer rotations take the short path across wrap and reset", () => {
  const car = coupe(),
    body = { pitch: 0, roll: 0, speed: 0, heading: Math.PI - 0.02 };
  const from = orient(car, body, 0, 0);
  body.heading = -Math.PI + 0.02;
  const next = orient(car, body, 0.02, 0.5);
  assert.ok(Math.abs(next - from - 0.02) < 1e-9);
  assert.ok(Math.abs(turnDelta(12 * Math.PI + 0.1, 0) + 0.1) < 1e-9);
  body.heading = 0;
  assert.ok(Math.abs(turnDelta(orient(car, body, 0.02, 0.5), 0)) < 1e-9);
});
