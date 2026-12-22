import { test } from "node:test";
import assert from "node:assert/strict";
import { WALKS } from "../public/signals.js";
import { footpath } from "../public/footpaths.js";
test("walkers keep a steady pace around both ends of each sidewalk circuit", () => {
  for (const ring of WALKS)
    for (const way of [-1, 1])
      for (const offset of [0, 0.32, 0.64, 0.96, 1.28]) {
        const path = footpath(ring, way * offset);
        let [x, z, a] = path.at(0, way);
        for (let t = 0.025; t < path.length + 0.05; t += 0.025) {
          const [u, v, b] = path.at(way * t, way);
          const step = Math.hypot(u - x, v - z);
          assert.ok(step <= 0.025001 && step > 0.024, "step " + step);
          assert.ok(Math.cos(a - b) > 0.965, "abrupt turn");
          x = u;
          z = v;
          a = b;
        }
      }
});
