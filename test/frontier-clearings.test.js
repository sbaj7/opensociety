import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import {clearings} from "../public/frontier-clearings.js";

test("live work clears only intersecting scenery and restores exact positions and tints",()=>{
  const terrain=clearings(()=>2);
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3);
  for(const [i,x] of [0,6,14].entries()){
    mesh.setMatrixAt(i,new T.Matrix4().makeScale(2,2,2).setPosition(x,2,0));
    mesh.setColorAt(i,new T.Color(i/3,.1,.7));
  }
  const matrices=mesh.instanceMatrix.array.slice(),colors=mesh.instanceColor.array.slice();
  terrain.register(mesh,true);
  const wall={site:"park/wall",rev:1,x:0,z:0,parts:[{at:[0,1,0],size:[20,2,1],rot:[0,Math.PI/4,0]}]};
  terrain.sync([wall]);
  assert.equal(mesh.count,2);
  assert.equal(mesh.instanceMatrix.array[12],6);
  assert.equal(mesh.instanceColor.array[0],colors[3]);
  const version=mesh.instanceMatrix.version;
  terrain.sync([structuredClone(wall)]);
  assert.equal(mesh.instanceMatrix.version,version);
  terrain.sync([{...wall,rev:2,parts:[{at:[14,1,0],size:[2,2,2]}]}]);
  assert.equal(mesh.count,2);
  assert.equal(mesh.instanceMatrix.array[12],0);
  terrain.sync([{...wall,rev:3,parts:[{at:[0,9,0],size:[40,1,40]}]}]);
  assert.equal(mesh.count,3);
  terrain.sync([wall]);
  terrain.sync([]);
  assert.equal(mesh.count,3);
  assert.deepEqual(mesh.instanceMatrix.array,matrices);
  assert.deepEqual(mesh.instanceColor.array,colors);
});
