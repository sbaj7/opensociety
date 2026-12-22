import * as T from "./three.module.min.js";

// Lot 1114315. City footprint preserves the notch occupied by the clock
// tower. Approximate upper massing after the KPF redevelopment:
// https://www.kpf.com/project/one-madison-avenue
export const outline = [
  [281.82,-10.76],[284.9,-9.06],[327.87,14.74],[330.03,15.94],[330.01,15.97],
  [301.06,68.27],[275.43,54.08],[277.78,49.83],[250.28,34.6],[216.19,15.72],
  [213.83,19.97],[188.97,6.2],[188.12,5.73],[189.94,2.44],[206.5,-27.46],
  [229.51,-14.71],[239.44,-34.23],[270.35,-17.11]
];
const along = (u,v) => [188.12+.875*u+.484*v,5.73+.484*u-.875*v];
const terrace = (west,east,north,south) =>
  [along(west,north),along(east,north),along(east,south),along(west,south)];
export function build() {
  const root = new T.Group();
  root.name = "lot-1114315";
  const stone = new T.MeshStandardMaterial({color:0xded4c1,roughness:.86});
  const shell = new T.ExtrudeGeometry(new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z))),
    {depth:39,bevelEnabled:false});
  shell.rotateX(-Math.PI/2);
  const base = new T.Mesh(shell,stone);
  base.castShadow=base.receiveShadow=true;
  root.add(base);
  const batches = {
    matte: [new T.MeshStandardMaterial({roughness:.77}),[]],
    metal: [new T.MeshStandardMaterial({roughness:.33,metalness:.49}),[]],
    glass: [new T.MeshStandardMaterial({roughness:.135,metalness:.73,envMapIntensity:1.24}),[]],
    lit: [new T.MeshBasicMaterial(),[]]
  };
  let seed=94;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const obj=new T.Object3D();
  function box(material,tint,x,y,z,w,h,d,angle){
    obj.position.set(x,y,z);
    obj.rotation.y=angle;
    obj.scale.set(w,h,d);
    obj.updateMatrix();
    batches[material][1].push([obj.matrix.clone(),tint]);
  }
  // An edge follows the clockwise world outline. Its normal points outward.
  function face([x,z],[X,Z]){
    const length=Math.hypot(X-x,Z-z),c=(X-x)/length,s=(Z-z)/length;
    function panel(m,t,u,y,out,w,h,d){
      box(m,t,x+c*u+s*out,y,z+s*u-c*out,w,h,d,Math.atan2(-s,c));
    }
    return {length,panel};
  }
  const bronze=0x373f41, trim=0xbab3a5;
  for(const [i,p] of outline.entries()){
    if(i===14||i===15)continue;
    const {length:L,panel}=face(p,outline[(i+1)%outline.length]);
    if(L<2)continue;
    const count=Math.max(1,Math.round(L/3.22)),pitch=L/count;
    for(let j=0;j<count;j++){
      const u=(j+.5)*pitch, entrance=i===13&&j>=count-4;
      const w=entrance?pitch:1.95;
      panel("glass",0x415663,u,3.1,.07,pitch-.35,5.9,.13);
      panel("metal",bronze,u,4.35,.17,pitch-.3,.16,.15);
      panel("metal",bronze,u,3,.17,.1,5.85,.13);
      if(entrance)panel("metal",0x76674e,u,5,1.5,pitch,.28,3);
      for(let k=0;k<8;k++){
        const y=8.3+3.82*k, on=random()<.075;
        panel(on?"lit":"glass",on?0xd7bc89:random()<.45?0x344652:0x526068,u,y,.07,w,entrance?3.82:2.57,.12);
        panel("metal",bronze,u,y,.16,.078,2.62,.105);
        panel("metal",bronze,u,y+.47,.16,w,.081,.1);
        panel("matte",entrance?bronze:trim,u,y-1.34,.18,w+.19,.17,.35);
      }
    }
    for(const y of [6.2,37.6,38.87])panel("matte",trim,L/2,y,.16,L,.32,.63);
  }
  function curtain(plan,bottom,step,floors,cap){
    for(const [i,p] of plan.entries()){
      const {length:L,panel}=face(p,plan[(i+1)%4]);
      const n=Math.round(L/1.56),w=L/n;
      for(let j=0;j<n;j++){
        const u=w*(j+.5);
        panel("metal",0xa4b4b5,w*j,bottom+step*floors/2,.07,.084,step*floors,.22);
        let tone;
        for(let k=0;k<floors;k++){
          const y=bottom+k*step;
          if(!k||random()<.43)tone=[0x48687a,0x577482,0x789099,0x668089][Math.floor(random()*4)];
          const on=!cap&&random()<.045;
          panel(on?"lit":"glass",on?0xd9c6a6:tone,u,y+step/2,-.07,w+.004,step,.14);
          if(!cap&&random()<.19)panel("metal",0x9a9b90,u,y+step-.98,.024,w-.11,.49,.04);
        }
      }
      for(let k=0;k<floors;k++){
        const y=bottom+k*step;
        panel("metal",0x243e4a,L/2,y+step-.41,.015,L,.79,.06);
        panel("metal",0xafbbbc,L/2,y+step-.07,.06,L,.13,.13);
      }
      if(!cap)for(let j=0;j<Math.round(L/9);j++)
        panel("metal",0x8198a0,4+j*9,bottom+step*floors/2,.13,.24,step*floors,.45);
    }
    const [x,z]=plan[0],[X,Z]=plan[2];
    box("matte",0x60696a,(x+X)/2,bottom+step*floors-.09,(z+Z)/2,
      Math.hypot(plan[1][0]-x,plan[1][1]-z),.2,Math.hypot(plan[3][0]-x,plan[3][1]-z),-Math.atan2(.484,.875));
  }
  // Double height terrace lounges, transfer levels, offices, screened plant.
  curtain(terrace(12,126,37,6),39,5.6,2,false);
  curtain(terrace(42,126,56,37.02),39,5.6,2,false);
  curtain(terrace(42,125,56,8),50.2,4.6,2,true);
  curtain(terrace(39,127,58,6),59.4,4.52,14,false);
  curtain(terrace(44,123,54,10),122.68,3.3,3,true);
  const cube=new T.BoxGeometry(),color=new T.Color();
  for(const [mat,list] of Object.values(batches)){
    const mesh=new T.InstancedMesh(cube,mat,list.length);
    list.forEach(([matrix,tint],i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color.set(tint));
    });
    mesh.receiveShadow=mesh.castShadow=true;
    root.add(mesh);
  }
  return root;
}
