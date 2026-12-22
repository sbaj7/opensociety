import test from "node:test";
import assert from "node:assert/strict";
import { pose } from "../public/walkers.js";
import { ankle, HIP, LINK } from "../public/people.js";

test("figures keep each foot planted through stance and above the pavement", () => {
  const p = {};
  for (const size of [0.93, 1.06])
    for (const side of [-1, 1]) {
      let start;
      for (let i = 0; i < 400; i++) {
        const metres = i * 0.01,
          at = ankle(pose, metres / (LINK * size), side, p),
          world = metres + at.z * size;
        assert.ok(at.y > 0.095, `ankle sinks to ${at.y}`);
        if (at.y < 0.1005) {
          start ??= world;
          assert.ok(
            Math.abs(world - start) < 0.012,
            `foot slides ${world - start}`,
          );
        } else start = undefined;
      }
    }
  assert.ok(HIP > 0.9);
});

test("the rendered stance stays planted across builds, headings and detail levels", async () => {
  const T = await import("../public/three.module.min.js");
  const { crowd } = await import("../public/people.js");
  const scene = new T.Scene(),
    people = crowd(scene),
    matrix = new T.Matrix4();
  for (let id = 0; id < 100; id++) {
    const yaw = id * 0.39;
    let first;
    for (const d of [0, 0.15, 0.3, 0.45, 0.58]) {
      people.begin();
      people.add(
        Math.sin(yaw) * d,
        0,
        Math.cos(yaw) * d,
        yaw,
        id,
        d,
        d < 0.3 ? 12 : 34,
      );
      const mesh = scene.children.find((m) => m.count);
      mesh.getMatrixAt(0, matrix);
      const legs = mesh.geometry.attributes.legs;
      const ankle = 0.42 * (Math.sin(legs.getZ(0)) + Math.sin(legs.getW(0)));
      const shoe = new T.Vector3(-0.1, 0, ankle).applyMatrix4(matrix);
      first ??= shoe;
      assert.ok(
        first.distanceTo(shoe) < 0.001,
        "stance drift for walker " + id,
      );
    }
  }
});
