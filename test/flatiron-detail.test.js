import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import {details,rhythm} from "../public/flatiron-detail.js";
test("parcel details retire on the first edit without disturbing adjacent roofs",()=>{
  const lots=[10,30,50].map((x,i)=>({id:100+i,p:[[x,0],[x+14,0],[x+14,16],[x,16]],style:4,h:24}));
  const scene=new T.Scene(),retire=details(scene,lots,new Set([102]));
  const active=()=>{
    const m=new T.Matrix4(),a=[];
    for(const mesh of scene.children)for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      assert.ok(m.elements.every(Number.isFinite));
      if(m.determinant()>0)a.push(m.elements[12]);
    }
    return a.sort((a,b)=>a-b);
  };
  const before=active();
  assert.ok(before[0]<25&&before.at(-1)>26&&before.at(-1)<48);
  retire(100);retire(100);
  assert.deepEqual(active(),before.filter(x=>x>27));
  retire(101);
  assert.equal(active().length,0);
  assert.notDeepEqual(rhythm(100),rhythm(101));
});
