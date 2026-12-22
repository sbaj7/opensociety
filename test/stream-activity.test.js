import {test} from "node:test";
import assert from "node:assert/strict";
import {streamedActivity} from "../public/stream-activity.js";

test("streamed Seventh Avenue actors follow the road lifetime and share phases",()=>{
  const roads=[["seed",[[0,0],[1,1]]]], pos={x:100,z:-1390};
  const nearby=streamedActivity(roads,{contains:()=>false});
  const road=["7 AVE",[[102.38,-1390.95],[140.46,-1459.09]],21];
  roads.push(road);
  const [p]=nearby(pos);
  assert.equal(p.w,10.5);
  assert.equal(p.way,-1);
  assert.deepEqual(p.point(0,0),road[1][0]);
  assert.equal([...nearby({x:0,z:0})].length,0);
  roads.pop();
  assert.equal([...nearby(pos)].length,0);
  roads.push(["W 40 ST",[[1,-1400],[101,-1400]]],structuredClone(road));
  assert.equal([...nearby(pos)][1].id,p.id);
});
