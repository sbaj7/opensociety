import test from "node:test";
import assert from "node:assert/strict";
import city from "../public/city.json" with {type:"json"};
import * as T from "../public/three.module.min.js";
import {build,outline} from "../public/worth-north.js";

test("212 Fifth Avenue uses the surveyed parcel, stepped crown and inset windows",()=>{
  const lot=city.lots.find(l=>l.id===748423);
  assert.deepEqual(outline,lot.p.slice(0,-1));
  const brush=new Proxy({},{get:(_,k)=>k==="createLinearGradient"?()=>({addColorStop(){}}):()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  try{
    const building=build({capabilities:{getMaxAnisotropy:()=>1}});
    assert.equal(building.name,"lot-748423");
    const box=new T.Box3().setFromObject(building);
    assert.ok(Math.abs(box.max.y-lot.h)<1e-5);
    assert.ok(box.min.x>88&&box.max.x<138&&box.min.z> -296&&box.max.z< -254);
    assert.ok(building.children.length<24);
    assert.ok(building.children.some(m=>m.geometry.attributes.room));
    for(const m of building.children){
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
      if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    }
  }finally{delete globalThis.document;}
});
