import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { build } from "../public/madison-bikes.js";
import data from "../public/block.json" with {type:"json"};

function contains(polys,x,z) {
  return polys.some(poly=>{
    let hit=false;
    for(const ring of poly) for(let i=0;i<ring.length;i++) {
      const [a,b]=ring.at(i-1), [u,v]=ring[i];
      if ((b>z)!==(v>z) && x<a+(u-a)*(z-b)/(v-b)) hit=!hit;
    }
    return hit;
  });
}
test("Madison station stays on the surveyed sidewalk and off Broadway",()=>{
  const rack=build(), m=new T.Matrix4(), p=new T.Vector3();
  rack.updateMatrixWorld();
  assert.equal(rack.getObjectByName("tyre").count,24);
  assert.equal(rack.getObjectByName("cheek").count,50);
  assert.ok(rack.children.length<=9);
  assert.equal(rack.getObjectByName("Contact shadows").count,25);
  for(const mesh of rack.children) {
    if(mesh.name==="Contact shadows") { assert.equal(mesh.material.depthWrite,false); continue; }
    assert.ok(mesh.isInstancedMesh && mesh.castShadow && mesh.receiveShadow);
    mesh.geometry.computeBoundingBox();
    const {min,max}=mesh.geometry.boundingBox;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      m.premultiply(mesh.matrixWorld);
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
        p.set(x,y,z).applyMatrix4(m);
        assert.ok(contains(data.walk,p.x,p.z));
        assert.ok(!contains(data.road,p.x,p.z));
        assert.ok(p.z>=-196 && p.z<=-176);
      }
    }
  }
});

import { madisonPaths } from "../public/street.js";
import { footpath } from "../public/footpaths.js";
test("Broadway walkers stay on footways clear of docking equipment",()=>{
  for(const ring of madisonPaths){
    const path=footpath(ring);
    for(let s=0;s<path.length;s+=.12){
      const [x,z]=path.at(s,1);
      assert.ok(contains(data.walk,x,z)||contains(data.park,x,z),String([x,z]));
      const toEast=x-(68.31-.10*(z+177.23)+1.65);
      assert.ok(toEast<-.7 || toEast>2.15);
    }
  }
});

import {beds} from "../public/square-edge.js";
import {lingering} from "../public/plaza.js";
test("seating on both sides of Fifth clears streets and pedestrians",()=>{
  for(const [x,z,a] of beds){
    const c=Math.cos(a),s=Math.sin(a);
    for(const u of [-.76,0,1.32])for(const w of [-2.18,0,2.18]){
      const X=x+c*u+s*w,Z=z-s*u+c*w;
      assert.ok(!contains(data.road,X,Z)&&(contains(data.walk,X,Z)||contains(data.park,X,Z)),String([X,Z]));
    }
    for(const {x:X,z:Z} of lingering([])){
      const u=(X-x)*c-(Z-z)*s,w=(X-x)*s+(Z-z)*c;
      assert.ok(u< -1.1||u>1.66||Math.abs(w)>2.5,String([X,Z,x,z]));
    }
  }
});
