import test from "node:test";
import assert from "node:assert/strict";
import { build, row } from "../public/east23.js";
import * as T from "../public/three.module.min.js";
import city from "../public/city.json" with {type:"json"};

test("park-facing East 23rd shops preserve four individually editable survey lots",()=>{
  const brush=new Proxy({}, {get:(_,k)=>k==="createLinearGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  try{
    const g=build({capabilities:{getMaxAnisotropy:()=>1}});
    assert.equal(g.children.length,4);
    for(const {id,p} of row){
      const lot=city.lots.find(l=>l.id===id),child=g.getObjectByName("lot-"+id);
      assert.deepEqual([...p].sort(),lot.p.slice(0,-1).sort());
      const bounds=new T.Box3().setFromObject(child);
      assert.ok(Math.abs(bounds.max.y-lot.h)<.01);
      for(const v of [...bounds.min,...bounds.max])assert.ok(Number.isFinite(v));
      assert.ok(child.children.length<25);
    }
  }finally{delete globalThis.document;}
});
