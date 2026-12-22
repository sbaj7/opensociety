import * as T from "./three.module.min.js";

// 23 E 22nd Street. Coordinates are relative to the north-west corner of
// 1107079. The rear entrance is much lower than the tower on 23rd Street.
// https://cetraruddy.com/project/one-madison
// Pod levels and offsets are estimates. Each steps north, east or both.
const pods = [
  [7, 4, 3.7, .9], [12, 5, 1.2, 3.6], [18, 4, 3.5, 1.9],
  [23, 6, .85, 3.9], [30, 4, 4, .9], [35, 5, 1, 3.85], [41, 6, 3.6, 2],
];

export function build() {
  const root = new T.Group();
  root.position.set(159.28,0,25.21);
  root.rotation.y = -Math.atan2(11.22,20.30);
  root.name = "lot-1107079";
  const batches = { glass: [], frame: [], light: [] };
  function box(kind,x,y,z,w,h,d,color) {
    batches[kind].push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z), color]);
  }
  const metal = 0x493932, trim = 0xd6dedb;
  // Continuous vertical fins with independent apartment blinds, shadow
  // boxes between floors and a few illuminated rooms at dusk.
  function curtain(x,z,w,d,y,height,n,pale=false) {
    const edge = pale ? trim : metal;
    const floor = height/n;
    box("frame",x+w/2,y+height/2,z+d/2,w-.16,height,d-.16,edge);
    for (let face=0;face<4;face++) {
      const side = face%2, sign = face===0 || face===3 ? -1 : 1;
      const length = side ? d : w, count=Math.round(length/1.68), pitch=length/count;
      const plane = side ? x+(sign>0?w:0) : z+(sign>0?d:0);
      function strip(kind,u,v,offset,width,h,depth,color) {
        const pos = plane+sign*offset;
        if(side) box(kind,pos,v,z+u,depth,h,width,color);
        else box(kind,x+u,v,pos,width,h,depth,color);
      }
      for(let j=0;j<=count;j++)
        strip("frame",j*pitch,y+height/2,.035,.054,height,.094,edge);
      for(let i=0;i<n;i++) {
        const base = y+i*floor;
        strip("frame",length/2,base+.19,.008,length,.38,.07,edge);
        strip("frame",length/2,base+.47,.027,length,.11,.064,pale?0x9ca7ac:0x291f22);
        for(let j=0;j<count;j++) {
          const seed = Math.floor(y*23)+face*97+i*541+Math.floor(j/3)*67;
          const k = Math.abs(Math.sin(seed*37.83));
          const pane = pale ? [0x566670,0x869b9d,0x91a8ad] : [0x46393b,0x675554,0x705b51];
          const warm = k<.095;
          strip(warm?"light":"glass",(j+.5)*pitch,base+floor/2+.18,-.027,pitch-.02,floor-.36,.064,
            warm ? 0xedbf87 : pane[Math.floor(k*2.999)]);
          if(k>.82) {
            const drop=(k-.8)*floor*3.5;
            strip("frame",(j+.5)*pitch,base+floor-drop/2,.01,pitch-.04,drop,.012,pale?0xacb6b6:0x86766d);
          }
        }
      }
    }
  }

  curtain(.13,.16,22.85,31.62,0,14.8,3);
  curtain(15.58,31.78,9.8,28.34,0,21.6,6,true);
  // Vertical limestone fins at the narrow residential entrance.
  for(let j=0;j<18;j++)
    box("frame",15.8+j*.55,12.9,60.2,.17,17.4,.15,0xe4ddcd);
  box("frame",20.47,4.1,60.85,9.76,.22,1.8,metal);
  const step=3.7;
  let level=4;
  for(const [start,n,north,east] of pods) {
    curtain(2,4.2,16.1,16.1,level*step,(start-level)*step,start-level);
    const w=16.1+east,d=16.1+north,z=4.2-north;
    curtain(2,z,w,d,start*step,n*step,true);
    level=start+n;
    for(const h of [start*step,level*step-.21])
      box("frame",2+w/2,h+.105,z+d/2,w+.16,.21,d+.16,trim);
    // Recessed terrace between adjacent glass volumes.
    for(const h of [.44,.94]){
      box("frame",2+w/2,level*step+h,z+.05,w,.043,.045,trim);
      box("frame",2+w-.05,level*step+h,z+d/2,.045,.043,d,trim);
    }
  }
  curtain(2,4.2,16.1,16.1,level*step,(50-level)*step,50-level);
  box("frame",10.05,187.5,12.25,14,5,14,0x574941);
  for(let i=0;i<10;i++)box("frame",10.05,185.2+i*.49,12.25,14.12,.1,14.12,metal);

  const geometry=new T.BoxGeometry();
  for(const [kind,items] of Object.entries(batches)) {
    const mat = kind==="light" ? new T.MeshBasicMaterial() :
      new T.MeshStandardMaterial(kind==="glass" ? {roughness:.19,metalness:.56} : {roughness:.59,metalness:.21});
    const mesh=new T.InstancedMesh(geometry,mat,items.length);
    const tint=new T.Color();
    items.forEach(([transform,color],i)=>{
      mesh.setMatrixAt(i,transform);
      mesh.setColorAt(i,tint.set(color));
    });
    mesh.name=kind;
    mesh.castShadow=kind==="frame";
    mesh.receiveShadow=true;
    root.add(mesh);
  }
  return root;
}
