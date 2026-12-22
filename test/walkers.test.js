import { test } from "node:test";
import assert from "node:assert/strict";
import { pose, walk } from "../public/walkers.js";
test("planted feet stay still and the knee preserves both leg lengths", () => {
  for (let side of [-1, 1]) {
    const offset = side === 1 ? 0.66 : 0;
    let clearance = 0;
    for (let i = 0; i <= 200; i++) {
      const s = offset + (i * 1.32) / 200;
      const p = pose(s, side, {});
      if (i <= 100) assert.ok(Math.abs(s + p.foot - offset - 0.33) < 1e-8);
      assert.ok(p.ankle >= 0.105);
      clearance = Math.max(clearance, p.ankle - 0.105);
      assert.ok(Math.abs(Math.hypot(p.knee, p.hip - p.height) - 0.44) < 1e-6);
      assert.ok(
        Math.abs(Math.hypot(p.knee - p.foot, p.height - p.ankle) - 0.44) < 1e-6,
      );
    }
    assert.ok(clearance > 0.12);
  }
});
test("a complete pedestrian fits the instanced body and head budgets", () => {
  const part = [],
    head = [];
  walk(
    { add: (...args) => part.push(args) },
    { add: (...args) => head.push(args) },
    1,
    2,
    3,
    1.3,
    4,
    123.5,
  );
  assert.equal(part.length, 14);
  assert.equal(head.length, 2);
  for (const a of [...part, ...head]) assert.ok(a.every(Number.isFinite));
});
