import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { NAMES, measure } from "../public/street-level.js";

test("shopfronts read left to right along every wall and end at its corners", () => {
  const p = [[0, 0], [20, 0], [20, 12], [8, 12], [8, 7], [0, 7]],
    shape = new T.Shape(p.map(([x, z]) => new T.Vector2(x, -z))),
    g = new T.ExtrudeGeometry(shape, { depth: 30, bevelEnabled: false }).rotateX(-Math.PI / 2);
  measure(g, 1234, 30);
  const { position, normal, edge } = g.attributes, lengths = new Set();
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getY(i)) > 0.5) continue;
    const len = edge.getY(i), u = edge.getX(i);
    lengths.add(Math.round(len));
    assert.ok(Math.abs(u) < 1e-4 || Math.abs(u - len) < 1e-4);
    assert.equal(edge.getZ(i), 30);
    // Someone outside facing the wall has `right` on their right-hand side.
    const out = new T.Vector3().fromBufferAttribute(normal, i),
      right = out.clone().negate().cross(new T.Vector3(0, 1, 0));
    const start = new T.Vector3().fromBufferAttribute(position, i).addScaledVector(right, -u);
    assert.ok(p.some(([x, z]) => Math.hypot(start.x - x, start.z - z) < 1e-3));
  }
  assert.deepEqual([...lengths].sort((a, b) => a - b), [5, 7, 8, 12, 20]);
  assert.equal(NAMES.length % 4, 0);
  assert.equal(new Set(NAMES).size, NAMES.length);
});
