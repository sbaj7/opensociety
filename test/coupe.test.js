import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { coupe, rollWheels } from "../public/coupe.js";
import { catalog, brakeLights } from "../public/catalog.js";
import { traffic } from "../public/fleet.js";
test("car dimensions, steering, rolling and a subsequent live replacement", () => {
  globalThis.document = { querySelector: () => null };
  try {
    const car = coupe(),
      models = catalog(car, () => {});
    models.register({ id: "tideglass", rev: 1, parts: Array(84) });
    models.display(car, "tideglass");
    const bounds = new T.Box3().setFromObject(car);
    assert.ok(bounds.max.y > 1.25 && bounds.max.y < 1.4 && bounds.min.y < 0.01);
    const wheels = car.children.filter((m) => m.userData.wheel);
    assert.equal(wheels.length, 4);
    rollWheels(car, { speed: 7, steer: 0.21 }, 0.05);
    for (const wheel of wheels) {
      assert.ok(Math.abs(wheel.rotation.x + 1) < 1e-6);
      assert.equal(wheel.rotation.y, wheel.position.z < 0 ? 0.21 : 0);
    }
    brakeLights(car, true);
    assert.ok(car.children.some((m) => m.material?.emissiveIntensity === 3));
    models.register({
      id: "tideglass",
      rev: 2,
      parts: [
        { shape: "box", at: [0, 0, 0], size: [1, 1, 1], color: "#abcdef" },
      ],
    });
    models.display(car, "tideglass");
    assert.equal(car.children.length, 1);
  } finally {
    delete globalThis.document;
  }
});
test("traffic instances share finite geometry and clear when leaving the road", () => {
  const scene = new T.Scene(),
    fleet = traffic(scene);
  for (let i = 0; i < 3; i++) fleet.add(i, 0, 0, 0, 0xffffff, i);
  fleet.finish();
  for (const m of scene.children) {
    assert.equal(m.count, 1);
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
  }
  fleet.reset();
  assert.ok(scene.children.every((m) => !m.count));
});
