import test from "node:test";
import assert from "node:assert/strict";
import data from "../public/block.json" with {type:"json"};
import {parkTrees} from "../public/madison-grove.js";

test("the park reaches Madison and new trees stay on the lawns",()=>{
  const trees=parkTrees(data.walk);
  assert.ok(trees.length>55&&trees.length<110);
  assert.ok(trees.some(([x])=>x>230));
  assert.deepEqual(trees,parkTrees(data.walk));
  function inside(r,x,z){
    return r.reduce((hit,[a,b],i)=>{
      const [u,v]=r.at(i-1);
      return (b>z)!==(v>z)&&x<a+(z-b)*(u-a)/(v-b)?!hit:hit;
    },false);
  }
  for(const [x,,z] of trees){
    assert.ok(inside(data.park[1][0],x,z));
    assert.ok(!data.walk.some(r=>r.filter(p=>inside(p,x,z)).length%2));
    assert.ok(Math.hypot(x-154,z+57)>=12);
  }
});
