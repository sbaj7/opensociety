import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { traffic } from "../public/fleet.js";
import { heavy } from "../public/vehicles.js";

test("braking traffic is visibly brighter from a following driver's eye height", () => {
  const scene = new T.Scene(),
    cars = traffic(scene),
    other = heavy(scene);
  for (let type = 0; type < 3; type++) {
    const suv = type === 1,
      height = suv ? 0.9 : 0.72;
    function sample(braking) {
      cars.reset();
      other.begin();
      cars.add(0, 0, 0, 0, 0x222222, type);
      other.add(suv ? "suv" : "car", 0, 0, 0, 0, 0, braking);
      cars.finish();
      other.finish();
      scene.updateMatrixWorld();
      // Raycaster caches bounds even for empty instance pools.
      scene.children.forEach((m) => m.computeBoundingSphere());
      const center = suv ? [0, 1.637, -1.99] : [0, 1.06, -1.6];
      return [[-0.62, height, -2.336], [0.62, height, -2.336], center].map(
        ([x, y, z]) => {
          const eye = new T.Vector3(0, 1.3, -15);
          const direction = new T.Vector3(x, y, z).sub(eye).normalize();
          const hit = new T.Raycaster(eye, direction).intersectObjects(
            scene.children,
          )[0];
          const mesh = hit.object;
          assert.ok(mesh.material.isMeshBasicMaterial);
          const c = mesh.material.color.clone();
          if (mesh.material.vertexColors)
            c.fromBufferAttribute(mesh.geometry.attributes.color, hit.face.a);
          // Clamp the stop lamp's HDR output to the display's linear range.
          return (
            0.2126 * Math.min(1, c.r) +
            0.7152 * Math.min(1, c.g) +
            0.0722 * Math.min(1, c.b)
          );
        },
      );
    }
    const off = sample(false),
      on = sample(true);
    for (let i = 0; i < 3; i++) assert.ok(on[i] > off[i] * 4);
    assert.deepEqual(sample(false), off);
  }
});

test("van stop lamps clear both cargo doors from a following driver's view", () => {
  const scene = new T.Scene(),
    vans = heavy(scene);
  for (const braking of [false, true, false]) {
    vans.begin();
    vans.add("van", 0, 0, 0, 0, 0, braking);
    vans.finish();
    scene.updateMatrixWorld();
    scene.children.forEach((mesh) => mesh.computeBoundingSphere());
    for (const offset of [0, -2, 2]) {
      const eye = new T.Vector3(offset, 1.3, -12);
      for (const [x, y] of [
        [0, 2.25],
        [-0.88, 1.31],
        [0.88, 1.31],
      ]) {
        const ray = new T.Raycaster(
          eye,
          new T.Vector3(x, y, -2.96).sub(eye).normalize(),
        );
        const hit = ray.intersectObjects(scene.children)[0];
        assert.equal(
          !!hit.object.material.isMeshBasicMaterial,
          braking,
          `lamp at ${x},${y}`,
        );
        if (!braking) {
          const color = new T.Color().fromBufferAttribute(
            hit.object.geometry.attributes.color,
            hit.face.a,
          );
          assert.equal(color.getHex(), 0x7a0d12);
        }
      }
    }
  }
});

test("traffic shadows face up, follow vehicle size and clear with traffic", () => {
  const scene = new T.Scene(),
    pool = heavy(scene);
  pool.begin();
  for (const [i, kind] of ["car", "suv", "van", "bus"].entries())
    pool.add(kind, i * 20, 0, 0, Math.PI / 2);
  pool.finish();
  const shadows = scene.children.filter(
    (m) => m.material.transparent && m.material.isMeshBasicMaterial,
  );
  assert.equal(shadows.length, 1);
  const [mesh] = shadows;
  assert.equal(mesh.count, 4);
  assert.equal(mesh.material.depthWrite, false);
  const hit = (x, z) =>
    new T.Raycaster(
      new T.Vector3(x, 1.3, z),
      new T.Vector3(0, -1, 0),
    ).intersectObject(mesh)[0];
  for (const [i, end] of [2.53, 2.58, 3.14, 6.37].entries()) {
    const x = i * 20;
    for (const d of [0.2, 0.75, 0.93]) {
      const sample = hit(x + end * d, 0.1);
      assert.equal(sample.instanceId, i);
      assert.ok(Math.abs(sample.point.y - 0.039) < 0.001);
    }
    assert.equal(hit(x + end + 0.01, 0), undefined);
    assert.equal(hit(x, 1.7), undefined);
  }
  pool.begin();
  pool.finish();
  assert.equal(mesh.count, 0);
});
