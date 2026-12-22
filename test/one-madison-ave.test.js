import test from "node:test";
import assert from "node:assert/strict";
import city from "../public/city.json" with {type:"json"};
import * as T from "../public/three.module.min.js";
import {build,outline} from "../public/one-madison-ave.js";

test("One Madison Avenue keeps the clock tower notch and batches the office tower",()=>{
  assert.deepEqual(outline,city.lots.find(l=>l.id===1114315).p.slice(0,-1));
  const model=build(),p=new T.Vector3(),m=new T.Matrix4();
  assert.equal(model.name,"lot-1114315");
  assert.equal(model.children.length,5);
  const bounds=new T.Box3().setFromObject(model);
  assert.ok(bounds.max.y>130&&bounds.max.y<135);
  for(const mesh of model.children.slice(1)){
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      p.setFromMatrixPosition(m);
      const x=p.x-188.12,z=p.z-5.73;
      assert.ok(.875*x+.484*z>26.3||.484*x-.875*z<37.9);
    }
  }
});
