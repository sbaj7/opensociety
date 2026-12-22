import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { traffic } from "../public/fleet.js";

test("cab roof lettering and both door roundels face approaching traffic", () => {
  const scene = new T.Scene(),
    cars = traffic(scene);
  cars.add(0, 0, 0, 0, 0xf2a90f, 2);
  cars.finish();
  scene.updateMatrixWorld();
  assert.equal(scene.children.length, 12);
  const colorAt = (eye, target) => {
    const dir = target.clone().sub(eye).normalize();
    const hit = new T.Raycaster(eye, dir).intersectObjects(scene.children)[0];
    const m = hit.object,
      c = new T.Color().fromBufferAttribute(
        m.geometry.attributes.color,
        hit.face.a,
      );
    if (m.instanceColor)
      c.multiply(new T.Color().fromBufferAttribute(m.instanceColor, 0));
    return c.getHex();
  };
  for (const side of [-1, 1]) {
    const front = new T.Vector3(0, 1.3, side * 12);
    const sign = (x) => new T.Vector3(x * side, 1.62, -0.23 + side * 0.135);
    assert.equal(colorAt(front, sign(-0.198)), 0x15161b);
    assert.equal(colorAt(front, sign(0.273)), 0xffdf86);
    const curb = new T.Vector3(side * 8, 1.3, 0);
    assert.equal(
      colorAt(curb, new T.Vector3(side * 0.942, 0.543, 0.366)),
      0xf2a90f,
    );
    assert.equal(
      colorAt(curb, new T.Vector3(side * 0.939, 0.543, 0.49)),
      0x15161b,
    );
  }
});
