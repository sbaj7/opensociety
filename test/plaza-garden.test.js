import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { plazaGarden } from "../public/plaza-garden.js";

test("garden respects plaza elevations and leaves the shared placement generator untouched",()=>{
  const g=new T.Group();
  let calls=0;
  plazaGarden(g,[[1,3],[5,-2]],[[1,-4],[3,-7],[8,-4]],()=>.25,()=>calls++);
  assert.equal(calls,0);
  assert.deepEqual(g.children.map(m=>m.count),[2,3,2,1]);
  for(const mesh of g.children) {
    assert.ok(mesh.castShadow && mesh.receiveShadow);
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    assert.ok(mesh.geometry.attributes.position.count<4000);
    assert.equal(mesh.instanceMatrix.array[13],.25);
  }
  const canopy=new T.Box3().setFromObject(g.children[0]);
  assert.ok(canopy.min.y>2.19 && canopy.max.y<3.21);
});
