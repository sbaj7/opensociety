import * as T from "./three.module.min.js";
import { masonry, straight } from "./masonry.js?v=town1";
import { sign } from "./facade-parts.js?v=row1";

// Lot 367681, city.json, without the duplicated closing point. The façade
// rhythm follows the park-facing panorama. Setbacks and finishes are estimates.
// https://hillwest.com/project/10-madison-square-west/
export const outline = [
  [58.81,-206.12],[54.44,-165.35],[49.27,-162.57],[45.32,-164.76],
  [31.51,-172.42],[19.05,-179.32],[3.62,-187.87],[11.43,-201.96],
  [27.32,-193.16],[30.79,-191.24],[31.81,-193.09],[36.78,-202.07],
  [27.22,-207.36],[23.39,-209.49],[30.28,-221.93]
];
export function build(renderer) {
  const kit = masonry(renderer, {brick:true, shaft:0xe4d4b8, base:0xe4dacc,
    plain:0xe8e0d1, leaf:0xc7b59a, glass:0xb6c5d0});
  const {mats, stamp, opening, slab, wall} = kit;
  mats.metal.color.set(0x19202a);
  mats.granite.color.set(0x413e3c);
  mats.bronze = new T.MeshStandardMaterial({color:0x917454,metalness:.65,roughness:.33});
  mats.opal = new T.MeshStandardMaterial({color:0xfff1cf,emissive:0xffcd82,emissiveIntensity:1.8});
  mats.branches = new T.MeshStandardMaterial({color:0x335032,roughness:.9});
  const shopHeight=5.45, baseTop=13.65, shoulder=66.15;
  function facade(f,front,street,addition=false) {
    const l=f.len;
    const bar=(u,o,y,w,h,d,mat="plain")=>stamp("block",f,u,o,y,w,h,d,mat);
    const course=(y,h,d,mat)=>bar(l/2,d*.36,y,l+.02,h,d,mat);
    function bay(a,b,y,top,width,mat,row,deep=.24) {
      const c=(a+b)/2, shop=row===3;
      const sill=y+(shop?.19:.56), head=top-(shop?.55:.39);
      opening(f,a,b,y,top,{c,w:width,sill,head,mat,deep,row});
      if (shop || width>3) {
        const n=Math.max(2,Math.round(width/1.35));
        for(let i=1;i<n;i++)bar(c-width/2+i*width/n,.035-deep,(head+sill)/2,.064,head-sill,.086,"metal");
      }
      bar(c,.05-deep,head-(shop?1.05:.53),width,.066,.08,"metal");
      bar(c,.018,sill-.044,width+.16,.095,.19,shop?"granite":"plain");
    }
    if (!addition) {
      const count=front?7:Math.max(1,Math.round(l/5.3)), step=l/count;
      for(let i=0;i<count;i++){
        const a=i*step,b=a+step,u=a+step/2, lobby=front&&i===3;
        bay(a,b,0,shopHeight,step-.83,"base",3,lobby?1.6:.32);
        if(!lobby) {
          bar(u,-.21,3.76,step-.84,.105,.15,"metal");
          bar(u,-.23,.36,step-.84,.39,.15,"granite");
          if(front) {
            const title=["CITIBANK","CITIBANK",null,null,null,"PETSMART","GROOMING"][i];
            if(title) sign(kit,renderer,f,u,-.125,4.26,step-1,.76,title,
              {ground:i<2?"#132d50":"#342e2c",ink:i<2?"#92d7ff":"#fff7e8"});
          }
        }
      }
      course(.12,.24,.13,"granite");
      course(5.34,.18,.2);
      if(front){
        const c=l/2;
        // Cantilevered dark entrance marquee, ribs, brass trim and downlights.
        bar(c,1.68,5.04,14.45,.34,3.48,"metal");
        bar(c,3.39,5.06,14.5,.72,.16,"metal");
        bar(c,3.48,4.72,14.5,.035,.04,"bronze");
        sign(kit,renderer,f,c,3.48,5.07,11.2,.63,"10 MADISON SQUARE WEST",
          {ground:"#171b22",ink:"#fff1d7"});
        for(let i=-6;i<=6;i++){
          bar(c+i*1.08,1.68,4.83,.062,.11,3.36,"granite");
          for(const v of [.68,2.72]) stamp("shaft",f,c+i*1.08,v,4.767,.115,.022,.115,"opal");
        }
        for(const side of [-1,1]){
          // Leave the recessed glazing visible through the bronze door frames.
          for(const end of [0,1]) bar(c+side*(.035+end*1.54),-1.49,1.64,.07,2.98,.09,"metal");
          for(const h of [.32,3.12]) bar(c+side*.79,-1.49,h,1.55,.16,.09,"metal");
          bar(c+side*.79,-1.45,.48,1.49,.16,.03,"bronze");
          bar(c+side*.79,-1.42,3.91,.023,1.15,.023,"bronze");
          stamp("ball",f,c+side*.79,-1.42,3.36,.28,.28,.28,"opal");
          bar(c+side*.16,-1.37,1.55,.04,1.2,.08,"bronze");
          for(const offset of [2.94,8.83,14.65]){
            const u=c+offset*side;
            bar(u,.14,3.08,.14,.63,.25,"metal");
            stamp("ball",f,u,.33,2.83,.38,.43,.38,"opal");
          }
          for(const offset of [3.45,5.05]){
            const u=c+offset*side;
            bar(u,.73,.57,.82,.88,.82,"granite");
            for(let k=0;k<4;k++)
              stamp("ball",f,u,.73,1.1+.28*k,.86-.17*k,.61,.86-.17*k,"branches");
          }
        }
      }
      for(let j=0;j<2;j++){
        const y=shopHeight+j*4.1;
        for(let i=0;i<count;i++)
          bay(i*step,(i+1)*step,y,y+4.1,step-.88,"base",1);
        course(y+4.02,.21,.31);
      }
      course(baseTop+.14,.24,.5);
      course(baseTop+.36,.17,.36,"leaf");
    }
    const rows=addition?6:14, start=addition?shoulder:baseTop;
    const rise=((addition?90.6:shoulder)-start)/rows;
    const wing=front&&!addition?5.82:0;
    const n=wing?10:Math.max(1,Math.round(l/(addition?4:2.85)));
    const pitch=(l-2*wing)/n;
    for(let j=0;j<rows;j++){
      const y=start+j*rise;
      for(let i=0;i<n;i++){
        const a=wing+pitch*i;
        bay(a,a+pitch,y,y+rise,pitch*(addition?.83:.68),addition?"base":"shaft",j%3);
        if(wing&&i>0){
          bar(a,.02,y,.43,.44,.09,"plain");
          bar(a,.082,y,.29,.3,.06,"leaf");
          stamp("ball",f,a,.12,y,.12,.12,.06,"granite");
        }
      }
      if(wing)for(const a of [0,l-wing]){
        bay(a,a+wing,y,y+rise,wing-1.15,"shaft",1);
        bar(a+wing/2,.009,y+.055,wing-1.15,.98,.06,"metal");
      }
    }
    if(street){
      const top=addition?90.6:shoulder;
      course(top-.37,.27,.42,"leaf");
      course(top-.12,.18,.62);
      if(addition) course(90.8,.4,.34);
    }
  }
  // Preserve the light court and returns on the west side. Combine nearly
  // collinear survey segments only along the two street elevations.
  const ordered=[0,1,2,6,7,8,9,10,11,12,13,14,0];
  for(let i=1;i<ordered.length;i++){
    const face=straight(outline[ordered[i-1]],outline[ordered[i]]);
    if(i<=3||i===ordered.length-1) facade(face,i===1,true);
    else wall(face,0,face.len,0,shoulder,"shaft");
  }
  slab(outline,shoulder,"roof");
  const crown=[[54.7,-204.2],[51.04,-170.4],[33,-180.36],[39.3,-191.9],[41.5,-211.4]];
  crown.forEach((p,i)=>facade(straight(p,crown[(i+1)%crown.length]),false,true,true));
  slab(crown,90.65,"roof");
  return kit.finish();
}
