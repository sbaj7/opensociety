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

test("walkers transfer weight with both feet planted twice per stride", () => {
  let both = 0, transfers = 0, previous = false;
  const feet = [{}, {}];
  for (let i = 0; i < 1000; i++) {
    const distance = (i + 0.5) * 1.32 / 1000;
    const left = pose(distance, 1, feet[0]);
    const right = pose(distance, -1, feet[1]);
    assert.ok(Math.abs(left.hip - right.hip) < 1e-10);
    assert.equal(Math.min(left.ankle, right.ankle), 0.105);
    const shared = left.ankle === right.ankle;
    if (shared) {
      both++;
      assert.ok(Math.abs(Math.abs(left.foot - right.foot) - 0.66) < 1e-10);
    }
    if (!shared && previous) transfers++;
    previous = shared;
  }
  assert.equal(transfers, 2);
  assert.equal(both, 160);
});
