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

test("people who linger sit on chairs, stand on the ground and keep clear of walkers", async () => {
  const { sitting, standing } = await import("../public/people.js"),
    { lingering } = await import("../public/plaza.js"),
    { WALKS } = await import("../public/signals.js"),
    p = {};
  for (let id = 5000; id < 5060; id++)
    for (const side of [-1, 1]) {
      const sat = ankle(sitting(id, id), 0, side, p);
      assert.ok(sat.y > 0.08 && sat.y < 0.14, `seated foot at ${sat.y}`);
      // Hips rest on a 46 cm seat.
      assert.ok(p.hip * LINK > 0.52 && p.hip * LINK < 0.62, `seated hip ${p.hip * LINK}`);
      const stood = ankle(standing(id, id, true), 0, side, p);
      assert.ok(stood.y > 0.094 && stood.y < 0.108, `standing foot at ${stood.y}`);
    }
  const people = lingering([]);
  assert.equal(new Set(people.map((o) => o.id)).size, people.length);
  people.forEach((a, i) => {
    for (const b of people.slice(i + 1))
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.7, "people overlap");
    for (const ring of WALKS)
      ring.forEach((from, k) => {
        const to = ring[(k + 1) % ring.length],
          l2 = (to[0] - from[0]) ** 2 + (to[1] - from[1]) ** 2,
          t = Math.max(0, Math.min(1, ((a.x - from[0]) * (to[0] - from[0]) + (a.z - from[1]) * (to[1] - from[1])) / l2)),
          d = Math.hypot(from[0] + (to[0] - from[0]) * t - a.x, from[1] + (to[1] - from[1]) * t - a.z);
        assert.ok(d > 0.8, `walkers pass ${d.toFixed(2)} m from ${a.x}, ${a.z}`);
      });
  });
});
