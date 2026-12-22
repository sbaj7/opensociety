import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { traffic } from "../public/fleet.js";

test("oncoming traffic shows twin projectors, running lights and amber corners", () => {
  const scene = new T.Scene(),
    cars = traffic(scene);
  for (const type of [0, 1, 2]) {
    cars.reset();
    cars.add(0, 0, 0, 0, 0x232425, type);
    cars.finish();
    scene.updateMatrixWorld();
    const active = scene.children.filter((m) => m.count);
    assert.equal(active.length, 4);
    const y = type === 1 ? 0.8 : 0.62;
    for (const side of [-1, 1])
      for (const lane of [-3, 0, 3]) {
        const eye = new T.Vector3(lane, 1.3, 14);
        const sample = (x, dy) => {
          const target = new T.Vector3(
            side * x,
            y + dy,
            2.285 - (x - 0.62) * 0.28,
          );
          const hit = new T.Raycaster(
            eye,
            target.sub(eye).normalize(),
          ).intersectObjects(active)[0];
          return new T.Color()
            .fromBufferAttribute(
              hit.object.geometry.attributes.color,
              hit.face.a,
            )
            .getHex();
        };
        assert.equal(sample(0.51, 0), 0xfff4d8);
        assert.equal(sample(0.65, 0), 0xfff4d8);
        assert.equal(sample(0.58, 0), 0x15161b);
        assert.equal(sample(0.58, 0.06), 0xe3f3ff);
        assert.equal(sample(0.78, 0), 0xffa42a);
      }
  }
});
