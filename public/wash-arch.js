import * as T from "./three.module.min.js";

// NYC Parks monument 1657: 73'6" high, 56'10" wide and 30' clear.
// https://nycgovparks.org/parks/washington-square-park/monuments/1657
// Centre and bearing from opposite corners of NYC building 442932,
// already projected into metres relative to world.json [40.741,-73.99].
const ft = .3048, H = 73.5*ft, W = (56+10/12)*ft, R = 15*ft;
const rise = 32*ft, depth = 6.32;
export const archLot = 442932;
export function buildArch() {
  const root = new T.Group();
  root.name = "Washington Square Arch";
  root.position.set(-599.53,0,1084.055);
  root.rotation.y = -Math.atan2(10.49,16.3);
  const stone = new T.MeshStandardMaterial({roughness:.83});
  const marble=0xe5dccc, white=0xf4eddf, shadow=0xb6aa99, grey=0xcac1b3;
  const batches = new Map(), matrix = new T.Object3D();
  const cube=new T.BoxGeometry(), bead=new T.SphereGeometry(1,8,6);
  const wreath=new T.TorusGeometry(.39,.094,5,24);
  function add(geometry,color,x,y,z,w=1,h=1,d=1,angle=0) {
    matrix.position.set(x,y,z);
    matrix.scale.set(w,h,d);
    matrix.rotation.z=angle;
    matrix.updateMatrix();
    if(!batches.has(geometry)) batches.set(geometry,[]);
    batches.get(geometry).push([matrix.matrix.clone(),new T.Color(color)]);
  }
  function box(...args) { add(cube,...args); }
  function slab(y,h,w,d,c) { box(c,0,y+h/2,0,w,h,d); }
  function relief(outline,thickness) {
    const profile = new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
    return new T.ExtrudeGeometry(profile,{depth:thickness,bevelEnabled:false})
      .translate(0,0,-thickness/2);
  }
  const half = W/2, pier = half-R, axis = R+pier/2;
  const vault = [[-half,rise],[-half,15.62],[half,15.62],[half,rise]];
  for(let i=0;i<=56;i++){
    const a=i*Math.PI/56;
    vault.push([(R+.16)*Math.cos(a),rise+(R+.16)*Math.sin(a)]);
  }
  add(relief(vault,depth),marble,0,0,0);

  for(const s of [-1,1]) {
    // Horizontal marble beds on the piers, then the springing course.
    const ledge=(bottom,h,w,d,c)=>box(c,s*(R+w/2),bottom+h/2,0,w,h,d);
    ledge(0,.29,pier,7.10,grey);
    ledge(.29,.23,pier-.08,6.97,white);
    ledge(.52,.95,pier-.2,6.79,marble);
    ledge(1.47,.17,pier-.05,6.98,white);
    ledge(1.64,7.68,pier-.09,depth-.035,shadow);
    for(let i=0;i<12;i++) ledge(1.64+i*.64,.627,pier-.05,depth,i%3 ? marble:0xe0d7c8);
    ledge(9.32,.13,pier,6.54,grey);
    ledge(9.45,.13,pier,6.7,white);
    ledge(9.58,rise-9.58,pier,6.87,marble);
    // Recessed panels and raised mouldings facing the park.
    box(grey,s*axis,5.48,3.18,2.95,6.45,.08);
    box(marble,s*axis,5.48,3.23,2.7,6.2,.08);
    for(const k of [-1,1]){
      box(white,s*axis+k*1.47,5.48,3.25,.11,6.58,.17);
      box(white,s*axis,5.48+3.23*k,3.25,3.05,.12,.17);
    }
    // Projecting Fifth Avenue pedestals, recessed niches and draped relief.
    box(grey,s*axis,3.67,-3.37,2.91,4.1,.53);
    box(white,s*axis,5.75,-3.38,3.16,.24,.68);
    box(shadow,s*axis,8.3,-3.19,2.83,4.87,.12);
    for(let k=-3;k<=3;k++)
      add(bead,k%2?grey:marble,s*axis+k*.31,7.74,-3.31,.36,1.97-.09*Math.abs(k),.24,k*.08);
    add(bead,white,s*axis,8.76,-3.5,.59,.95,.32);
    add(bead,white,s*axis,9.81,-3.48,.33,.44,.3);
  }
  // Three bands of individual stone voussoirs. Recessed coffers run
  // around the underside, with the innermost lip at the clear radius.
  function band(radius,height,count,z,thickness,color,gap) {
    const step=Math.PI/count, a=step/2-gap;
    const segment=relief([[radius*Math.sin(a),radius*Math.cos(a)],
      [(radius+height)*Math.sin(a),(radius+height)*Math.cos(a)],
      [-(radius+height)*Math.sin(a),(radius+height)*Math.cos(a)],
      [-radius*Math.sin(a),radius*Math.cos(a)]],thickness);
    for(let i=0;i<count;i++) add(segment,color,0,rise,z,1,1,1,(i+.5)*step-Math.PI/2);
  }
  band(R,.24,56,0,depth,grey,0);
  for(const side of [-1,1]){
    band(R,.21,56,side*3.24,.2,white,0);
    band(R+.21,.48,29,side*3.21,.14,marble,.002);
    band(R+.69,.12,56,side*3.28,.27,white,0);
    // Winged centre keystone.
    box(grey,0,14.9,side*3.38,.85,1.36,.43);
    for(const k of [-1,1]) for(let j=0;j<6;j++)
      add(bead,white,k*(.32+j*.18),14.94+.065*j,side*3.54,.19,.49-j*.041,.13,-k*.68);
    add(bead,white,0,14.92,side*3.62,.24,.47,.17);
  }
  for(let i=0;i<17;i++) {
    const a=(i+.5)*Math.PI/17, dx=Math.cos(a),dy=Math.sin(a);
    for(let j=-3;j<=3;j++){
      const panel=(r,w,d,c)=>box(c,r*dx,rise+r*dy,j*.87,w,.045,d,a-Math.PI/2);
      panel(R-.012,.81,.83,white);
      panel(R-.035,.68,.70,shadow);
      panel(R-.047,.54,.56,grey);
      add(bead,marble,(R-.07)*dx,rise+(R-.07)*dy,j*.87,.106,.106,.106);
    }
  }
  slab(15.62,.14,W,6.8,grey);
  slab(15.76,.22,W,7,white);
  slab(15.98,1.42,W-.23,6.54,grey);
  slab(17.4,.22,W-.15,6.84,marble);
  slab(17.62,.34,W-.34,6.6,shadow);
  slab(17.96,.23,W,7.06,white);
  slab(18.19,.22,W-.08,6.88,grey);
  slab(18.41,H-18.76,W-.47,6.41,marble);
  slab(H-.35,.13,W-.25,6.64,grey);
  slab(H-.22,.22,W,6.89,white);
  const star=relief(Array.from({length:10},(_,i)=>{
    const angle=i*Math.PI/5,r=i%2?.117:.263;
    return [Math.sin(angle)*r,Math.cos(angle)*r];
  }),.11);
  for(const side of [-1,1]){
    for(let i=-23;i<=23;i++) box(white,i*.36,17.8,side*3.34,.21,.28,.28);
    for(let i=-5;i<=5;i++){
      add(wreath,marble,i*1.54,16.69,side*3.34);
      add(star,white,i*1.54,16.69,side*3.39);
    }
    box(grey,0,20.28,side*3.23,15.42,2.78,.09);
    box(marble,0,20.28,side*3.29,15.15,2.51,.08);
    for(const x of [-7.97,7.97]) box(white,x,20.28,side*3.27,.38,3.52,.22);
  }
  for(const [geometry,items] of batches){
    const mesh = new T.InstancedMesh(geometry,stone,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  }
  return root;
}
export { buildArch as build };
