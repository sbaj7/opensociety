import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";
import { awning, fireEscape, sign } from "./facade-parts.js?v=row1";

// East 23rd facing the park. NYC lot outlines start at the west jamb.
// The shop names, finishes and ornament are original interpretations.
export const row = [
  {"id":702116,"h":22,"p":[[126.19,6.92],[139.38,14.21],[133.51,24.83],[127.88,35.01],[118.93,30.06],[115.52,28.17],[114.69,27.72],[115.75,25.81],[121.95,14.57],[124.76,9.49]],"front":1},
  {"id":289399,"h":16,"p":[[139.38,14.21],[146.3,18.03],[133.63,40.96],[132.52,42.96],[130.56,41.87],[125.6,39.13],[127.88,35.01],[133.51,24.83]],"front":1},
  {"id":332429,"h":29,"p":[[146.3,18.03],[147.98,18.96],[152.54,21.48],[145.66,33.93],[139.87,44.41],[133.63,40.96]],"front":2},
  {"id":756986,"h":20,"p":[[152.54,21.48],[159.28,25.21],[158.97,25.77],[149.5,42.89],[147.36,46.77],[146.71,47.95],[144.95,51.13],[143.85,53.12],[137.11,49.4],[139.87,44.41],[145.66,33.93]],"front":1},
];
const styles = [
  // upper storeys, bays, wall, trim, metal, fabric, fascia
  [4,6,0xd1b595,0xf4e1bc,0x26312c,0x295349,"MADISON BOOKS"],
  [3,3,0x9b4431,0xdcab83,0x252626,0x982820,"PIZZA  •  SLICES"],
  [6,3,0x93715b,0x9fb6ad,0x324040,0x384542,"STUDIO"],
  [4,3,0x704131,0xe9c6a2,0x29221c,0xf4cf8e,"PARK COFFEE"],
];

export function build(renderer){
  const group=new T.Group();
  row.forEach(({id,p,h,front},index)=>{
    const [floors,bays,shaft,plain,metal,cloth,label]=styles[index];
    const shop=[5.1,4,5.25,4.35][index], crown=h-[1.7,.95,1.45,1.1][index];
    const step=(crown-shop)/floors;
    const kit=masonry(renderer,{brick:index!==0,shaft,plain,base:plain,glass:index===2?0x94b7bf:0xd5d4c8});
    const {stamp,wall,opening,slab,mats}=kit;
    mats.metal.color.set(metal);
    mats.fabric=new T.MeshStandardMaterial({color:cloth,roughness:.91});
    const f=straight(p[0],p[front]), w=f.len;
    for(let j=front;j<p.length;j++){
      const side=straight(p[j],p[(j+1)%p.length]);
      wall(side,0,side.len,0,h,"shaft");
    }
    slab(p,h-.16,"roof");
    const block=(x,y,z,a,b,c,mat="plain")=>stamp("block",f,x,z,y,a,b,c,mat);
    const band=(y,d,b,mat)=>block(w/2,y,d*.5-.02,w,b,d+.04,mat);
    const left=index===1?1.36:0, right=index===1?w:w-1.5;
    // A narrow, recessed stair entrance beside each shop.
    const door=left?left/2:(w+right)/2;
    opening(f,left?0:right,left||w,0,shop,{c:door,w:1.12,sill:.025,head:3,mat:"metal",row:3,deep:.79});
    block(door+.38,1.12,-.63,.043,.72,.075);
    block(door,2.54,-.71,1.12,.08,.12,"metal");
    const panes=[3,2,1,2][index], pane=(right-left)/panes;
    for(let j=0;j<panes;j++){
      const a=left+j*pane;
      opening(f,a,a+pane,0,shop,{c:a+pane/2,w:pane-.23,sill:j===0?.04:.38,
        head:shop-.91,mat:"metal",row:3,deep:.53});
      if(index===0||index===3)
        awning(kit,f,a+.06,a+pane-.06,shop-1.01,{out:1.36,drop:.74,mat:"fabric"});
    }
    if(index===1)awning(kit,f,left,right,shop-.97,{out:1.68,drop:.52,mat:"fabric"});
    const mid=(left+right)/2;
    block(mid,shop-.55,.08,right-left,.84,.24,"metal");
    sign(kit,renderer,f,mid,.211,shop-.55,right-left-.12,.68,label,
      {ground:["#1c382c","#9e2c1f","#282e32","#3d2419"][index],ink:"#ffedc8"});
    band(shop,.31,.2);
    const pitch=w/bays;
    for(let j=0;j<floors;j++){
      const y=shop+j*step;
      const arch=(index===0&&j===floors-1)||(index===3&&j===0);
      for(let i=0;i<bays;i++){
        const c=(i+.5)*pitch, span=pitch*[.69,.54,.85,.62][index];
        const sill=y+(index===2?.62:.81),head=y+step-.39;
        opening(f,i*pitch,(i+1)*pitch,y,y+step,{c,w:span,sill,head,arch:arch?.59:0,
          mat:index===2?"plain":"shaft",deep:index===0?.49:.29});
        block(c,sill-.067,.075,span+.25,.145,.33);
        if(arch){
          for(let k=0;k<=10;k++){
            const t=k*Math.PI/10;
            block(c+Math.cos(t)*(span*.5+.085),head-.59+Math.sin(t)*.68,.07,.24,k===5?.4:.22,.2);
          }
        }else if(index===1||index===3){
          block(c,head+.085,.065,span+.29,.18,.2);
          if(index===3&&(i+j)%4===0){
            block(c,sill+.19,.08,.76,.39,.57,"granite");
            for(let l=0;l<6;l++)block(c,sill+.06+l*.047,.37,.66,.017,.03,"metal");
          }
        }
        if(index===2||index===0&&i%2===0){
          const u=i*pitch+.09;
          stamp("shaft",f,u,.105,y+step/2,.245,step,.245);
          for(const yy of [y+.22,y+step-.22])block(u,yy,.09,.37,.23,.36);
        }
      }
      if(index===2||index===0&&j===2)band(y+.22,.22,.18);
    }
    if(index===1||index===3)fireEscape(kit,f,{from:index===1?.61:2.21,to:w-.62,
      decks:Array.from({length:floors},(_,i)=>shop+i*step+.27)});
    wall(f,0,w,crown,h,"shaft");
    band(crown+.09,.27,.18);
    for(let x=.24;x<w;x+=index===0?.48:.67)
      block(x,h-.45,.225,.17,.45,.5,index===2?"metal":"plain");
    band(h-.17,index===0?.82:.58,.24);
    band(h-.03,.7,.06,"metal");
    if(index===0){
      for(const u of [1.1,w-1.1])block(u,h-.8,.11,1.4,1.12,.27);
      for(let i=0;i<5;i++)block(w/2,h-.45-i*.18,.17,2+i*.79,.21,.38);
    }
    const building=kit.finish();
    building.name="lot-"+id;
    group.add(building);
  });
  return group;
}
