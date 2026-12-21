import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, spawn } from "../src/simulation.js";

test("driving continues across the old district edge", () => {
  const b = { ...spawn(), x: 649.9, z: 527, heading: -Math.PI / 2, speed: 12 };
  advance(b, [1, 0, false], new Map());
  assert(b.x > 650);
});
