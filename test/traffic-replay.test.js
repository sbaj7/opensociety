import test from "node:test";
import assert from "node:assert/strict";
import { distanceAt, LANES, solve, traffic } from "../public/signals.js";

test("traffic carries speed across samples without overshooting a stop", () => {
  const h = 1e-5;
  let largestJump = 0, oldJump = 0;
  LANES.forEach((lane, id) => {
    for (const { path } of solve(lane, id).cars) {
      for (let i = 0; i + 1 < path.length; i++) {
        let last = path[i];
        for (let frame = 1; frame < 15; frame++) {
          const s = distanceAt(path, i, frame / 15);
          assert.ok(last <= s && s <= path[i + 1]);
          last = s;
        }
        assert.ok(Math.abs(distanceAt(path, i, 1) - path[i + 1]) < 1e-10);
        if (!i) continue;
        const before = distanceAt(path, i - 1, 1 - h);
        const after = distanceAt(path, i, h);
        largestJump = Math.max(largestJump, 4 * Math.abs(after - 2 * path[i] + before) / h);
        oldJump = Math.max(oldJump, 4 * Math.abs(path[i + 1] - 2 * path[i] + path[i - 1]));
      }
    }
  });
  assert.ok(oldJump > 0.5);
  assert.ok(largestJump < 0.001);
});

test("the interactive queue draws smooth motion between scheduled samples", () => {
  const drive = traffic(), [x0, z0] = LANES[0].line[0];
  function distance(t) {
    let nearest = Infinity;
    drive(t, (x, z) => {
      nearest = Math.min(nearest, Math.hypot(x - x0, z - z0));
    });
    assert.ok(nearest < 4);
    return nearest;
  }
  const t = LANES[0].enter[0] + 0.5, h = 0.0001;
  const left = distance(t - h), center = distance(t), right = distance(t + h);
  const jump = Math.abs((right - center) / h - (center - left) / h);
  assert.ok(jump < 0.001, `speed changes by ${jump} m/s between frames`);
});
