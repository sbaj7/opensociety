import test from "node:test";
import assert from "node:assert/strict";
import { roadWear } from "../public/road-wear.js";
import { Vector2 } from "../public/three.module.min.js";
test("paired wheel paths darken approaching a stop and fade across the line", () => {
  const map = roadWear(
    [-5, 0, 5, 60],
    [
      {
        line: [
          [0, 0],
          [0, 60],
        ],
        stops: [[0, 45]],
      },
    ],
  );
  assert.equal(map.channel, 1);
  assert.equal(map.generateMipmaps, true);
  map.updateMatrix();
  const sample = (x, z) => {
    const uv = new Vector2(x, z).applyMatrix3(map.matrix);
    const { width, height, data } = map.image;
    return data[Math.floor(uv.y * height) * width + Math.floor(uv.x * width)];
  };
  assert.equal(sample(0.82, 15), sample(-0.82, 15));
  assert.ok(sample(0.82, 15) < 235);
  assert.ok(sample(0.82, 42) < sample(0.82, 15) - 20);
  assert.ok(sample(0.82, 48) > sample(0.82, 42) + 20);
  assert.equal(sample(0, 42), 255);
  assert.equal(sample(4, 42), 255);
});
