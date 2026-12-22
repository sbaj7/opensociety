import * as T from "./three.module.min.js";

// Storefront lettering from the 2021 NYC LPC 935 Broadway context sheet.
// One atlas for the entire corner, including the perpendicular banners.
const names=["EATALY","CAFFÈ","FINE ITALIAN FOOD","GELATO","CUCINA & MERCATO","PIZZA ALLA PALA","SCUOLA","FINE ITALIAN SWEETS"];
export function market({mats,put,P,stamp},renderer){
  const canvas=document.createElement("canvas");
  canvas.width=1024; canvas.height=1024;
  const g=canvas.getContext("2d");
  names.forEach((name,i)=>{
    const y=i*128;
    g.fillStyle=i===0?"#f8edce":"#19251f";
    g.fillRect(0,y,1024,128);
    g.fillStyle=i===0?"#352923":"#fff2ce";
    g.font=i===0?"bold 105px Georgia":"600 76px Helvetica Neue, Arial";
    g.textAlign="center";g.textBaseline="middle";
    g.fillText(name,512,y+67,960);
    g.fillStyle="#b39459";
    for(const dy of [4,120])g.fillRect(0,y+dy,1024,3);
  });
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  mats.market=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.65,side:T.DoubleSide});
  mats.canvas=new T.MeshStandardMaterial({color:0xe8d3a9,side:T.DoubleSide,roughness:.92});
  mats.bulb=new T.MeshBasicMaterial({color:new T.Color(3,1.65,.6)});
  const compile=mats.shop.onBeforeCompile;
  mats.shop.onBeforeCompile=s=>{
    compile(s);
    s.fragmentShader=s.fragmentShader.replace("float shopKind = -1.0;","float shopKind = .85;")
      .replace("0.72 : 0.06","1.08 : .56");
  };
  mats.shop.customProgramCacheKey=()=>"fifth-market-1";
  return (f,e,i,c,clear)=>{
    const label=e===4?[1,0,2][i]:e===5?[3,4,0,0,6,5,7][i]:[0,4,2,1,6,7,5,3][i%8];
    const uv=k=>[[.998,1-(k+.98)/8],[.998,1-(k+.02)/8],[.002,1-(k+.02)/8],[.002,1-(k+.98)/8]];
    const a=c-clear/2+.08,b=c+clear/2-.08;
    const face=(off,y,h,k)=>put("market",[P(f,a,off,y),P(f,a,off,y+h),P(f,b,off,y+h),P(f,b,off,y)],uv(k));
    const out=label===0?1.92:label===1||label===3?1.35:.26;
    const y=out<1?4.1:3.44;
    const fabric=label===1||label===3?"canvas":"metal";
    put(fabric,[P(f,a,out,y),P(f,a,-.1,4.52),P(f,b,-.1,4.52),P(f,b,out,y)],[[0,0],[0,1],[1,1],[1,0]]);
    face(out,y-.47,.47,label);
    for(const u of [a,b]){
      stamp("block",f,u,(out-.1)/2,y-.44,.055,.055,out+.1,"metal");
      stamp("block",f,u,-.14,2.1,.07,3.75,.08,"metal");
    }
    for(let n=0;n<5;n++){
      const u=a+(b-a)*(n+.5)/5;
      stamp("ball",f,u,out-.13,y-.5,.085,.095,.085,"bulb");
    }
    if(label===0){
      for(const u of [c-.89,c,c+.89])stamp("block",f,u,-.54,1.54,.07,2.48,.12,"metal");
      stamp("block",f,c,-.54,2.76,1.88,.1,.12,"metal");
      for(const u of [c-.11,c+.11])stamp("shaft",f,u,-.43,1.31,.045,.79,.045,"plain");
    }
    if((e===4&&i===1)||(e===5&&(i===0||i===6))){
      const u=a-.42;
      for(const h of [5.32,9.97])stamp("block",f,u,.99,h,.075,.08,2.04,"metal");
      put("market",[P(f,u,.36,5.37),P(f,u,.36,9.92),P(f,u,1.87,9.92),P(f,u,1.87,5.37)],
        [[.01,.879],[.99,.879],[.99,.996],[.01,.996]]);
    }
  };
}
