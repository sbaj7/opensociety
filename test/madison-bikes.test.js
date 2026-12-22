import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { build } from "../public/madison-bikes.js";
import data from "../public/block.json" with {type:"json"};

function contains(polys,x,z) {
  return polys.some(poly=>{
    let hit=false;
    for(const ring of poly) for(let i=1;i<ring.length;i++) {
      const [a,b]=ring[i-1], [u,v]=ring[i];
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
  assert.ok(rack.children.length<=8);
  for(const mesh of rack.children) {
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
