import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { build } from "../public/one-madison.js";
import city from "../public/city.json" with {type:"json"};

test("One Madison separates the narrow tower from its low rear entrance",()=>{
  const root=build(),lot=city.lots.find(l=>l.id===1107079);
  assert.equal(root.name,"lot-"+lot.id);
  assert.deepEqual([root.position.x,root.position.z],lot.p[12]);
  assert.equal(root.children.length,3);
  const bounds=new T.Box3().setFromObject(root);
  assert.equal(bounds.max.y,lot.h);
  assert.ok(Math.abs(bounds.min.y)<1e-5);
  const m=new T.Matrix4(),widths=new Set();
  for(const mesh of root.children){
    assert.ok(mesh.isInstancedMesh && mesh.instanceMatrix.array.every(Number.isFinite));
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      if(m.elements[13]>25){
        assert.ok(m.elements[14]<21);
        if(m.elements[0]>16)widths.add(m.elements[0]);
      }
    }
  }
  assert.ok(widths.size>7);
});
