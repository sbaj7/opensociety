import test from "node:test";
import assert from "node:assert/strict";
import {destinations,fitDistance} from "../public/frontier-visits.js";
test("project links frame collaborators together and preserve individual credit",()=>{
  const field={project:"park",title:"Court",x:106,z:-194,radius:82,handle:"lee"};
  const stand={...field,title:"Stand",x:196,radius:15,handle:null};
  const grouped=destinations([field,stand,{...stand,project:"other"}]);
  assert.equal(grouped.size,2);
  const park=grouped.get("park");
  assert.deepEqual(park.credits,["@lee","Guest"]);
  assert.deepEqual(park.pieces,[field,stand]);
  for(const w of park.pieces)assert.ok(Math.hypot(w.x-park.x,w.z-park.z)+w.radius<=park.radius);
  assert.equal(destinations([stand]).get("park").title,"Stand");
  assert.equal(destinations([]).has("park"),false);
  assert.equal(destinations([{...field,project:"<script>"},{...field,x:Infinity}]).size,0);
});
test("a large field fits landscape and portrait cameras within zoom limits",()=>{
  for(const [aspect,fov] of [[16/9,49],[390/844,62]]){
    const distance=fitDistance(82,fov,aspect);
    const half=Math.atan(Math.tan(fov*Math.PI/360)*Math.min(aspect,1));
    assert.ok(distance*Math.sin(half)>82);
  }
  assert.equal(fitDistance(2000,49,1),640);
});
