import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { heavy } from "../public/vehicles.js";
import { traffic } from "../public/fleet.js";
import { occupant, odometer } from "../public/crew.js";
import { traffic as schedule } from "../public/signals.js";

function drawn(kind, tint = 0) {
  const scene = new T.Scene(), pool = heavy(scene);
  pool.begin();
  pool.add(kind, 0, 0, 0, 0, tint, false, 7);
  pool.finish();
  scene.updateMatrixWorld();
  return scene.children.filter((m) => m.count && !m.material.isMeshBasicMaterial);
}

test("a city bus has published dimensions and a saloon you can see into", () => {
  const meshes = drawn("bus"), body = new T.Box3(), all = new T.Box3();
  let triangles = 0;
  for (const m of meshes) {
    const box = new T.Box3().setFromBufferAttribute(m.geometry.attributes.position);
    all.union(box);
    if (m.geometry.attributes.hub === undefined && !m.material.transparent) body.copy(box);
    triangles += m.geometry.index.count / 3;
  }
  assert.ok(Math.abs(body.max.z - body.min.z - 12.24) < 0.03, "40 ft 2 in over the body");
  assert.ok(Math.abs(body.max.x - body.min.x - 2.59) < 0.02, "102 in wide");
  assert.ok(all.min.y > -0.01 && all.max.y < 3.3);
  assert.ok(triangles < 60000);
  const hub = meshes.find((m) => m.geometry.attributes.hub).geometry.attributes.hub, axles = new Set();
  for (let i = 0; i < hub.count; i++) if (hub.getY(i)) axles.add(+hub.getX(i).toFixed(3));
  const [a, b] = [...axles];
  assert.ok(Math.abs(Math.abs(a - b) - 7.207) < 0.01, "283.75 in wheelbase");
  // Look square through a side window: glass first, then something inside.
  for (const side of [-1, 1]) {
    const hits = new T.Raycaster(new T.Vector3(side * 6, 1.5, 0.75), new T.Vector3(-side, 0, 0)).intersectObjects(meshes);
    assert.ok(hits[0].object.material.transparent);
    assert.ok(Math.abs(hits[1].point.x) < 1.25);
  }
  // Daylight shows between the tyre and the edge of the arch.
  const gap = new T.Raycaster(new T.Vector3(6, 1.04, 4.05), new T.Vector3(-1, 0, 0)).intersectObjects(meshes);
  assert.ok(gap[0].point.x < 1.27, "the body is cut away over the wheel");
});

test("wheels turn by the distance travelled, even through a corner", () => {
  const miles = odometer(), r = 0.35, R = 12, step = 0.01;
  // A quarter circle 400 m from the origin, where projecting on the heading spins.
  let last = null, total = 0;
  for (let a = 0; a <= Math.PI / 2; a += step) {
    const now = miles.roll(5, 400 - R * Math.cos(a), 300 + R * Math.sin(a), a, r);
    if (last !== null) {
      const turned = (now - last + Math.PI * 2) % (Math.PI * 2);
      assert.ok(Math.abs(turned - (R * step) / r) < 1e-3);
      total += turned;
    }
    last = now;
  }
  assert.ok(Math.abs(total * r - (R * Math.PI) / 2) < 0.15);
  const parked = miles.roll(5, 0, 0, 0, r);
  assert.equal(miles.roll(5, 0, 0, 0, r), parked);
  assert.equal(parked, last, "a jump to another street does not spin them");
});

test("each vehicle keeps its own people, and no two on the road share a key", () => {
  const looks = Array.from({ length: 60 }, (_, who) => occupant(who * 1000, 0));
  assert.deepEqual(occupant(3000, 0), looks[3]);
  for (const part of ["skin", "hair", "coat", "style"]) assert.ok(new Set(looks.map((l) => l[part])).size > 2);
  const riders = looks.filter((_, who) => occupant(who * 1000, 1).present).length;
  assert.ok(riders > 8 && riders < 40);
  const scene = new T.Scene(), cars = traffic(scene);
  cars.add(0, 0, 0, 0, 0xffffff, 0, 12);
  cars.add(9, 0, 0, 0, 0xffffff, 0, 13);
  const ride = scene.children.find((m) => m.geometry.attributes.ride).geometry.attributes.ride;
  assert.deepEqual([ride.getY(0), ride.getY(1)], [12, 13]);
  const drive = schedule();
  for (const t of [1000, 1040, 1064, 1090]) {
    const keys = [];
    drive(t, (x, z, angle, car, braking, who) => keys.push(who));
    assert.ok(keys.length > 10 && keys.every(Number.isInteger));
    assert.equal(new Set(keys).size, keys.length);
  }
});
