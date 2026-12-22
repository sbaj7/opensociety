import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { heavy } from "../public/vehicles.js";

test("an oncoming driver sees the van windshield across its width", () => {
  const scene = new T.Scene(),
    pool = heavy(scene);
  pool.begin();
  pool.add("van", 0, 0, 0, 0);
  pool.finish();
  scene.updateMatrixWorld();
  const meshes = scene.children.filter((m) => m.count);
  for (const lane of [-3, 0, 3]) {
    const eye = new T.Vector3(lane, 1.3, 14);
    for (const x of [-0.76, 0, 0.76])
      for (const y of [1.51, 1.8, 2.09]) {
        const target = new T.Vector3(x, y, 2.02 - ((y - 1.3) * 0.67) / 1.02);
        const ray = new T.Raycaster(eye, target.sub(eye).normalize());
        const hit = ray.intersectObjects(meshes)[0];
        const color = new T.Color().fromBufferAttribute(
          hit.object.geometry.attributes.color,
          hit.face.a,
        );
        assert.equal(
          color.getHex(),
          0x10161c,
          `glass obscured at ${x}, ${y} from lane ${lane}`,
        );
      }
  }
});
