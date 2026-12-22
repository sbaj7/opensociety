import * as T from "./three.module.min.js";

// Every base lot uses the same bay dimensions as the facade shader.
// Architecture is inferred, with the footprint and height from the city.
export function rhythm(id){
  const k=id%997+1;
  return [2.48+.17*(k%8),3.13+.13*(k%7)];
}
function inside(p,x,z){
  let hit=false;
  p.forEach(([a,b],i)=>{
    const [u,v]=p.at(i-1);
    if((v>z)!==(b>z)&&x<a+(u-a)*(z-b)/(v-b))hit=!hit;
  });
  return hit;
}

export function details(scene,lots,skip,mobile=false){
  const cells=new Map(),owners=new Map();
  const shapes={box:new T.BoxGeometry(),drum:new T.CylinderGeometry(.5,.5,1,16),
    cap:new T.ConeGeometry(.5,1,16)};
  const material=new T.MeshStandardMaterial({roughness:.74});
  const o=new T.Object3D(),tint=new T.Color();
  const district=lots.filter(l=>l.p.some(([x,z])=>Math.hypot(x-89,z+116)<350));
  const boxes=district.map(({p,h})=>{
    const xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);
    return {p,h,x1:Math.min(...xs),x2:Math.max(...xs),z1:Math.min(...zs),z2:Math.max(...zs)};
  });
  for(const {id,p,h,style} of district){
    if(skip.has(id)||h<11||(mobile&&Math.hypot(p[0][0]-89,p[0][1]+116)>220))continue;
    const x=p.reduce((s,q)=>s+q[0],0)/p.length,z=p.reduce((s,q)=>s+q[1],0)/p.length;
    const key=Math.floor(x/135)+","+Math.floor(z/135);
    if(!cells.has(key))cells.set(key,{});
    const cell=cells.get(key);
    let seed=id;
    const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    function add(kind,X,y,Z,w,height,d,color,angle=0,tilt=0){
      o.position.set(X,y,Z);o.scale.set(w,height,d);o.rotation.set(0,angle,tilt,"YXZ");o.updateMatrix();
      (cell[kind]??=[]).push([id,o.matrix.clone(),color]);
    }
    const metal=0x343030, coping=[0x54463e,0xb6a793,0x595753,0x8e7860,0x704b39][style];
    // Require room for the support frame and a maintenance walk.
    if(h>18&&h<95&&style!==2&&rand()<.34&&
      Array.from({length:12},(_,i)=>i*Math.PI/6).every(a=>inside(p,x+3.4*Math.cos(a),z+3.4*Math.sin(a)))){
      const width=3.4+rand(),size=width*1.08;
      for(const a of [-1,1])for(const b of [-1,1]){
        add("box",x+a*1.18,h+1.54,z+b*1.18,.18,3.08,.18,metal);
        add("box",x,h+1.5,z+b*1.18,3.72,.09,.09,metal,0,a*.88);
      }
      add("box",x,h+3,z,width+.24,.23,width+.24,metal);
      add("drum",x,h+3.1+size/2,z,width,size,width,rand()<.5?0x78503a:0x987354);
      for(let j=0;j<6;j++)add("drum",x,h+3.28+j*(size-.36)/5,z,width+.07,.075,width+.07,metal);
      add("cap",x,h+3.1+size+.56,z,width+.28,1.12,width+.28,0x494342);
    }
    const [bay,floor]=rhythm(id),rows=Math.max(1,Math.round((h-5.7)/floor)),dy=(h-5.7)/rows;
    const sign=Math.sign(p.reduce((s,[a,b],i)=>s+a*p[(i+1)%p.length][1]-b*p[(i+1)%p.length][0],0));
    for(let i=0;i<p.length;i++){
      const [a,b]=p[i],[u,v]=p[(i+1)%p.length],L=Math.hypot(u-a,v-b);
      if(L<4.7)continue;
      const c=(u-a)/L,s=(v-b)/L,angle=Math.atan2(-s,c);
      const X=(a+u)/2+sign*s*1.2,Z=(b+v)/2-sign*c*1.2;
      if(boxes.some(r=>r.p!==p&&X>r.x1&&X<r.x2&&Z>r.z1&&Z<r.z2&&inside(r.p,X,Z)))continue;
      const part=(t,y,out,w,H,d,col,tilt=0)=>add("box",a+c*t+s*out*sign,y,b+s*t-c*out*sign,w,H,d,col,angle,tilt);
      const count=Math.max(1,Math.round(L/bay)),pitch=L/count;
      part(L/2,h-.19,.15,L+.3,.34,.54,coping);
      part(L/2,4.38,.12,L,.23,.38,coping);
      if(style===2){
        for(let k=1;k<count;k+=3)part(k*pitch,(h+4.6)/2,.08,.145,h-4.6,.22,0x626a6e);
        continue;
      }
      part(L/2,h-.85,.08,L,.15,.27,metal);
      if(id%3!==0)for(let k=0;k<count;k++)
        part((k+.5)*pitch,h-.55,.12,.24,.43,.38,coping);
      if(style===1||style===3){
        part(L/2,4.6+dy*2,.16,L,.3,.42,0xc5b497);
        if(id%2)for(let k=1;k<count;k+=2)
          part(k*pitch,(h+4)/2,.06,.36,h-5.7,.22,coping);
        continue;
      }
      const escape=style===4&&count>=3&&h<39&&rand()<.68;
      const mid=Math.floor(count/2)*pitch;
      for(let j=0;j<rows;j++){
        const Y=4.6+dy*(j+.15);
        if(escape){
          const w=pitch+1.45;
          part(mid,Y,.59,w,.095,1.18,metal);
          part(mid,Y+.96,1.14,w,.06,.06,metal);
          for(let k=0;k<=10;k++)part(mid+w*(k/10-.5),Y+.5,1.14,.034,.95,.034,metal);
          for(const k of [-1,1])part(mid+w*.5*k,Y+.96,.57,.05,.05,1.14,metal);
          if(j+1<rows){
            const run=w*.53,dir=j%2?1:-1;
            for(const out of [.32,.92])part(mid,Y+dy/2,out,Math.hypot(run,dy),.105,.065,metal,dir*Math.atan2(dy,run));
            for(let k=1;k<13;k++)part(mid+dir*run*(k/13-.5),Y+dy*k/13,.62,.22,.05,.66,metal);
          }
        }
        for(let k=0;k<count;k++){
          const t=(k+.5)*pitch;
          if((escape&&Math.abs(t-mid)<pitch)||rand()>.13)continue;
          part(t,Y+.32,.17,.78,.41,.46,0xb4ada1);
          part(t,Y+.32,.409,.63,.28,.025,0x534e46);
          if(!mobile)for(let n=-1;n<=1;n++)part(t,Y+.32+n*.069,.43,.65,.023,.043,0x9f998e);
        }
      }
    }
  }
  for(const cell of cells.values())for(const [kind,list] of Object.entries(cell)){
    const mesh=new T.InstancedMesh(shapes[kind],material,list.length);
    mesh.castShadow=mesh.receiveShadow=true;
    list.forEach(([id,m,color],i)=>{
      mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.set(color));
      if(!owners.has(id))owners.set(id,[]);
      owners.get(id).push([mesh,i]);
    });
    scene.add(mesh);
  }
  // Retire only the changed parcel. A rebuilt player lot owns its whole silhouette.
  return id=>{
    for(const [mesh,i] of owners.get(id)||[]){
      mesh.setMatrixAt(i,new T.Matrix4().makeScale(0,0,0));
      mesh.instanceMatrix.needsUpdate=true;
    }
    owners.delete(id);
  };
}
