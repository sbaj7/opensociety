import test from "node:test";
import assert from "node:assert/strict";
import {Scene} from "../public/three.module.min.js";
import {footpaths} from "../public/frontier-paths.js";
import {settlers} from "../public/frontier-life.js";

function opacity(map,x,z){
  const {width,data}=map.image;
  const u=Math.floor((x+15.5)*width/36),v=Math.floor((18-z)*width/36);
  return data[(u+v*width)*4+3];
}

test("journeys wear the correct bank and shared trails deepen",()=>{
  const scene=new Scene(),draw=footpaths(scene);
  const mesh=scene.getObjectByName("Camp footpaths"),map=mesh.material.map;
  const route={length:10,point:s=>[s-5,-8]};
  draw([route]);
  const single=opacity(map,0,-8);
  assert.ok(single>100);
  assert.equal(opacity(map,0,8),0);
  draw([route,route]);
  assert.ok(opacity(map,0,-8)>single);
  draw([]);
  assert.equal(mesh.visible,false);
});

test("live construction diverts paths and unchanged snapshots reuse the texture",()=>{
  const scene=new Scene(),people=settlers(scene);
  const mesh=scene.getObjectByName("Camp footpaths"),map=mesh.material.map;
  const state={population:14,projects:[{x:0,z:-3}]};
  people.sync(state);
  const version=map.version;
  people.sync({...state,turn:20});
  people.update(4);
  assert.equal(map.version,version);
  const before=map.image.data.slice();
  let site;
  for(let x=-10;x<=14;x++)for(let z=-13;z<=13;z++)
    if(opacity(map,x,z)>80)site={x,z};
  assert.ok(site);
  people.sync({...state,projects:[...state.projects,site]});
  assert.equal(mesh.material.map,map);
  assert.ok(map.version>version);
  assert.equal(opacity(map,site.x,site.z),0);
  people.sync(state);
  assert.ok(map.image.data.every((v,i)=>v===before[i]));
});
