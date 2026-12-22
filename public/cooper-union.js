import * as T from "./three.module.min.js";

// NYC footprint 34518. Straight stretches between survey corners are
// combined for continuous cornices. The north wall steps around Astor Pl.
// Elevations: NYC LPC, 7 East 7th Street, November 18 2025, sheet 10.
export const footprint = [
  [-44.17,1261.62],[-21.08,1267],[-21.84,1270.22],[-10.89,1272.77],
  [-39.45,1323.74],[-61.75,1311.75],[-53.01,1263.56],[-45.05,1265.41],
];
const stone=0x94604b, trim=0xb27d60, dark=0x643e32, cap=0x47332c,
  sash=0x302a29, iron=0x263636, copper=0x5e8075, gold=0xffdc96;

function arch(inner) {
  const shape=new T.Shape();
  shape.absarc(0,0,1,0,Math.PI,false);
  if(inner) shape.absarc(0,0,inner,Math.PI,0,true);
  shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth:1,curveSegments:8,bevelEnabled:false});
}
export function build(){
  const root=new T.Group();
  root.name="Cooper Union Foundation Building";
  const shell = new T.Shape(footprint.map(([x,z])=>new T.Vector2(x,-z)));
  const core = new T.Mesh(new T.ExtrudeGeometry(shell,{depth:32.3,bevelEnabled:false})
    .rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:stone,roughness:.89}));
  core.castShadow=core.receiveShadow=true;
  root.add(core);
  const box=new T.BoxGeometry(), ring=arch(.805), fan=arch(0),
    disc=new T.CylinderGeometry(1,1,1,48).rotateX(Math.PI/2),
    column=new T.CylinderGeometry(.46,.5,1,12);
  const batches=new Map(), obj=new T.Object3D();
  const matte=new T.MeshStandardMaterial({roughness:.82}),
    glass=new T.MeshStandardMaterial({roughness:.19,metalness:.32}),
    lit=new T.MeshBasicMaterial();
  function place(g,mat,color,x,y,z,w,h,d,yaw,angle) {
    if(!batches.has(mat)) batches.set(mat,new Map());
    const group=batches.get(mat);
    if(!group.has(g)) group.set(g,[]);
    obj.position.set(x,y,z);
    obj.rotation.set(0,yaw,angle,"YXZ");
    obj.scale.set(w,h,d);
    obj.updateMatrix();
    group.get(g).push([obj.matrix.clone(),new T.Color(color)]);
  }
  footprint.forEach(([ax,az],side)=>{
    const [bx,bz]=footprint[(side+1)%footprint.length],
      len=Math.hypot(bx-ax,bz-az), nx=(bz-az)/len,nz=(ax-bx)/len,
      yaw=Math.atan2(nx,nz), front=side===4;
    function part(color,x,y,z,w,h,d,g=box,mat=matte,angle=0){
      place(g,mat,color,(ax+bx)/2+nx*z+nz*x,y,(az+bz)/2+nz*z-nx*x,w,h,d,yaw,angle);
    }
    const band=(y,h,d,col)=>part(col,0,y,d*.36,len+.6*d,h,d);
    band(.44,.88,.3,dark);
    band(.91,.14,.43,trim);
    for(let j=1;j<65;j++) band(j*.49,.018,.023,0x734b3b);
    for(const y of [5.56,10.68,15.78,20.88,25.98,30.88]){
      band(y-.18,.18,.32,dark);
      band(y,.21,.45,trim);
      band(y+.16,.105,.31,stone);
    }
    band(31.35,.35,.65,cap);
    band(31.67,.25,.94,copper);
    band(32.08,.65,.4,dark);
    band(32.54,.24,.57,trim);
    band(32.86,.28,.71,cap);
    for(let x=-len/2+.31;x<len/2;x+=.61) part(trim,x,31.18,.32,.22,.31,.38);
    if(len<4) return;
    const count=front ? 7 : Math.round(len/3.48), pitch=(len-.8)/count;
    for(const sign of [-1,1]) part(trim,sign*(len/2-.24),16.3,.08,.43,30.6,.2);
    for(let bay=0;bay<count;bay++){
      const x=(bay-(count-1)/2)*pitch;
      for(let floor=0;floor<6;floor++){
        if(front && floor===5 && bay===3) continue;
        const entry=front && floor===0 && Math.abs(bay-3)<=1,
          bottom=entry ? .45 : 1.07+floor*5.1,
          spring=3.71+floor*5.1-(floor===5 ? .22 : 0),
          height=spring-bottom, r=Math.min(1.05,pitch*.32),
          light=!entry && (bay*13+floor*7+side*3)%11===1,
          pane=light?0xfac589:entry?0x30211c:[0x384347,0x25313a,0x44535b][(bay+floor+side)%3],
          mat=light?lit:glass;
        part(dark,x,bottom+height/2,.055,r*2.36,height,.1);
        part(pane,x,bottom+height/2,.12,r*2,height,.045,box,mat);
        part(pane,x,spring,.1,r,r,.05,fan,mat);
        part(trim,x,spring,.125,r*1.21,r*1.21,.215,ring);
        part(trim,x,spring+r*1.15,.27,.27,.36,.23);
        for(const s of [-1,1]){
          part(stone,x+s*r*1.09,bottom+height/2,.19,r*.18,height,.26);
          part(trim,x+s*r*1.09,spring,.23,.36,.15,.34);
        }
        part(sash,x,spring,.17,2*r,.096,.09);
        part(sash,x,bottom+height/2,.17,.085,height,.1);
        part(sash,x,spring-height*.38,.17,2*r,.067,.1);
        part(trim,x,bottom-.075,.22,r*2.5,.15,.39);
        if(!entry) part(cap,x,bottom-.19,.15,r*2.39,.08,.22);
      }
    }
    if(!front) return;
    // Deep, three-bay south loggia. Lamp globes under the canopy.
    for(let i=0;i<3;i++) part(dark,0,.08+i*.14,1.59,11.9,.16,3.78-i*.37);
    part(cap,0,5.16,1.43,12,.42,3.12);
    part(trim,0,5.49,1.43,12.4,.26,3.42);
    for(let i=-1.5;i<=1.5;i++){
      const x=pitch*i;
      part(trim,x,2.7,2.56,.66,4.55,.66,column);
      for(const y of [.68,4.74]) part(stone,x,y,2.56,.94,.44,.94);
      if(i<1.5) part(gold,x+pitch/2,4.78,1.68,.43,.29,.43,column,lit);
    }
    // Circular clock with cast surround, twelve hour indices and two hands.
    const cy=28.36;
    part(dark,0,cy,.22,1.85,1.85,.45,disc);
    part(copper,0,cy,.46,1.6,1.6,.16,disc);
    part(0xffedcb,0,cy,.56,1.39,1.39,.085,disc,lit);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      part(iron,1.16*Math.sin(a),cy+1.16*Math.cos(a),.63,.09,.27,.05,box,matte,-a);
    }
    for(const [a,length] of [[-1.04,.79],[1.05,1.14]])
      part(iron,Math.sin(a)*length/2,cy+Math.cos(a)*length/2,.68,.115,length,.08,box,matte,-a);
    part(iron,0,cy,.73,.14,.14,.06,disc);
  });
  for(const [mat,shapes] of batches) for(const [geometry,list] of shapes){
    const mesh=new T.InstancedMesh(geometry,mat,list.length);
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.receiveShadow=true;
    mesh.castShadow=mat===matte;
    root.add(mesh);
  }
  return root;
}
