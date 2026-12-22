import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parkEdge, dividerPosts} from "../public/plaza.js";
import {LANES} from "../public/signals.js";
const data=JSON.parse(readFileSync(new URL("../public/block.json",import.meta.url)));
function onWalk(x,z){
  return data.walk.some(rings=>{
    let inside=false;
    for(const ring of rings) ring.forEach(([u,v],i)=>{
      const [a,b]=ring[(i+1)%ring.length];
      if((v>z)!==(b>z) && x<u+(a-u)*(z-v)/(b-v)) inside=!inside;
    });
    return inside;
  });
}
test("each Fifth Avenue planter base sits entirely on the mapped sidewalk",()=>{
  for(const [x,z] of parkEdge) for(let i=0;i<24;i++)
    assert.ok(onWalk(x+.62*Math.cos(i*Math.PI/12),z+.62*Math.sin(i*Math.PI/12)),String([x,z]));
});
test("park planters and lane separators clear every ambient traffic centerline",()=>{
  for(const p of parkEdge.concat(dividerPosts)) for(const {line,bus} of LANES){
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],dx=line[i][0]-x,dz=line[i][1]-z;
      const t=Math.min(1,Math.max(0,((p[0]-x)*dx+(p[1]-z)*dz)/(dx*dx+dz*dz)));
      const distance=Math.hypot(p[0]-x-t*dx,p[1]-z-t*dz);
      assert.ok(distance>(bus?1.35:1.12)+(parkEdge.includes(p)?.62:.11),String([p,distance]));
    }
  }
});
