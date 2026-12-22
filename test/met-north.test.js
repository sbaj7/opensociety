import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import {build} from "../public/met-north.js";

test("Eleven Madison steps inward, leaving the former bridge independently editable",()=>{
  const brush=new Proxy({},{get:(_,k)=>k==="createLinearGradient"?()=>({addColorStop(){}}):()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  try {
    const model=build({capabilities:{getMaxAnisotropy:()=>1}});
    const tower=model.getObjectByName("lot-1273168");
    const bridge=model.getObjectByName("lot-1115385");
    assert.ok(bridge && !bridge.children.length && bridge!==tower);
    const box=new T.Box3().setFromObject(tower);
    assert.ok(box.max.y>134&&box.max.y<136&&box.min.y===0);
    assert.ok(box.min.x>225&&box.max.x<369&&box.min.z> -116&&box.max.z<1);
    assert.ok(tower.children.length<=20);
    for(const m of tower.children){
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
      if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    }
    const slabs=tower.children.filter(m=>m.position.y>0);
    assert.equal(slabs.length,8);
    const width=m=>new T.Box3().setFromObject(m).getSize(new T.Vector3()).x;
    assert.ok(width(slabs.at(-1))<width(slabs[0])*.35);
  }finally{delete globalThis.document;}
});
