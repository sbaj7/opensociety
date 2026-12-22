import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";

// Eleven Madison Avenue. The survey fixes the block corners and 135 m cap.
// Linked limestone bays, three-storey corner vaults and stepped volume after
// https://slgreen.com/properties/11-madison-avenue/ . Tier depths are estimates.
const corners=[[254.8,-114.45],[367.44,-52.08],[338.97,-.65],[226.33,-63.02]];
function position(u,v){
  const [a,b,,d]=corners;
  return a.map((n,i)=>n+(b[i]-n)*u/128.75+(d[i]-n)*v/58.8);
}
function plan(x,z,cut,folds){
  const r=128.75-x,b=58.8-z;
  const front=[[x+cut,z]];
  if(folds){
    const w=(r-x-2*cut)/folds;
    for(let i=0;i<folds;i++){
      const u=x+cut+w*i;
      front.push([u+w*.17,z-2],[u+w*.83,z-2],[u+w,z]);
    }
  }else front.push([r-cut,z]);
  const north=front.map(([u,v])=>position(u,v));
  const south=front.map(([u,v])=>position(128.75-u,58.8-v));
  return [...north,position(r,z+cut),position(r,b-cut),...south,position(x,b-cut),position(x,z+cut)];
}

export function build(renderer){
  const root=new T.Group();
  const {opening,mats,wall,stamp,slab,finish}=masonry(renderer,{
    base:0xece4d6,plain:0xe1d8c6,glass:0xbfc9c8,
  });
  mats.metal.color.set(0x53402a);
  mats.lamp=new T.MeshBasicMaterial({color:new T.Color(2.5,1.6,.7)});
  // Bronze entrance doors sit behind the stone arch, with a pendant
  // suspended over the landing. Each corner has two perpendicular arches.
  function portal(f,u,v,entry){
    const c=(u+v)/2,w=v-u-1.4, depth=entry?3.3:.7;
    opening(f,u,v,0,15,{c,w,sill:.12,head:13.65,arch:true,mat:"base",deep:depth,row:1});
    for(const side of [-1,1]) for(let j=0;j<3;j++)
      stamp("shaft",f,c+side*(w/2+.1+.18*j),.06,5.1,.155,10.2,.17);
    if(entry){
      for(const k of [-1,0,1])stamp("block",f,c+k*1.38,-depth+.16,2,.1,4,.16,"metal");
      stamp("block",f,c,-depth+.16,4,3,.2,.16,"metal");
      stamp("shaft",f,c,-1.68,11.4,.06,4.8,.06,"metal");
      for(let j=0;j<3;j++)stamp("shaft",f,c,-1.68,8.35+j*.35,.61+j*.22,.28,.61+j*.22,"lamp");
    }else{
      for(let j=1;j<8;j++)stamp("block",f,u+.7+j*w/8,-.26,5.1,.105,10,.12);
    }
  }
  corners.forEach((p,i)=>{
    const f=straight(p,corners[(i+1)%4]),n=i%2?6:13,w=f.len/n;
    for(let j=0;j<n;j++){
      const a=j*w,end=j===0||j===n-1;
      if(end||i===3||(i===2&&j===6))portal(f,a,a+w,end||i===2);
      else{
        for(let k=0;k<3;k++){
          const l=a+k*w/3,c=l+w/6;
          opening(f,l,l+w/3,0,8,{c,w:w/3-1,sill:.58,head:7.42,deep:.52,mat:"base",row:2});
          opening(f,l,l+w/3,8,15,{c,w:w/3-1,sill:8.62,head:13.7,deep:.36,mat:"base"});
        }
      }
    }
    stamp("block",f,f.len/2,0,14.71,f.len,.25,.84);
  });
  slab(corners,15,"roof");
  // Twenty-seven office levels above the three-storey entry.
  let bottom=15;
  for(const [x,z,cut,folds,floors] of [
    [.12,.12,2.4,0,6],[3,3,7,5,6],[9,6,9,5,5],
    [18,9,10,3,4],[28,12,10,3,3],[39,16,8,0,2],[48,20,5,0,1]
  ]){
    const ring=plan(x,z,cut,folds),h=4.4,top=bottom+floors*h;
    ring.forEach((a,i)=>{
      const f=straight(a,ring[(i+1)%ring.length]),n=Math.max(1,Math.round(f.len/3.14)),w=f.len/n;
      if(f.len<3)wall(f,0,f.len,bottom,top,"base");
      else for(let j=0;j<n;j++){
        const u=j*w;
        for(let k=0;k<floors;k++){
          const y=bottom+k*h;
          opening(f,u,u+w,y,y+h,{c:u+w/2,w:Math.min(1.95,w*.63),sill:y+.94,
            head:y+3.87,mat:"base",deep:.34,v0:bottom,row:k%2});
        }
        if(j%3===0)stamp("block",f,u+.19,.075,(bottom+top)/2,.29,top-bottom,.26);
      }
      stamp("block",f,f.len/2,.04,top-.17,f.len,.33,.44);
      stamp("block",f,f.len/2,-.1,top+.23,f.len,.46,.24);
    });
    slab(ring,top,"roof");
    bottom=top;
  }
  const tower=finish();
  tower.name="lot-1273168";
  // The old skybridge was removed. Its lot stays independently editable.
  const bridge=new T.Group();
  bridge.name="lot-1115385";
  root.add(tower,bridge);
  return root;
}
