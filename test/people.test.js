import test from "node:test";
import assert from "node:assert/strict";
import { pose } from "../public/walkers.js";
import { ankle, HIP, LINK } from "../public/people.js";

test("figures keep each foot planted through stance and above the pavement", () => {
  const p = {};
  for (const size of [0.93, 1.06])
    for (const side of [-1, 1]) {
      let start;
      for (let i = 0; i < 400; i++) {
        const metres = i * 0.01,
          at = ankle(pose, metres / (LINK * size), side, p),
          world = metres + at.z * size;
        assert.ok(at.y > 0.095, `ankle sinks to ${at.y}`);
        if (at.y < 0.1005) {
          start ??= world;
          assert.ok(Math.abs(world - start) < 0.012, `foot slides ${world - start}`);
        } else start = undefined;
      }
    }
  assert.ok(HIP > 0.9);
});
