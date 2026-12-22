import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { coupe, rollWheels } from "../public/coupe.js";
import { driverCamera } from "../public/driver-camera.js";

test("driver looks over the hood through turns and suspension travel", () => {
  const car = coupe(),
    camera = new T.PerspectiveCamera(58, 16 / 9, 0.15, 2400);
  car.position.set(94, 0.13, -169);
  for (const yaw of [0, 2.68, -1.3])
    for (const pitch of [-0.035, 0, 0.035]) {
      const roll = pitch * 1.5;
      car.rotation.set(pitch, yaw, roll, "YXZ");
      rollWheels(car, { pitch, roll, speed: 12 }, 1 / 60);
      car.updateMatrixWorld();
      driverCamera(camera, car, yaw);
      camera.updateMatrixWorld();
      const eye = car.worldToLocal(camera.position.clone());
      assert.ok(eye.distanceTo(new T.Vector3(-0.34, 1.12, 0.09)) < 1e-6);
      const ray = new T.Raycaster();
      function seesCar(x, y) {
        ray.setFromCamera({ x, y }, camera);
        return ray
          .intersectObject(car)
          .some(
            (hit) =>
              hit.point.applyMatrix4(camera.matrixWorldInverse).z <=
              -camera.near,
          );
      }
      for (const x of [-0.45, 0, 0.45]) assert.equal(seesCar(x, 0), false);
      assert.ok(seesCar(0, -0.32));
    }
});
