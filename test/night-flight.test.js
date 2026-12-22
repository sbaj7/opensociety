import test from "node:test";
import assert from "node:assert/strict";
import {flight,nightFlight} from "../public/night-flight.js";
import * as T from "../public/three.module.min.js";
import city from "../public/city.json" with {type:"json"};

test("shuttle clears neighboring facades, lands and yields to roof edits",()=>{
  const pos=new T.Vector3(),dir=pos.clone(),previous=pos.clone();
  const nearby=city.lots.filter(l=>l.h>20&&l.p.some(([x,z])=>x>30&&x<215&&z> -235&&z<60));
  for(let i=0;i<=480;i++){
    flight(i/10,pos,dir);
    if(i)assert.ok(previous.distanceTo(pos)<1.5);
    previous.copy(pos);
    for(const {p,id,h} of nearby){
      if(h<pos.y)continue;
      for(let j=0;j<p.length;j++){
        const [x,z]=p[j],[u,v]=p.at(j-1),dx=u-x,dz=v-z;
        const t=Math.max(0,Math.min(1,((pos.x-x)*dx+(pos.z-z)*dz)/(dx*dx+dz*dz||1)));
        assert.ok(Math.hypot(x+dx*t-pos.x,z+dz*t-pos.z)>4.7,String([i,id,...pos.toArray()]));
      }
    }
  }
  assert.equal(pos.y,22.24);
  const scene=new T.Scene(),lot={},update=nightFlight(scene,new Map([[702116,lot]]));
  update(pos,14);
  assert.ok(scene.children.every(m=>m.visible));
  lot.rev=1;
  update(pos,15);
  assert.deepEqual(scene.children.map(m=>m.visible),[true,false]);
});
