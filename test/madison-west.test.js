import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "../public/three.module.min.js";
import {build,outline} from "../public/madison-west.js";
import {SITES, showLandmark} from "../public/landmarks.js";

test("10 Madison Square West matches the seed lot, permits edits and leaves the station independent",()=>{
  const lot=JSON.parse(readFileSync(new URL("../public/city.json",import.meta.url))).lots.find(l=>l.id===367681);
  assert.deepEqual(outline,lot.p.slice(0,-1));
  assert.equal(showLandmark({...lot,rev:1}),false);
  assert.deepEqual(SITES.find(s=>s[0]==="madison-bikes")[1],[]);
  const brush = new Proxy({}, { get: (_,k) => k==="createLinearGradient"?()=>({addColorStop(){}}):()=>{} });
  const original=globalThis.document;
  try {
    globalThis.document={createElement:()=>({getContext:()=>brush})};
    const model=build({capabilities:{getMaxAnisotropy:()=>1}});
    const bounds=new T.Box3().setFromObject(model);
    assert.ok(Math.abs(bounds.max.y-lot.h)<.01);
    assert.ok(bounds.min.y>=-.02);
    assert.ok(model.children.length<30);
    for(const m of model.children){
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
      if(m.isInstancedMesh) assert.ok(m.instanceMatrix.array.every(Number.isFinite));
    }
  } finally {
    if(original===undefined) delete globalThis.document;
    else globalThis.document=original;
  }
});
