import {footpaths} from "./frontier-paths.js";
import * as T from "./three.module.min.js";

// Build a set of safe footpaths when the village changes. A one metre
// lattice and diagonal corner checks keep both feet clear of new buildings.
function routes(projects) {
  const cells=new Map(), stops=[];
  const key=(x,z)=>x+64*z;
  for(let x=-14;x<=19;x++)for(let z=-17;z<=17;z++){
    let near=Infinity;
    for(const p of projects) near=Math.min(near,Math.max(Math.abs(x-p.x),Math.abs(z-p.z)));
    if(near<3.65)continue;
    const cell={x,z,next:[]};
    cells.set(key(x,z),cell);
    if(near<4.8||(!projects.length&&Math.abs(Math.hypot(x-2,z)-6)<.5))stops.push(cell);
  }
  for(const c of cells.values())for(const [dx,dz] of [[1,0],[0,1],[1,1],[1,-1]]){
    const b=cells.get(key(c.x+dx,c.z+dz));
    if(b&&cells.has(key(c.x+dx,c.z))&&cells.has(key(c.x,c.z+dz))){
      c.next.push(b);
      b.next.push(c);
    }
  }
  if(!stops.length) stops.push(...cells.values());
  return i=>{
    if(!stops.length)return;
    const start=stops[Math.floor(((i*.618034+.18)%1)*stops.length)];
    const queue=[start],parent=new Map([[start,null]]);
    for(const c of queue)for(const n of c.next)if(!parent.has(n)){
      queue.push(n);parent.set(n,c);
    }
    const candidates=stops.filter(c=>parent.has(c)&&Math.hypot(c.x-start.x,c.z-start.z)>6);
    const end=candidates.length?candidates[(17*i+Math.floor(candidates.length*.51))%candidates.length]:queue.at(-1);
    if(start===end)return;
    const path=[];
    for(let c=end;c;c=parent.get(c))path.push(c);
    const d=[0];
    for(let n=1;n<path.length;n++)d.push(d[n-1]+Math.hypot(path[n].x-path[n-1].x,path[n].z-path[n-1].z));
    const length=d.at(-1);
    function point(s){
      s=Math.min(length,Math.max(0,s));
      let j=1;
      while(d[j]<s)j++;
      const a=path[j-1],b=path[j],t=(s-d[j-1])/(d[j]-d[j-1]);
      return [a.x+t*(b.x-a.x),a.z+t*(b.z-a.z)];
    }
    return {length,point};
  };
}

