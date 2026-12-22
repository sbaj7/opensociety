import * as T from "./three.module.min.js";

const tau = 2*Math.PI;
const polar = (a,r,y) => [Math.cos(a)*r,y,Math.sin(a)*r];
const offset = (p,q) => p.map((v,i)=>v+q[i]);

// Make one shared, vertex-tinted prototype per kind of furniture.
function shape(draw) {
  const xyz=[], rgb=[], tint=new T.Color();
  function tri(a,b,c,color) {
    xyz.push(...a,...b,...c);
    tint.set(color);
    for(let i=0;i<3;i++) rgb.push(tint.r,tint.g,tint.b);
  }
  function quad(a,b,c,d,color) {
    tri(a,b,c,color);
    tri(a,c,d,color);
  }
  function band(y,r,h,s,color,n=24) {
    for(let i=0;i<n;i++){
      const a=tau*i/n,b=tau*(i+1)/n;
      quad(polar(a,r,y),polar(a,s,h),polar(b,s,h),polar(b,r,y),color);
    }
  }
  draw({tri,quad,band});
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  return g;
}

function awning({quad,band}) {
  // Eight cut panels stretched over projecting ribs. Each scallop hangs
  // slightly lower at the middle, with a pale bound edge and a top vent.
  for(let i=0;i<8;i++) {
    const a=tau*i/8,b=a+tau/8;
    const point=(u,r,drop=0)=>{
      const sag=Math.sin(u*Math.PI);
      const radius=r*(1-.019*sag);
      return [(Math.cos(a)*(1-u)+Math.cos(b)*u)*radius,
        2.82-.40*r-.048*r*sag-drop,
        (Math.sin(a)*(1-u)+Math.sin(b)*u)*radius];
    };
    for(let j=0;j<5;j++){
      const u=j/5,v=(j+1)/5;
      const edge=(s,d)=>point(s,1.35,.10+.048*Math.sin(s*Math.PI)+d);
      quad(point(u,.13),point(v,.13),point(v,1.35),point(u,1.35),
        i%2?0xf8b538:0xffc54b);
      quad(point(u,1.35),point(v,1.35),edge(v,0),edge(u,0),0xd78620);
      quad(edge(u,0),edge(v,0),edge(v,.021),edge(u,.021),0xffe6a6);
    }
    const rib=(r,width,y)=>offset(point(0,r),[-Math.sin(a)*width,y,Math.cos(a)*width]);
    quad(rib(.14,-.011,.009),rib(.14,.011,.009),rib(1.36,.011,.009),rib(1.36,-.011,.009),0xffe190);
    for(const sign of [-1,1])
      quad(rib(.045,sign*.01,0),rib(1.35,sign*.01,0),rib(1.35,sign*.01,-.022),rib(.045,sign*.01,-.022),0x684e34);
    quad(rib(.025,0,-.78),rib(.025,0,-.745),rib(.85,0,0),rib(.85,0,-.035),0x947452);
  }
  band(2.72,.31,2.87,.04,0xffce68,8);
  band(2.86,.05,2.94,.025,0x564639,8);
  band(2.94,.025,2.95,0,0xa78356,8);
  band(1.96,.065,2.08,.065,0x584636,8);
}

function planter({band}) {
  // Tapered precast concrete shell, recessed foot, rolled lip and soil.
  const profile=[
    [0,.395],[.064,.395,0x736c5e],[.09,.426,0xbab3a5],
    ...Array.from({length:7}, (_,i)=>{
      const y=.114+i*.084, r=.425+(y-.09)*.23;
      return [[y,r,0xc9c8ba],[y+.009,r-.006,0x888779],[y+.021,r+.01,0xe4e2d3]];
    }).flat(),
    [.704,.567,0xd3cabb],[.73,.571,0x988f81],[.756,.595,0xb4aa98],
    [.79,.617,0xdbd4c5],[.846,.617,0xd3c9b6],[.878,.583,0xe5ddce],
    [.878,.523,0xe0d9c9],[.82,.506,0x958373],[.82,0,0x30251f],
  ];
  for(let i=1;i<profile.length;i++){
    const [h,r,color]=profile[i];
    band(...profile[i-1].slice(0,2),h,r,color);
  }
}

function planting(evergreen) {
  return ({tri,quad,band})=>{
    let seed=714;
    const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    // A creased blade, one side catching more light than its neighbour.
    function leaf(base,a,length,width,rise,droop,dark,light){
      const mid=offset(base,polar(a,length*.51,rise*.72));
      const tip=offset(base,polar(a,length,rise-droop));
      const ridge=offset(mid,[0,width*.52,0]);
      for(const k of [-1,1]){
        const side=offset(mid,polar(a+k*Math.PI/2,width,0));
        quad(base,side,tip,ridge,k<0?dark:light);
      }
    }
    for(let i=0;i<92;i++){
      const a=i*2.39996, r=.48*Math.sqrt(random());
      leaf(polar(a,r,.824),a+random()-.5,.12+random()*.21,.035+random()*.044,
        .16+random()*.32,r>.39 ? .26+random()*.24:random()*.16,
        i%2?0x305023:0x44642e,i%2?0x60823a:0x82a246);
    }
    if(evergreen){
      band(.83,.39,2.16,.025,0x264221,9);
      for(let i=0;i<155;i++){
        const a=i*2.39996,t=i/155;
        leaf(polar(a,.373*(1-t),.92+t*1.17),a,.042+random()*.11,.061,
          .095+random()*.11,.055,0x294926,i%3?0x436c37:0x608442);
      }
      return;
    }
    for(let i=0;i<23;i++){
      const a=i*2.39996,r=.43*Math.sqrt((i+.5)/23),height=1.2+.26*random()-.19*r;
      const p=polar(a,r,height),q=polar(a,r*.74,.83);
      quad(q,offset(q,[.012,0,.009]),offset(p,[.012,0,.009]),p,0x537335);
      const colors=[[0xec5642,0xaf2f24],[0xffd656,0xe08a22],[0xfff6d9,0xfabf9b],[0xcb72bd,0x943b77]][i%4];
      for(let k=0;k<5;k++){
        const dir=a+tau*k/5;
        const left=offset(p,polar(dir-.63,.064,.058));
        const right=offset(p,polar(dir+.63,.064,.058));
        const tip=offset(p,polar(dir,.062,.11));
        tri(p,left,right,colors[1]);
        tri(left,tip,right,colors[0]);
      }
    }
  };
}

// Retain the original planter random draws so nearby rocks and trees do not
// move. Tables, umbrella poles, chair transforms and occupants stay in plaza.js.
export function plazaGarden(group,umbrellas,tubs,floor,rand) {
  const fabric=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94});
  const patches=[[],[]];
  tubs.forEach((point,i)=>{
    const kind=i%4===1?1:0;
    patches[kind].push(point);
    for(let k=0;k<(kind?4:64);k++) rand();
  });
  function batch(name,points,draw){
    if(!points.length) return;
    const mesh=new T.InstancedMesh(shape(draw),fabric,points.length);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    const obj=new T.Object3D();
    points.forEach(([x,z],i)=>{
      obj.position.set(x,floor(x,z),z);
      obj.rotation.y=x*3+z*7;
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,new T.Color().setScalar(.87+.13*Math.abs(Math.sin(x+z))));
    });
    group.add(mesh);
  }
  batch("Market canvas",umbrellas,awning);
  batch("Concrete tubs",tubs,planter);
  batch("Tulips",patches[0],planting(false));
  batch("Evergreens",patches[1],planting(true));
}
