import {test} from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import tile from "../public/tiles/-2/4.json" with {type:"json"};
import {build,row} from "../public/wash-row.js";

test("Washington Square North keeps six distinct editable lot footprints",()=>{
  const group=build();
  group.updateMatrixWorld(true);
  assert.equal(group.children.length,6);
  for(const {id,p,h,left,right} of row) {
    const surveyed=tile.lots.find(l=>l.id===id);
    assert.deepEqual({id,p,h},surveyed);
    const house=group.getObjectByName("lot-"+id);
    const shell=house.getObjectByName("Surveyed shell");
    const vertices=shell.geometry.attributes.position;
    const actual=Array.from({length:vertices.count},(_,i)=>
      new T.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(shell.matrixWorld));
    for(const [x,z] of p) {
      assert.ok(actual.some(v=>v.distanceTo(new T.Vector3(x,h,z))<.001));
    }
    const [a,b]=p[left],[u,v]=p[right];
    const facing=new T.Vector3(0,0,1).applyQuaternion(house.quaternion);
    assert.ok(facing.z>.8 && facing.x<-.5);
    assert.ok(Math.hypot(a-u,b-v)>7.8);
    assert.equal(house.children.length,3);
    assert.ok(house.children[1].isInstancedMesh);
    assert.ok(house.children[2].isInstancedMesh);
  }
  group.children[0].visible=false;
  assert.ok(group.children.slice(1).every(h=>h.visible));
});
