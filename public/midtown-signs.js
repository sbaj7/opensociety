import * as T from "./three.module.min.js";

// 214 W 42nd Street, NYC footprint 12945. The entrance tower is only
// one narrow bay wide. Its blade projects perpendicular to the facade.
// Reference: https://s-media.nyc.gov/agencies/lpc/lp/1026.pdf
const theatre = 12945;
const attached = new WeakMap();
const frame = new T.BoxGeometry(), face = new T.PlaneGeometry();
const bronze = new T.MeshStandardMaterial({color:0x573b27,roughness:.42,metalness:.53});
const panels = new Map();
function artwork(name) {
  if (panels.has(name)) return panels.get(name);
  const canvas = document.createElement("canvas");
  const [w,h] = {blade:[192,2048],canopy:[1024,256],side:[512,256],doors:[1024,640],lights:[512,256]}[name];
  canvas.width=w;
  canvas.height=h;
  const c = canvas.getContext("2d");
  function rect(x,y,width,height,color) {
    c.fillStyle = color;
    c.fillRect(x,y,width,height);
  }
  function lamp(x,y,r) {
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fillStyle = "#fff6c2";
    c.fill();
  }
  function label(text,y,size,width,color,font="Arial") {
    c.font = "bold " + size + "px " + font;
    c.textAlign = "center";
    c.fillStyle = color;
    c.fillText(text,w/2,y,width);
  }
  const gold="#fac16b", ivory="#fff4c9", red="#9c1121";
  rect(0,0,w,h,"#260f16");
  if (name==="blade") {
    for(const x of [6,19,167,180]) rect(x,0,5,h,gold);
    rect(30,0,132,h,red);
    c.shadowColor="#ff872e";
    c.shadowBlur=13;
    for(const x of [12,179]) for(let y=15;y<h;y+=23) lamp(x,y,5);
    for(const [i,letter] of [..."NEWAMSTERDAM"].entries())
      label(letter,165+i*161+(i>=3?60:0),151,123,ivory);
    rect(49,537,94,4,gold);
  } else if(name==="doors") {
    rect(0,0,w,h,"#17151a");
    rect(20,12,w-40,88,"#693a22");
    label("N E W   A M S T E R D A M    •    2 1 4",73,49,945,ivory,"Georgia");
    for(let i=0;i<6;i++) {
      const x=26+162*i;
      rect(x,115,158,525,"#6e4b2c");
      rect(x+7,123,144,504,"#26212a");
      const glass=c.createLinearGradient(0,141,0,536);
      glass.addColorStop(0,"#ac7142");
      glass.addColorStop(.45,"#563126");
      glass.addColorStop(1,"#26151f");
      rect(x+15,139,128,390,glass);
      rect(x+15,197,128,7,"#c79657");
      rect(x+15,413,128,11,gold);
      rect(x+(i%2?26:124),372,7,97,gold);
      for(let k=0;k<3;k++) lamp(x+37+k*41,161,7);
    }
  } else if(name==="lights") {
    rect(0,0,w,h,"#7e4520");
    c.shadowColor="#ffbe6c";
    c.shadowBlur=18;
    for(let x=16;x<w;x+=32) for(let y=16;y<h;y+=32) lamp(x,y,6);
  } else {
    rect(8,30,w-16,h-60,red);
    rect(8,35,w-16,5,gold);
    rect(8,h-40,w-16,5,gold);
    c.shadowBlur=11;
    c.shadowColor="#ffc060";
    for(let x=14;x<w;x+=22) for(const y of [15,h-15]) lamp(x,y,6);
    if(name==="canopy") {
      label("NEW AMSTERDAM",147,111,942,ivory,"Georgia");
      label("T H E A T R E",204,45,820,gold);
    } else {
      label("BROADWAY",123,82,465,ivory,"Georgia");
      label("T O N I G H T   •   8 P M",193,37,456,gold);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const light = name==="doors"?1:1.9;
  const mat = new T.MeshBasicMaterial({map,color:new T.Color(light,light,light)});
  panels.set(name,mat);
  return mat;
}

// Call from landmark(lot) before its early return, including on live edits.
// Call removeMidtown(lot) on tile eviction. Five textures, one plane and
// one box are shared across all visits and should not be disposed per lot.
export function removeMidtown(lot) {
  attached.get(lot)?.removeFromParent();
  attached.delete(lot);
}

export function decorateMidtown(lot) {
  if (lot.id!==theatre) return;
  if (lot.rev || lot.tiers?.length || lot.height != null || lot.color != null) {
    removeMidtown(lot);
    return;
  }
  if (attached.has(lot)) return;
  const [x,z]=lot.p[16], [u,v]=lot.p[17];
  const width=Math.hypot(u-x,v-z)-.12;
  const group = new T.Group();
  group.name="New Amsterdam Theatre";
  group.rotation.y=Math.atan2(v-z,x-u);
  group.position.set((x+u)/2,0,(z+v)/2);
  function box(w,h,d,y,offset) {
    const m=new T.Mesh(frame,bronze);
    m.position.set(0,y,offset);
    m.scale.set(w,h,d);
    m.castShadow=true;
    group.add(m);
  }
  function panel(name,w,h,y,offset,lateral=0,yaw=0) {
    const m=new T.Mesh(face,artwork(name));
    m.position.set(lateral,y,offset);
    m.scale.set(w,h,1);
    m.rotation.y=yaw;
    group.add(m);
    return m;
  }
  box(width,3.85,.27,1.925,.135);
  panel("doors",width-.08,3.82,1.93,.29);
  box(width,1.56,3.15,4.63,1.575);
  panel("canopy",width-.04,1.51,4.63,3.17);
  panel("lights",width-.04,3.08,3.83,1.575).rotation.x=Math.PI/2;
  box(.41,18,1.76,14.46,1.56);
  for(const y of [6.1,13.8,22.4]) box(.24,.28,.75,y,.375);
  for(const sign of [-1,1]) {
    panel("side",3.08,1.5,4.63,1.58,sign*(width/2+.02),sign*Math.PI/2);
    panel("blade",1.72,17.88,14.46,1.56,sign*.227,sign*Math.PI/2);
  }
  lot.m.add(group);
  attached.set(lot,group);
}
