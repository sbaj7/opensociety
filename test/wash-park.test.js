import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { buildPark } from "../public/wash-park.js";

test("Washington Square aligns its basin with the arch and keeps street edges clear", () => {
  const park = buildPark();
  const pool = park.getObjectByName("Washington Square Fountain");
  const center = pool.getWorldPosition(new T.Vector3());
  assert.ok(Math.abs(center.x+629.46)<.02 && Math.abs(center.z-1131.46)<.02);
  assert.equal(pool.geometry.parameters.radius,9);
  assert.ok(park.getObjectByName("Lawns").geometry.index.count > 2000);
  const pavement = park.children[0];
  const edge = new T.Box3().setFromObject(pavement);
  assert.ok(edge.min.x > -810 && edge.max.x < -470);
  assert.ok(edge.min.z > 975 && edge.max.z < 1270);
});

test("surveyed trees are instanced and avoid the arch and park building", () => {
  const noop = () => {};
  const ctx = new Proxy({getImageData:()=>({data:new Uint8Array(256*256*4)})},
    {get:(target,k)=>target[k]??noop});
  globalThis.document = {createElement:()=>({getContext:()=>ctx})};
  try {
    const park = buildPark();
    const grove = park.children.at(-1);
    const m = new T.Matrix4();
    let count = 0;
    assert.ok(grove.isGroup && grove.children.length<=24);
    for (const tree of grove.children) {
      if (!tree.instanceColor) continue;
      count += tree.count;
      for (let i=0;i<tree.count;i++) {
        tree.getMatrixAt(i,m);
        const [x,,z] = m.elements.slice(12,15);
        assert.ok(Math.abs(x)>12 || z>15);
        assert.ok(x< -70 || x> -43 || z<95 || z>108);
        assert.ok(Math.hypot(x-.49,z-56.065)>24);
      }
    }
    assert.ok(count>200);
  } finally {
    delete globalThis.document;
  }
});

test("a car approaching from the arch stops before the fountain basin", async () => {
  const { advance, spawn } = await import("../src/simulation.js");
  const car = { ...spawn(), x: -629.46, z: 1110, heading: Math.PI, speed: 10 };
  const edits = new Map();
  for (let i = 0; i < 60; i++) advance(car, [1, 0, false], edits);
  assert.ok(car.z > 1116 && car.z < 1131.46 - 11.72 - 2);
});
