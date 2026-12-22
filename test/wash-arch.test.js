import {test} from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import district from "../src/district.json" with {type:"json"};
import {archLot,buildArch} from "../public/wash-arch.js";

test("Washington Square Arch sits on the surveyed lot with an open Fifth Avenue axis",()=>{
  const arch=buildArch();
  arch.updateMatrixWorld(true);
  const lot=district.find(l=>l.id===archLot);
  const corners=lot.p.map(([x,z])=>arch.worldToLocal(new T.Vector3(x,0,z)));
  assert.ok(corners.every(p=>Math.abs(p.z)<3.59));
  assert.ok(arch.children.length<=12);
  const ray=(x,y)=>{
    const start=arch.localToWorld(new T.Vector3(x,y,-12));
    const direction=new T.Vector3(0,0,1).transformDirection(arch.matrixWorld);
    return new T.Raycaster(start,direction).intersectObject(arch).length;
  };
  for(const x of [-4.56,0,4.56]) assert.equal(ray(x,2),0);
  for(const x of [-4.59,4.59]) assert.ok(ray(x,2)>0);
  assert.equal(ray(0,14),0);
  assert.ok(ray(0,14.5)>0);
  const bounds=new T.Box3().setFromObject(arch);
  assert.ok(Math.abs(bounds.max.y-73.5*.3048)<.001);
});

test("multiplayer cars pass through the opening but hit each pier and respect edits", async () => {
  const {indexLot, spawn, advance} = await import("../src/simulation.js");
  const base = district.find(l=>l.id===archLot);
  indexLot(base);
  const arch=buildArch();
  function drive(x, edit) {
    const start=arch.localToWorld(new T.Vector3(x,0,12));
    const body={...spawn(),x:start.x,z:start.z,heading:arch.rotation.y,speed:8};
    const edits=new Map(edit ? [[archLot,edit]] : []);
    for(let i=0;i<50;i++) advance(body,[1,0,false],edits);
    return arch.worldToLocal(new T.Vector3(body.x,0,body.z)).z;
  }
  assert.ok(drive(0)<-8);
  for (const x of [-6,6]) assert.ok(drive(x)>5);
  assert.ok(drive(0,{height:30})>5);
  assert.ok(drive(0,{height:base.h,tiers:[{height:base.h}]})>5);
  assert.ok(drive(-6,{height:0})<-8);
});
