import { test } from "node:test";
import assert from "node:assert/strict";
import { drive } from "../public/drive.js";
import { advance, spawn } from "../src/simulation.js";

const dt = 0.05, g = 9.81;
const car = (speed) => ({ ...spawn(), speed, heading: 0 });

function step(body, gas, turn) {
  const { speed, heading } = body;
  drive(body, gas, turn, false, dt);
  // The simulation integrates the turn at the new speed. Air drag and
  // rolling resistance slow the car without using the ABS force budget.
  const lateral = body.speed * (body.heading - heading) / dt;
  const resistance = 0.00027 * speed ** 2 + 0.013 * g;
  const braking = (speed - body.speed) / dt - resistance;
  return { lateral, braking };
}

for (const speed of [14, 20, 28]) {
  test(`ABS and steering share 0.95 g at ${speed} m/s`, () => {
    const body = car(speed);
    for (let i = 0; i < 8; i++) {
      const { lateral, braking } = step(body, -1, 1);
      const combined = Math.hypot(lateral, braking) / g;
      assert.ok(combined <= 0.95 + 1e-8, `tick ${i}: ${combined.toFixed(4)} g`);
      assert.ok(braking > 0 && lateral < 0);
    }
  });

  test(`opposite turns mirror and regain lateral grip after ABS release at ${speed} m/s`, () => {
    const left = car(speed), right = car(speed);
    let before, after;
    for (let i = 0; i < 8; i++) {
      const gas = i < 4 ? -1 : 0;
      const a = step(left, gas, -1);
      const b = step(right, gas, 1);
      assert.equal(a.braking, b.braking);
      assert.equal(a.lateral, -b.lateral);
      if (i === 3) before = a.lateral;
      if (i === 7) after = a.lateral;
    }
    assert.ok(after > before + 0.1 * g && after > 0.8 * g, `${before} -> ${after} m/s²`);
  });
}

test("custom vehicle modules retain their own acceleration and yaw", () => {
  const body = car(20);
  const input = [-1, 1, false];
  advance(body, input, new Map(), (player, controls) => {
    assert.deepEqual(controls, input);
    player.speed = 19;
    player.heading = 0.06;
  });
  assert.equal(body.speed, 19);
  assert.equal(body.heading, 0.06);
});

test("suspension settles after a hard stop without residual lean", () => {
  const body = car(20);
  for (let i = 0; i < 12; i++) drive(body,-1,1,false,dt);
  assert.ok(body.pitch < -.01 && body.roll < -.01);
  for (let i = 0; i < 60; i++) drive(body,0,0,false,dt);
  assert.ok(Math.abs(body.roll) < .0001 && Math.abs(body.pitch) < .004);
});
