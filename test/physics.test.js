import { test } from "node:test";
import assert from "node:assert/strict";
import { drive } from "../public/drive.js";
import { advance, spawn, indexLot } from "../src/simulation.js";

const car = (speed = 0) => ({
  ...spawn(),
  x: 0,
  z: 0,
  heading: 0,
  speed,
});
const run = (b, controls, seconds) => {
  for (let t = 0; t < seconds; t += 0.05) drive(b, ...controls, 0.05);
  return b;
};

test("0-60 mph takes a mid-size sedan's 6-8 s", () => {
  const b = car();
  let t = 0;
  while (b.speed < 26.82 && t < 20) drive(b, 1, 0, false, 0.05), (t += 0.05);
  assert(t > 6 && t < 8, "0-60 in " + t.toFixed(2) + " s");
});

test("stops from 50 km/h in about 12 m", () => {
  const b = car(13.89);
  let d = 0;
  while (b.speed > 0) {
    drive(b, -1, 0, false, 0.05);
    d += b.speed * 0.05;
  }
  assert(d > 9 && d < 15, "braking distance " + d.toFixed(1) + " m");
  run(b, [0, 0, false], 1);
  assert.equal(b.speed, 0, "no creep after stopping");
});

test("coasting slows gradually rather than stopping", () => {
  const b = run(car(20), [0, 0, false], 5);
  assert(b.speed > 12 && b.speed < 18, "coast to " + b.speed.toFixed(1));
});

test("cornering never exceeds tyre grip", () => {
  for (const v of [8, 15, 25, 40]) {
    const b = run(car(v), [1, 1, false], 3);
    const prev = b.heading;
    drive(b, 1, 1, false, 0.05);
    const lateral = Math.abs(((b.heading - prev) / 0.05) * b.speed);
    assert(lateral <= 0.96 * 9.81, v + " m/s pulls " + lateral.toFixed(2));
  }
});

test("handbrake rotates the car faster than steering alone", () => {
  const plain = run(car(18), [0, 1, false], 1),
    drift = run(car(18), [0, 1, true], 1);
  assert(Math.abs(drift.heading) > Math.abs(plain.heading) * 1.2);
  assert(Math.abs(drift.slip) > 0.15);
});

test("reverse is slow and capped", () => {
  const b = run(car(), [-1, 0, false], 10);
  assert(b.speed < 0 && b.speed >= -8);
});

test("walls stop head-on impacts and slide glancing ones", () => {
  // A 40 m square building whose west face is at x = 10.
  indexLot({
    id: 9e9,
    h: 20,
    p: [
      [10, -200],
      [50, -200],
      [50, 200],
      [10, 200],
      [10, -200],
    ],
  });
  const head = { ...car(15), heading: -Math.PI / 2 }; // driving east
  for (let i = 0; i < 40; i++) advance(head, [1, 0, false], new Map());
  assert(head.x + 2.2 <= 10.05, "nose stays outside the facade");
  assert(Math.abs(head.speed) < 15);

  const glance = { ...car(15), x: 7.5, heading: -0.35 }; // north, 20 deg into the wall
  const z0 = glance.z;
  for (let i = 0; i < 20; i++) advance(glance, [1, 0, false], new Map());
  assert(Math.abs(glance.z - z0) > 5, "slides along the wall");
  assert(glance.speed > 5, "keeps most of its speed");
});
