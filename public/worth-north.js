import { masonry, straight } from "./masonry.js?v=town1";
import { sign } from "./facade-parts.js";

// 212 Fifth Avenue. City lot 748423, 91 m. See Vertical Access's survey
// https://vertical-access.com/projects/212-fifth-avenue-2/
// Bay rhythm, relief and penthouse setbacks are estimates.
export const outline=[[125.63,-257.49],[118.42,-261.37],[90.01,-276.64],
  [92.18,-291.13],[92.41,-292.62],[92.46,-292.64],[95.35,-293.59],
  [119.05,-280.85],[134.73,-272.42],[134.32,-271.66],[132.6,-268.46],[126.47,-257.04]];
export function build(renderer){
  const kit=masonry(renderer,{brick:true,shaft:0xae7859,base:0xeadcc4,plain:0xe3d1b2,
    leaf:0xe0cbaa,glass:0xc2d0dc});
  const {wall,opening,stamp,mats,slab}=kit;
  mats.metal.color.set(0x344c46);
  const roof=82, pitch=4;
  // Merge near-collinear segments into continuous elevations. The short
  // chamfer at Broadway is a solid pier.
  for(const [start,end,n] of [[11,2,13],[2,5,4],[5,6,0],[6,8,10],[8,11,3]]){
    const f=straight(outline[start],outline[end]),south=start===11;
    if(!n){
      wall(f,0,f.len,0,14,"base");
      wall(f,0,f.len,14,62,"shaft");
      wall(f,0,f.len,62,roof,"base");
      continue;
    }
    const w=f.len/n;
    for(let k=0;k<n;k++){
      const c=(k+.5)*w,u=k*w,b=u+w,door=start===8&&k===1;
      const pane=w*(south?.48:.72);
      if(south)wall(f,u,b,0,22,"shaft");
      else{
        opening(f,u,b,0,6,{c,w:w-.91,sill:door?.03:.31,head:5.34,deep:.62,mat:"base",row:3});
        for(const dx of [-1,1]){
          stamp("block",f,c+dx*(w-.95)/2,.07,3,.29,6,.42,"granite");
          stamp("block",f,c+dx*(w-.95)/2,.17,.45,.46,.9,.55,"granite");
        }
        if(door){
          stamp("block",f,c,.98,3.79,w-.3,.24,2.58,"metal");
          sign(kit,renderer,f,c,2.28,3.79,2.6,.34,"212 FIFTH",{ground:"#263934",ink:"#f2d595"});
          for(const dx of [-1,1]){
            stamp("shaft",f,c+dx*1.94,2.05,1.84,.11,3.68,.11,"metal");
            stamp("shaft",f,c+dx*.17,-.38,1.26,.048,1.4,.048,"plain");
          }
        }else{
          stamp("block",f,c,-.32,4.46,w-.98,.4,.32,"metal");
          stamp("block",f,c,-.29,2.84,w-.98,.095,.32,"metal");
        }
      }
      for(let j=south?4:0;j<19;j++){
        const y=6+pitch*j,high=j>=14,arch=!south&&(j===1||j===16||j===18);
        const mat=south?"shaft":high||j<2?"base":"shaft";
        opening(f,u,b,y,y+pitch,{c,w:pane,sill:y+.64,head:y+3.58,mat,
          deep:south?.2:.39,row:south?0:1,arch:arch?.78:false});
        if(south)continue;
        stamp("block",f,c,.1,y+.6,pane+.22,.15,.36,high?"plain":"granite");
        if(arch){
          for(let step=-4;step<=4;step++){
            const t=step/4;
            stamp("block",f,c+t*pane*.5,.13,y+3.75-.78*t*t,pane*.126,.25,.37);
          }
          stamp("ball",f,c,.27,y+3.88,.4,.54,.49);
        }
        if(j>1&&j<14)
          stamp("block",f,c,-.23,y+2.1,.092,3,.12,"metal");
      }
      if(!south){
        for(const dx of [-1,1]){
          const side=c+dx*(pane/2+.143);
          stamp("shaft",f,side,.08,71.8,.23,19.6,.24);
          for(const y of [14.5,61.4,73.6,81.1])
            stamp("block",f,side,.15,y,.4,.46,.48);
        }
        wall(f,c-.57,c+.57,80.98,81.84,"leaf",.41);
        stamp("block",f,c,.1,82.24,.58,.73,.59);
      }
    }
    for(const [y,h,d] of [[6,.24,.45],[14,.51,.85],[14.43,.14,.57],[61.9,.5,.76],[73.96,.25,.66],[81.47,.26,.86],[81.86,.28,1.18]]){
      if(!south||y>60)stamp("block",f,f.len/2,.04,y,f.len+.22,h,d);
    }
  }
  slab(outline,roof,"roof");
  // Two receding glazed volumes behind the terracotta coping.
  const across=straight(outline[6],outline[8]);
  for(const [from,to,front,back,y] of [[6,39,3,13,82],[13,36,5.1,12,86.5]]){
    const corners=[[from,front],[to,front],[to,back],[from,back]].map(([u,d])=>across.at(u,-d));
    corners.forEach((p,i)=>{
      const f=straight(p,corners[(i+1)%4]), count=Math.ceil(f.len/2.7),w=f.len/count;
      for(let j=0;j<count;j++)opening(f,w*j,w*(j+1),y,y+4.5,
        {c:w*(j+.5),w:w-.1,sill:y+.23,head:y+4.17,mat:"metal",row:1,deep:.14});
      stamp("block",f,f.len/2,.08,y+4.34,f.len+.56,.3,.64,"metal");
    });
    slab(corners,y+4.5,"roof");
  }
  const group=kit.finish();
  group.name="lot-748423";
  return group;
}
