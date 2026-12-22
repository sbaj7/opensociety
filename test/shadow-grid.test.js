import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { shadowTracker } from "../public/shadow-grid.js";

test("stationary street details retain their shadow sample alignment during a drive", () => {
  const sun = new T.DirectionalLight();
  const { camera, mapSize } = sun.shadow;
  mapSize.set(1536, 1536);
  Object.assign(camera, {
    left: -85,
    right: 85,
    bottom: -85,
    top: 85,
    near: 1,
    far: 410,
  });
  camera.updateProjectionMatrix();
  const offset = new T.Vector3(-140, 106, 120);
  const track = shadowTracker(sun, offset);
  const lamp = new T.Vector3(94, 4, -169);
  let start;
  for (let i = 0; i <= 400; i++) {
    const focus = new T.Vector3(
      94 - i * 0.04,
      0.14 * Math.sin(i / 33),
      -169 + i * 0.07,
    );
    const saved = focus.clone();
    track(focus);
    assert.ok(focus.equals(saved));
    assert.ok(sun.target.position.distanceTo(focus) < 0.079);
    assert.ok(
      sun.position.clone().sub(sun.target.position).distanceTo(offset) < 1e-10,
    );
    sun.updateMatrixWorld();
    sun.target.updateMatrixWorld();
    sun.shadow.updateMatrices(sun);
    const pixel = lamp.clone().project(camera).multiplyScalar(768);
    start ??= pixel;
    for (const axis of ["x", "y"]) {
      const shift = pixel[axis] - start[axis];
      assert.ok(Math.abs(shift - Math.round(shift)) < 1e-8);
    }
  }
});
