import * as T from "./three.module.min.js";
import {landscape} from "./frontier-land.js";
import {settlers} from "./frontier-life.js";
import {sky} from "./sky.js";
import {grove,leafMaterial} from "./trees.js";
import {projectRenderer} from "./society-ui.js";

export function view(canvas,onGround){
  const mobile=matchMedia("(pointer:coarse)").matches;
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  const camera=new T.PerspectiveCamera(51,1,.12,2400), scene=new T.Scene();
  scene.fog=new T.FogExp2(0xf6dfbf,.0059);
  const sun=new T.DirectionalLight(0xffdfb1,3.55);
  const light=new T.Vector3(-49,39,-24);
  sun.position.copy(light);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(mobile?1024:2048);
  Object.assign(sun.shadow.camera,{left:-38,right:38,bottom:-38,top:38,near:.3,far:145});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00025;
  sun.shadow.normalBias=.034;
  scene.add(sky(light.clone().normalize()),sun,sun.target,new T.HemisphereLight(0xdceaff,0xa98d66,1.62));
  const land=landscape(scene,"dawn"), people=settlers(scene);
  const buildings=projectRenderer(scene,2), works=projectRenderer(scene,0);
  const aim=new T.Vector3(0,3,0), target=aim.clone();
  const clamp=T.MathUtils.clamp;
  let angle=.84, pitch=.35, distance=54, desired=54, opening=true, plantingMode=false;
  let orchard, previous, data;
  const marker=new T.Mesh(new T.RingGeometry(.56,.7,36),new T.MeshBasicMaterial({color:0xffed9c}));
  marker.rotation.x=-Math.PI/2;
  marker.visible=false;
  scene.add(marker);
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    camera.aspect=w/h;
    camera.fov=w<h?62:49;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.65));
    renderer.setSize(w,h,false);
  }
  resize();
  window.addEventListener("resize",resize);
  function sync(next){
    data=next;
    buildings(data.projects);
    works(data.works.map(w=>{
      const y=land.height(w.x,w.z);
      return {...w,parts:w.parts.map(p=>({...p,at:[p.at[0],p.at[1]+y,p.at[2]]}))};
    }));
    people.sync({...data,projects:data.projects.concat(data.works.filter(w=>Math.abs(w.x)<20&&Math.abs(w.z)<20))});
    const list=data.trees.map(t=>[t.x,2,t.z,1.28+Math.min(3,data.turn-t.turn)*.94,0x87a640]);
    const signature=JSON.stringify(list);
    if(signature===previous)return;
    previous=signature;
    if(orchard){
      scene.remove(orchard);
      for(const m of orchard.children){
        m.dispose();
        m.geometry.dispose();
        if(m.material!==leafMaterial())m.material.dispose();
      }
    }
    orchard=grove(list,{cards:320,size:.15,variants:3});
    scene.add(orchard);
  }
  function focus(x,z){
    target.set(clamp(x,-150,150),3,clamp(z,-150,150));
    desired=15;
  }
  function home(){
    focus(1,0);
    desired=camera.aspect<1?37:28;
    pitch=.53;
  }
  function zoom(factor){desired=clamp(desired*factor,4.4,130)}
  function pan(dx,dz){
    target.x=clamp(target.x+dx*Math.cos(angle)+dz*Math.sin(angle),-150,150);
    target.z=clamp(target.z-dx*Math.sin(angle)+dz*Math.cos(angle),-150,150);
  }
  const pointers=new Map(), keys=new Set();
  const ray=new T.Raycaster(), ground=new T.Plane(new T.Vector3(0,1,0),-2);
  function hit(e){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:(e.clientX-r.left)*2/r.width-1,y:1-(e.clientY-r.top)*2/r.height},camera);
    return ray.ray.intersectPlane(ground,new T.Vector3());
  }
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onwheel=e=>{
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1)*.0014,-.65,.65)));
  };
  let tap;
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    tap=pointers.size===1&&e.button===0?e:null;
  };
  const span=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);
    if(!old){
      if(plantingMode){
        const pt=hit(e);
        marker.visible=!!pt&&pt.x>=-15&&pt.x<=20&&Math.abs(pt.z)<=18;
        if(marker.visible)marker.position.set(pt.x,2.06,pt.z);
      }
      return;
    }
    marker.visible=false;
    if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>5)tap=null;
    const dx=e.clientX-old.clientX,dy=e.clientY-old.clientY;
    const before=[...pointers.values()];
    pointers.set(e.pointerId,e);
    const scale=distance/canvas.clientHeight;
    if(pointers.size===2){
      zoom((span(before)+1)/(span([...pointers.values()])+1));
      pan(-dx*scale*.5,-dy*scale*.5);
    }else if(e.buttons===2||e.shiftKey)pan(-dx*scale,-dy*scale);
    else{
      angle-=dx*.006;
      pitch=clamp(pitch+dy*.005,.12,1.48);
    }
  };
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId);
    if(tap){
      const p=hit(e);
      if(p)onGround(p.x,p.z);
    }
    tap=null;
  };
  canvas.onpointercancel=e=>{pointers.delete(e.pointerId);tap=null};
  canvas.onpointerleave=()=>marker.visible=false;
  window.addEventListener("keydown",e=>{
    if(!document.querySelector("dialog[open]")&&!e.metaKey&&!e.ctrlKey)keys.add(e.key.toLowerCase());
  });
  window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur",()=>keys.clear());
  const key=(a,b)=>Number(keys.has(a)||keys.has(b));
  const reduce=matchMedia("(prefers-reduced-motion:reduce)");
  let last=performance.now();
  renderer.setAnimationLoop(now=>{
    const dt=clamp((now-last)/1000,0,.1);
    last=now;
    if(opening&&!reduce.matches&&!pointers.size)angle+=dt*.018;
    const speed=dt*distance*.52;
    pan((key("d","arrowright")-key("a","arrowleft"))*speed,(key("s","arrowdown")-key("w","arrowup"))*speed);
    target.y=Math.max(0,land.height(target.x,target.z))+1.15;
    const ease=reduce.matches?1:1-Math.exp(-dt*5);
    aim.lerp(target,ease);
    distance+=(desired-distance)*ease;
    const horizontal=distance*Math.cos(pitch);
    camera.position.set(aim.x+horizontal*Math.sin(angle),aim.y+distance*Math.sin(pitch),aim.z+horizontal*Math.cos(angle));
    camera.position.y=Math.max(camera.position.y,land.height(camera.position.x,camera.position.z)+1.8);
    camera.lookAt(aim);
    sun.target.position.copy(aim).round();
    sun.position.copy(sun.target.position).add(light);
    people.update(now*.001);
    renderer.render(scene,camera);
  });
  return {sync,focus,home,zoom,enter(){opening=false;home()},planting(active){
    plantingMode=active;
    canvas.style.cursor=active?"crosshair":"";
    marker.visible=false;
    if(active){home();pitch=1.15;desired=camera.aspect<1?53:45}
  }};
}