const MAX=16;
const coats=[0xad4b2e,0x296c70,0xe0a03c,0x54764a,0x6d475d,0x406483];
const skins=[0xa75f39,0x874429,0xe2aa75,0xbf8356,0x784334];
const hair=[0x301d15,0x211619,0x502b1c,0x29201b];
const leather=0x5e3825,linen=0xeacf95;
export function settlers(scene){
  const root=new T.Group();
  root.name="Village foot traffic";
  scene.add(root);
  const mat=new T.MeshStandardMaterial({roughness:.93,flatShading:true});
  function batch(geo,n,material=mat){
    const mesh=new T.InstancedMesh(geo,material,n*MAX);
    mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.castShadow=mesh.receiveShadow=material===mat;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(2,3,0),27);
    root.add(mesh);
    return mesh;
  }
  const round=batch(new T.IcosahedronGeometry(.5,1),18);
  const box=batch(new T.BoxGeometry(),14);
  const rod=batch(new T.CylinderGeometry(.45,.5,1,7),24);
  const flare=batch(new T.CylinderGeometry(.35,.52,1,9),4);
  const shadow=batch(new T.PlaneGeometry().rotateX(-Math.PI/2),1,new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-10,
    vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){float a=max(0.,1.-dot(p,p));gl_FragColor=vec4(.06,.035,.018,.54*a*a);}`
  }));
  const body=new T.Object3D(),part=new T.Object3D(),tint=new T.Color();
  function draw(mesh,color,x,y,z,w,h,d,rx=0,rz=0){
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    part.rotation.set(rx,0,rz);
    part.updateMatrix();
    mesh.setMatrixAt(mesh.count,part.matrix.premultiply(body.matrix));
    if(mesh!==shadow)mesh.setColorAt(mesh.count,tint.set(color));
    mesh.count++;
  }
  function limb(x,y,z,Y,Z,w,color){
    draw(rod,color,x,(y+Y)/2,(z+Z)/2,w,Math.hypot(Y-y,Z-z)+.04,w,Math.atan2(Z-z,Y-y));
  }
  const redrawPaths=footpaths(scene);
  let walkers=[],signature="";
  function sync(data){
    const projects=(data.projects||[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z));
    const count=Math.min(MAX,Math.max(0,Math.floor(data.population||0)));
    const next=JSON.stringify([count,projects.map(p=>[p.x,p.z])]);
    if(next===signature)return;
    signature=next;
    const route=routes(projects);
    walkers=Array.from({length:count},(_,i)=>route(i)).filter(Boolean);
    redrawPaths(walkers);
  }
  function update(seconds){
    for(const m of root.children)m.count=0;
    walkers.forEach(({point,length},i)=>{
      const speed=.89+(i*7%9)*.055, duration=length/speed, half=duration+2.4;
      const time=(seconds+half*((i*.753+.09)%2))%(half*2),back=time>=half;
      const t=time%half,walk=Math.min(t,duration),s=back?length-speed*walk:speed*walk;
      const [x,z]=point(s),[x0,z0]=point(s-.67),[x1,z1]=point(s+.67);
      const turn=Math.min(1,Math.max(0,(t-duration-1.44)/.96));
      body.rotation.y=Math.atan2(x1-x0,z1-z0)+Math.PI*((back?1:0)+turn*turn*(3-2*turn));
      body.position.set(x,2,z);
      body.scale.setScalar(.91+.028*(i*3%7));
      body.updateMatrix();
      const phase=walk*speed*5.25,weight=Math.max(0,Math.min(1,t*5,(duration-t)*5));
      const bob=.032*weight*Math.abs(Math.sin(phase))+.009*Math.sin(seconds*2.7+i);
      const coat=coats[i%6],skin=skins[i%5],mane=hair[i%4],load=i%4;
      draw(shadow,0,0,.012,0,1.2,1,1.38);
      for(const side of [-1,1]){
        const a=side*.109,stride=side*weight*Math.sin(phase),lift=.15*weight*Math.max(0,side*Math.cos(phase));
        const knee=.405+lift*.47,kz=.135*stride+.07+lift*.6;
        limb(a,.78+bob,0,knee,kz,.163,0x49362c);
        limb(a,knee,kz,.1+lift,.26*stride,.119,leather);
        draw(round,0x35231c,a,.084+lift,.26*stride+.04,.163,.17,.302);
        const u=side*.256,elbow=1.016+bob,ez=-stride*.14;
        const hy=elbow-.245+.055*Math.cos(phase)*weight,hz=.114-stride*.28;
        limb(u,1.302+bob,.02,elbow,ez,.166,coat);
        limb(u,elbow,ez,hy,hz,.106,skin);
        draw(round,skin,u,hy,hz,.127,.161,.131);
      }
      const Y=1+bob;
      draw(flare,coat,0,Y-.194,0,.52,.377,.403);
      draw(rod,coat,0,Y+.142,.024,.456,.417,.341,-.09);
      draw(rod,leather,0,Y-.017,0,.449,.093,.364);
      draw(box,0xc59850,0,Y-.017,.181,.084,.069,.018);
      draw(round,linen,0,Y+.321,.034,.51,.159,.41);
      draw(round,skin,0,Y+.541,.063,.398,.443,.397);
      draw(round,mane,0,Y+.656,.007,.444,.31,.442);
      draw(round,mane,0,Y+.514,-.066,.412,.361,.245);
      if(i%2)draw(round,mane,0,Y+.762,-.091,.228,.211,.211);
      else draw(rod,coat,0,Y+.625,.014,.464,.06,.467);
      draw(round,skin,0,Y+.506,.256,.067,.086,.076);
      for(const a of [-.078,.078])draw(box,0x291811,a,Y+.54,.244,.032,.043,.022);
      if(load===1||load===3){
        draw(flare,0xb47639,0,Y+.081,-.301,.458,.462,.346,Math.PI);
        for(const h of [-.064,.083,.274])draw(rod,0x76512c,0,Y+h,-.301,.403+h*.35,.035,.342+h*.26);
        for(let k=0;k<5;k++)draw(round,load===1?0xbd4426:0x779438,.115*Math.cos(k*2.5),Y+.31+.09*(k===4),-.30+.078*Math.sin(k*2.5),.16,.17,.155);
      }else if(load===2){
        for(let k=0;k<4;k++)draw(rod,k%2?0x9e6a3e:leather,0,Y+.025+k*.099,-.259,.123,.71+.04*(k%3),.123,0,Math.PI/2);
        for(const a of [-.161,.161])draw(box,linen,a,Y+.177,-.254,.034,.449,.153);
      }
    });
    for(const m of root.children){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  }
  return {sync,update};
}
