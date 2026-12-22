import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { build, footprint } from "../public/cooper-union.js";
import district from "../src/district.json" with {type:"json"};

test("Cooper Union follows lot 34518 and faces Cooper Square",()=>{
  const lot=district.find(l=>l.id===34518);
  assert.ok(footprint.every(([x,z])=>lot.p.some(([a,b])=>a===x && b===z)));
  const building=build(), bounds=new T.Box3().setFromObject(building);
  assert.ok(Math.abs(bounds.min.y)<.001);
  assert.ok(Math.abs(bounds.max.y-lot.h)<.001);
  assert.ok(building.children.length<=12);
  for(const mesh of building.children) {
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    if(mesh.isInstancedMesh) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  }
  const south=new T.Vector3(-50.6,0,1317.745);
  const normal=new T.Vector3(-11.99,0,22.3).normalize();
  function projection(y){
    const start=south.clone().addScaledVector(normal,10);
    start.y=y;
    const hits=new T.Raycaster(start,normal.clone().negate()).intersectObject(building);
    return 10-hits[0].distance;
  }
  assert.ok(projection(5.49)>3); // canopy
  assert.ok(projection(28.36)>.65); // clock
  assert.ok(projection(2)<.5); // entry between columns
});
