import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { traffic } from "../public/fleet.js";

test("cars have a visible driver behind clear glass, and wheels that roll", () => {
  const scene = new T.Scene(), cars = traffic(scene);
  for (const type of [0, 1, 2]) {
    cars.reset();
    cars.add(0, 0, 0, 0, 0xffffff, type);
    cars.finish();
    scene.updateMatrixWorld();
    const active = scene.children.filter((m) => m.count),
      belt = type === 1 ? 1.08 : 0.9,
      hits = new T.Raycaster(new T.Vector3(6, belt + 0.33, -0.12), new T.Vector3(-1, 0, 0)).intersectObjects(active);
    assert.ok(hits[0].object.material.transparent, "glass first");
    assert.equal(hits[1].object.geometry.attributes.color.count > 0, true);
    assert.ok(Math.abs(hits[1].point.x - 0.45) < 0.08, "then the driver, on the left");
    const wheel = active.find((m) => m.geometry.attributes.hub), hub = wheel.geometry.attributes.hub, p = wheel.geometry.attributes.position;
    let rolling = 0;
    for (let i = 0; i < hub.count; i++) {
      const r = hub.getY(i);
      if (!r) continue;
      rolling++;
      assert.ok(Math.hypot(p.getY(i) - r, p.getZ(i) - hub.getX(i)) < r + 1e-3);
    }
    assert.ok(rolling > 400);
    for (const m of active) for (const v of m.geometry.attributes.position.array) assert.ok(Number.isFinite(v));
  }
});
