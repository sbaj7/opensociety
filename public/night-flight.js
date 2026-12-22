import * as T from "./three.module.min.js";

const tau=2*Math.PI;
const pad=new T.Vector3(129,22.24,17.5);
const route=new T.CatmullRomCurve3([
  pad,[130,30,15],[130,34,1],[109,30,-38],[98,25,-94],[88,21,-150],
  [98,24,-174],[120,28,-165],[144,31,-122],[134,30,-75],
  [123,32,-36],[131,34,-6],[130,30,13],pad
].map(p=>p.isVector3?p:new T.Vector3(...p)));
// Ease into vertical lift and touchdown, with a six-second stop on the pad.
export function flight(t,position,heading){
  const f=Math.min(1,(t%48)/42),r=.15;
  const u=(f<r?f*f/(2*r):f>1-r?1-r-(1-f)**2/(2*r):f-r/2)/(1-r);
  route.getPointAt(u,position);
  route.getTangentAt(u,heading);
  return f;
}

function shuttle(){
  const group=new T.Group(),ship=new T.Group(),terminal=new T.Group();
  group.add(ship,terminal);
  terminal.position.copy(pad);
  const ceramic=new T.MeshStandardMaterial({color:0xe4e4dc,metalness:.38,roughness:.21});
  const glass=new T.MeshStandardMaterial({color:0x15334a,metalness:.75,roughness:.09,envMapIntensity:1.8});
  const frame=new T.MeshStandardMaterial({color:0x263139,metalness:.52,roughness:.35});
  const cyan=new T.MeshBasicMaterial({color:new T.Color(.08,3.7,5.8)});
  const orange=new T.MeshBasicMaterial({color:new T.Color(5.5,.76,.08)});
  const sphere=new T.SphereGeometry(1,24,14),box=new T.BoxGeometry();
  const duct=new T.TorusGeometry(1.05,.19,8,32),light=new T.TorusGeometry(1.02,.037,6,32);
  function part(parent,shape,mat,x,y,z,w=1,h=1,d=1){
    const m=new T.Mesh(shape,mat);
    m.position.set(x,y,z);m.scale.set(w,h,d);
    m.castShadow=mat.isMeshStandardMaterial;m.receiveShadow=true;
    parent.add(m);return m;
  }
  part(terminal,new T.CylinderGeometry(5.72,5.82,.22,48),frame,0,-.11,0);
  part(terminal,new T.RingGeometry(4.86,5.04,64),cyan,0,.012,0).rotation.x=-Math.PI/2;
  for(const s of [-1,1]){
    part(terminal,box,ceramic,s*1.16,.01,0,.42,.02,4.4);
    part(ship,box,frame,s*.83,.15,0,.13,.16,3.85);
    for(const z of [-1.38,1.38])part(ship,box,frame,s*.83,.44,z,.11,.65,.12);
  }
  part(terminal,box,ceramic,0,.01,0,2.32,.02,.41);
  part(ship,sphere,ceramic,0,1.4,0,1.52,.95,3.8);
  part(ship,sphere,glass,0,1.81,.14,1.5,.94,3.42);
  part(ship,sphere,ceramic,0,2.44,-.25,1.15,.38,2.64);
  for(const s of [-1,1]){
    part(ship,sphere,cyan,s*1.46,1.5,0,.052,.046,1.86);
    part(ship,box,ceramic,s*.99,2.41,-2.84,.105,1.64,.87).rotation.x=-.48;
    part(ship,box,orange,s*.99,3.13,-3.22,.13,.08,.76);
  }
  for(const z of [-1.97,1.97]){
    part(ship,box,ceramic,0,1.25,z,5.76,.19,.63);
    for(const s of [-1,1]){
      const x=s*2.95;
      part(ship,duct,frame,x,1.25,z).rotation.x=Math.PI/2;
      part(ship,light,z>0?cyan:orange,x,1.077,z).rotation.x=Math.PI/2;
      part(ship,sphere,ceramic,x,1.25,z,.27,.32,.27);
      part(ship,new T.CircleGeometry(.88,28),new T.MeshBasicMaterial({
        color:0x728693,transparent:true,opacity:.35,side:T.DoubleSide,depthWrite:false
      }),x,1.23,z).rotation.x=Math.PI/2;
    }
  }
  const tangent=new T.Vector3();
  return {group,move(t){
    const f=flight(t,ship.position,tangent);
    const yaw=Math.atan2(tangent.x,tangent.z);
    const turn=f<.15?Math.PI+Math.atan2(-tangent.x,-tangent.z)*T.MathUtils.smoothstep(f,0,.15)
      :f<.89?yaw:T.MathUtils.lerp(yaw,Math.PI,T.MathUtils.smoothstep(f,.89,1));
    ship.rotation.set(-tangent.y*.11*Math.sin(Math.PI*f),turn,
      -.18*Math.exp(-(((f-.475)/.065)**2)),"YXZ");
  }};
}

// Suspended kinetic light installation. A twisting ribbon of luminous
// filaments bends in the vertex shader. Only the phase changes each frame.
function aurora(){
  const pos=[],uv=[],idx=[];
  for(let j=0;j<=48;j++)for(let i=0;i<=192;i++){
    const n=pos.length/3;
    pos.push(0,0,0);uv.push(i/192,j/48);
    if(j&&i)idx.push(n-194,n-193,n,n-194,n,n-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  g.boundingSphere=new T.Sphere(new T.Vector3(),14);
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{phase:{value:0}},
    vertexShader:`uniform float phase; varying vec2 st;
      void main(){
        st=uv; float a=uv.x*6.2831853,b=uv.y*2.-1.;
        float wave=2.*a+phase;
        float r=8.+1.85*cos(3.*a-phase)+b*2.2*cos(wave);
        vec3 p=vec3(r*cos(a),2.35*sin(wave)+b*2.4*sin(wave+.63)+.7*cos(3.*a+phase),r*sin(a));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float phase; varying vec2 st;
      void main(){
        float a=st.x*6.2831853, line=st.y*18.;
        float w=max(.02,fwidth(line));
        float rib=1.-smoothstep(.045,.065+w,abs(fract(line)-.5));
        float rim=1.-smoothstep(.0,.035,min(st.y,1.-st.y));
        float spark=pow(max(0.,cos(a*3.-phase*4.+2.*st.y)),18.);
        vec3 col=mix(vec3(.016,1.8,2.8),vec3(2.,.11,.75),.5+.5*sin(a+st.y*2.+phase));
        gl_FragColor=vec4(col,(.065+.67*rib/(1.+3.*w)+rim*.87)*(.52+spark));
      }`
  });
  const mesh=new T.Mesh(g,m);
  mesh.position.set(65,12,-101);
  return mesh;
}
export function nightFlight(scene,byId){
  const art=aurora(),taxi=shuttle();
  scene.add(art,taxi.group);
  return (camera,t=Date.now()/1000)=>{
    art.visible=camera.distanceToSquared(art.position)<320**2;
    art.material.uniforms.phase.value=t%16*tau/16;
    taxi.group.visible=!byId.get(702116)?.rev && camera.distanceToSquared(art.position)<480**2;
    if(taxi.group.visible)taxi.move(t);
  };
}
