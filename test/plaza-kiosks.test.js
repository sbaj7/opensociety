import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { plazaKiosks } from "../public/plaza-kiosks.js";
import { LINES } from "../public/plaza.js";

test("kiosk hatches face the queues, preserve elevations and have open counters",()=>{
  const group=plazaKiosks((x,z)=>x+z);
  group.updateMatrixWorld();
  assert.equal(group.children.length,2);
  for(const [i,stand] of group.children.entries()) {
    const [x,z]=[[53.2,-14.8],[74,-111.6]][i];
    assert.deepEqual(stand.position.toArray(),[x,x+z,z]);
    const [u,v]=LINES[i];
    const local=stand.worldToLocal(new T.Vector3(u,x+z+1.55,v));
    assert.ok(local.z>[2.15,1.25][i] && Math.abs(local.x)<.6);
    assert.ok(stand.getObjectByName("Menu"));
    assert.ok(stand.getObjectByName("Fascia"));
    assert.equal(Boolean(stand.getObjectByName("Chalkboard")),i===0);
    assert.equal(stand.children.length,i===0?7:6);
    const ray = new T.Raycaster(stand.localToWorld(new T.Vector3(0,1.55,3)),
      new T.Vector3(0,0,-1).applyQuaternion(stand.quaternion));
    const hits=ray.intersectObject(stand);
    assert.ok(hits.length>0);
    assert.ok(hits[0].distance>3-[2.15,1.25][i]+.5);
  }
});
