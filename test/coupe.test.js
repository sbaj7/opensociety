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
    rollWheels(car, { speed: 7, steer: 0 }, 0.05);
    for (const wheel of wheels) {
      assert.ok(Math.abs(wheel.rotation.x + 1) < 1e-6);
      assert.equal(wheel.rotation.y, 0);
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
test("hot swap preserves player transform, rejects broken models and respects edits", () => {
  globalThis.document = { querySelector: () => null };
  try {
    const car = coupe(),
      models = catalog(car, () => {}),
      peer = models.stock.clone();
    car.position.set(4, 1, -50);
    car.rotation.y = 0.7;
    models.register({ id: "tideglass", rev: 1, parts: Array(84) });
    models.display(car, "tideglass");
    const old = car.children[0];
    assert.throws(() =>
      models.replace({ coupe: () => new T.Group(), rollWheels }),
    );
    assert.equal(car.children[0], old);
    models.replace({ coupe, rollWheels });
    models.display(car, "tideglass");
    models.display(peer, "");
    assert.notEqual(car.children[0], old);
    assert.deepEqual(car.position.toArray(), [4, 1, -50]);
    assert.equal(car.rotation.y, 0.7);
    models.register({
      id: "tideglass",
      rev: 2,
      parts: [
        { shape: "box", at: [0, 0, 0], size: [1, 1, 1], color: "#abcdef" },
      ],
    });
    models.display(car, "tideglass");
    const edited = car.children[0];
    models.replace({ coupe, rollWheels });
    models.display(car, "tideglass");
    assert.equal(car.children[0], edited);
  } finally {
    delete globalThis.document;
  }
});

test("all four bumper corners meet their fenders within one millimetre", () => {
  const car = coupe();
  car.updateMatrixWorld();
  for (const [z, width, h] of [
    [2.26, 0.81, 0.77],
    [-2.29, 0.69, 0.46],
  ])
    for (const side of [-1, 1]) {
      const ray = new T.Raycaster(
        new T.Vector3(),
        new T.Vector3(0, 0, -Math.sign(z)),
        0,
        0.0801,
      );
      const edge = [
        [width - 0.047, 0.17],
        [width - 0.01, 0.17 + (h - 0.17) * 0.36],
        [width, h - 0.026],
      ];
      for (let i = 0; i < 2; i++)
        for (let n = 1; n <= 15; n++) {
          const t = n / 16;
          const [x, y] = edge[i].map(
            (v, k) => v * (1 - t) + t * edge[i + 1][k],
          );
          ray.ray.origin.set((x - 0.001) * side, y, z + 0.08 * Math.sign(z));
          assert.ok(
            ray.intersectObject(car.children[0]).length,
            "open seam at " + ray.ray.origin.toArray(),
          );
        }
    }
});
test("suspension lets the chassis lean and dive without raising or tipping wheels", () => {
  const template = coupe();
  const point = new T.Vector3();
  for (const car of [template, template.clone()]) {
    car.position.y = 2.7;
    for (const pitch of [-0.035, 0, 0.035])
      for (const roll of [-0.055, 0, 0.055]) {
        car.rotation.set(pitch, 2.3, roll, "YXZ");
        rollWheels(car, { pitch, roll, steer: 0.21, speed: 18 }, 0.016);
        car.updateMatrixWorld();
        for (const wheel of car.children.filter((m) => m.userData.wheel)) {
          point.setFromMatrixPosition(wheel.matrixWorld);
          assert.ok(Math.abs(point.y - car.position.y - 0.355) < 1e-6);
          point.setFromMatrixColumn(wheel.matrixWorld, 0);
          assert.ok(Math.abs(point.y) < 1e-6);
          const [x, , z] = wheel.userData.hub;
          const angle =
            2.3 + (z < 0 ? Math.atan(2.82 / (2.82 / Math.tan(0.21) + x)) : 0);
          assert.ok(Math.abs(point.x - Math.cos(angle)) < 1e-6);
        }
      }
  }
});

test("each wheel follows its own arc around a common turn center in both gears", () => {
  const car = coupe();
  const wheels = car.children.filter((m) => m.userData.wheel);
  for (const steer of [-0.6, 0.6, -0.05, 0.05]) {
    const radius = 2.82 / Math.tan(steer);
    rollWheels(car, { speed: 4, steer }, 0.05);
    for (const w of wheels) {
      const { x, z } = w.position;
      const axleAngle = w.rotation.y;
      if (z < 0)
        assert.ok(Math.abs(2.82 / Math.tan(axleAngle) - x - radius) < 1e-8);
      else assert.equal(axleAngle, 0);
      const distance =
        (Math.hypot(radius + x, 1.41 - z) * 0.2) / Math.abs(radius);
      assert.ok(Math.abs(-w.userData.spin * 0.35 - distance) < 1e-9);
    }
    rollWheels(car, { speed: -4, steer }, 0.05);
    assert.ok(wheels.every((w) => Math.abs(w.userData.spin) < 1e-10));
  }
});
test("contact shade stays flat on bends and clears when a rule lifts the car", () => {
  const car = coupe().clone();
  const patch = car.children.find((m) => m.userData.contactPatch);
  assert.equal(patch.geometry.index.count, 6);
  assert.equal(patch.material.depthWrite, false);
  assert.equal(patch.castShadow, false);
  car.rotation.set(-0.035, 0.65, 0.055, "YXZ");
  const body = { speed: 10, steer: -0.21, pitch: -0.035, roll: 0.055 };
  rollWheels(car, body, 0.016);
  car.updateMatrixWorld();
  const point = new T.Vector3();
  for (let i = 0; i < 4; i++) {
    point
      .fromBufferAttribute(patch.geometry.attributes.position, i)
      .applyMatrix4(patch.matrixWorld);
    assert.ok(Math.abs(point.y - 0.039) < 1e-6);
  }
  rollWheels(car, { ...body, y: 5 }, 0.016);
  assert.equal(patch.visible, false);
  rollWheels(car, body, 0.016);
  assert.equal(patch.visible, true);
});
test("both reversing lamps are visible from behind only on the reversing player", () => {
  const car = coupe(),
    peer = car.clone();
  const lights = (group) => group.children.find((m) => m.userData.reverseLight);
  assert.equal(lights(car).visible, false);
  assert.equal(lights(car).geometry.index.count, 12);
  const update = (mesh, speed) => rollWheels(mesh, { speed, steer: 0 }, 0.016);
  update(car, -2);
  update(peer, 3);
  assert.equal(lights(car).visible, true);
  assert.equal(lights(peer).visible, false);
  car.updateMatrixWorld();
  for (const side of [-1, 1]) {
    const eye = new T.Vector3(0, 1.3, 10);
    const dir = new T.Vector3(side * 0.352, 0.59, 2.276).sub(eye).normalize();
    const hit = new T.Raycaster(eye, dir).intersectObject(car)[0];
    assert.equal(hit.object === lights(car), true);
  }
  update(car, 0);
  update(peer, -0.1);
  assert.equal(lights(car).visible, false);
  assert.equal(lights(peer).visible, true);
});
