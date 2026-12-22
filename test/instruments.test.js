import { test } from "node:test";
import assert from "node:assert/strict";
import { reading } from "../public/instruments.js";
test("dash matches speed, reverse and actual Manhattan world axes", () => {
  assert.deepEqual(reading(-5, 0, true), {
    mph: 11,
    direction: "N",
    reverse: true,
    braking: true,
  });
  assert.equal(reading(26.82, -Math.PI / 2).mph, 60);
  assert.equal(reading(10, -Math.PI / 2).direction, "E");
  assert.equal(reading(0, 2.68).direction, "SW");
  assert.equal(reading(0, Math.PI * 20 + Math.PI / 2).direction, "W");
});
