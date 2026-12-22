import test from "node:test";
import assert from "node:assert/strict";
import { crown, trunk } from "../public/trees.js";

test("crowns fit a unit tree, face outward and hide the limbs", () => {
  for (const seed of [3, 20, 37]) {
    const g = crown(seed, 120, 0.18), p = g.attributes.position, n = g.attributes.normal;
    let outward = 0;
    for (let i = 0; i < p.count; i++) {
      assert.ok(p.getY(i) > 0.16 && p.getY(i) < 1.2, "crown clears the pavement");
      assert.ok(Math.hypot(p.getX(i), p.getZ(i)) < 0.62);
      if (p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i) + (p.getY(i) - 0.64) * n.getY(i) > 0) outward++;
    }
    assert.ok(outward / p.count > 0.85);
    const w = trunk(seed);
    w.computeBoundingBox();
    assert.ok(w.boundingBox.min.y < 0 && w.boundingBox.max.y < 0.8);
  }
});
