import test from "node:test";
import assert from "node:assert/strict";
import { crown, trunk } from "../public/trees.js";

test("Fifth Avenue trees have distinct silhouettes and stable branch geometry",()=>{
  const spreads=[];
  for(const seed of [3,20,37,54]){
    const canopy=crown(seed,450,.137);
    canopy.computeBoundingBox();
    const {min,max}=canopy.boundingBox;
    assert.ok(min.y>.26 && max.y<1.15);
    assert.equal(canopy.attributes.position.count,450*4);
    spreads.push(max.x-min.x);
    assert.deepEqual(canopy.attributes.position.array,crown(seed,450,.137).attributes.position.array);
    const wood=trunk(seed,true);
    assert.ok(wood.attributes.position.array.every(Number.isFinite));
    assert.ok(wood.index.count>trunk(seed).index.count);
  }
  assert.ok(Math.max(...spreads)>1.45*Math.min(...spreads));
});
