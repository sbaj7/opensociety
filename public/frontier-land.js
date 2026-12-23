import {clearings} from "./frontier-clearings.js";
import {clearance} from "./valley-map.js";
import * as T from "./three.module.min.js";
import { grove } from "./trees.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const cubic=x=>x*x*(3-2*x);
const smooth=(a,b,x)=>cubic(clamp((x-a)/(b-a)));
const lerp=(a,b,t)=>a+(b-a)*t;

// All relief and vegetation use local random state, including for string seeds.
export function landscape(scene,seed) {
  let key=89601;
  for(const c of String(seed))key=Math.imul(key^c.charCodeAt(0),16777619);
  let state=key;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  function hash(i,j){
    let k=key^Math.imul(i,1597334677)^Math.imul(j,3812015801);
    k=Math.imul(k^(k>>>16),0x45d9f3b);
    return ((k^(k>>>16))>>>0)/4294967296;
  }
  function noise(x,z,scale){
    x/=scale;z/=scale;
    const i=Math.floor(x),j=Math.floor(z),u=cubic(x-i),v=cubic(z-j);
    return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v);
  }
  function field(x,z) {
    const edge=clearance(x,z);
    if(edge<=0)return 2;
    const r=Math.hypot(x,z);
    const bank=-28+smooth(20,140,Math.abs(z))*(-23+19*Math.sin(z*.024))+3*Math.sin(z*.123)-6*Math.sin(z*.047)+7*Math.sin(z*.084)*smooth(20,85,Math.abs(z));
    const coast=765+42*Math.sin(x*.012);
    const shore=Math.min(Math.abs(x-bank)-6.8-2.6*Math.cos(.095*z)-.7*(noise(x,z,2)-.5),coast-z);
    const rough=noise(x,z,4)-.5, hills=noise(x,z,26);
    let y=2+smooth(0,24,edge)*(.16*rough+.7*hills+2.7*noise(x,z,120));
    const mountains=smooth(535,870,Math.max(Math.abs(x),Math.abs(z)));
    // Warped ridges descend toward a glacial inlet.
    if(mountains>0) {
      const u=x+27*(noise(x+12,z,42)-.5),v=z+33*(noise(x,z-13,53)-.5);
      const ridge=s=>1-Math.abs(2*noise(u,v,s)-1);
      const mass=Math.pow(ridge(196),2)*44+ridge(96)*21+ridge(37)*7+rough*2;
      y+=mountains*mass*(.7+.65*hills);
    }
    const river=lerp(-3.6,2,smooth(-7,5,shore));
    y=lerp(river,y,smooth(2,10+mountains*32,shore));
    return lerp(2,y,smooth(0,3.6,edge));
  }
  // Square grid with a sub-metre centre and progressively wider mountain rows.
  const n=190, span=2*n+1,axis=[];
  for(let i=-n;i<=n;i++)axis.push(Math.sign(i)*(.75*Math.abs(i)+.021*Math.max(0,Math.abs(i)-42)**2+.29*Math.max(0,Math.abs(i)-150)**2));
  const pos=[],idx=[],uv=[],heights=[],waterIdx=[];
  for(let j=0;j<span;j++)for(let i=0;i<span;i++){
    const x=axis[i],z=axis[j],y=Math.fround(field(x,z));
    const a=heights.length;
    heights.push(y);pos.push(x,y,z);uv.push(x/7,z/7);
    if(i&&j){
      const b=a-1,c=a-span,d=c-1;
      idx.push(d,b,c,b,a,c);
      if(Math.min(y,heights[b],heights[c],heights[d])<=0)waterIdx.push(d,b,c,b,a,c);
    }
  }
  function locate(x){
    let l=0,h=span-1;
    while(l+1<h){const m=(l+h)>>1;if(axis[m]<=x)l=m;else h=m;}
    return l;
  }
  // Interpolate on precisely the same triangle diagonal used by the renderer.
  function height(x,z){
    const i=locate(x),j=locate(z),a=j*span+i;
    const u=clamp((x-axis[i])/(axis[i+1]-axis[i])),v=clamp((z-axis[j])/(axis[j+1]-axis[j]));
    const b=heights[a+1],c=heights[a+span];
    return u+v<=1 ? heights[a]*(1-u-v)+b*u+c*v : heights[a+span+1]*(u+v-1)+b*(1-v)+c*(1-u);
  }
  const terrain=new T.BufferGeometry();
  const attr=(array,size=3)=>new T.Float32BufferAttribute(array,size);
  terrain.setIndex(idx);
  terrain.setAttribute("position",attr(pos));
  terrain.setAttribute("uv",attr(uv,2));
  terrain.computeVertexNormals();
  const colors=[],col=new T.Color();
  const rgb=hex=>new T.Color(hex);
  const sand=rgb(0xe3cb97),lush=rgb(0x608044),meadow=rgb(0xbbbd69),rock=rgb(0x766f65),snow=rgb(0xf6f9ff),forest=rgb(0x395541);
  for(let k=0;k<heights.length;k++){
    const x=pos[3*k],z=pos[3*k+2],y=heights[k],slope=1-terrain.attributes.normal.getY(k);
    const grass=.55*noise(x,z,9)+.31*noise(x,z,3)+.14*hash(k,1);
    col.copy(lush).lerp(meadow,smooth(.18,.86,grass)).lerp(forest,smooth(5,31,y))
      .lerp(sand,1-smooth(.46,1.6,y+grass*.38))
      .lerp(rock,Math.max(smooth(.10,.54,slope),smooth(26,64,y)))
      .lerp(snow,smooth(56,82,y+grass*12-29*slope));
    col.multiplyScalar(.81+.34*hash(k,4));
    colors.push(col.r,col.g,col.b);
  }
  terrain.setAttribute("color",attr(colors));
  const grain=new Uint8Array(256*256*4);
  for(let k=0;k<grain.length;k+=4){
    const value=148+rand()*107;
    grain.set([value,value,value,255],k);
  }
  const texture=new T.DataTexture(grain,256,256);
  texture.wrapS=texture.wrapT=T.RepeatWrapping; texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  const ground=new T.Mesh(terrain,new T.MeshLambertMaterial({map:texture,vertexColors:true}));
  ground.receiveShadow=true;
  scene.add(ground);

  const waterGeo=new T.BufferGeometry();
  waterGeo.setIndex(waterIdx);
  waterGeo.setAttribute("position",attr(pos.map((v,i)=>i%3===1?0:v)));
  waterGeo.setAttribute("depth",attr(heights.map(y=>-y),1));
  // Phong lighting and shadow bias need a surface normal before ripple perturbation.
  waterGeo.computeVertexNormals();
  const tide={value:0};
  const river=new T.MeshPhongMaterial({color:0xffffff,specular:0x99d6ff,shininess:90,side:T.DoubleSide});
  river.onBeforeCompile=shader=>{
    shader.uniforms.tide=tide;
    shader.vertexShader="attribute float depth; varying vec3 stream;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nstream=vec3(position.xz,depth);");
    shader.fragmentShader="uniform float tide; varying vec3 stream;\n"+shader.fragmentShader
      .replace("#include <color_fragment>",`
        float detail=1.-smoothstep(.055,.28,length(fwidth(stream.xy)));
        float swell=sin(stream.y*1.7+sin(stream.x*.7+tide)+tide);
        float a=mix(swell,sin(stream.y*7.+sin(stream.x*1.5+tide)+tide*1.3),detail);
        float b=detail*sin(stream.y*16.+stream.x*4.+tide*2.+a*1.8);
        float d=stream.z+.036*(a+b);
        diffuseColor.rgb=mix(vec3(.095,.39,.30),vec3(.012,.113,.159),smoothstep(.0,3.4,d));
        diffuseColor.rgb+=.085*pow(max(a*b,0.),5.)+.30*(1.-smoothstep(.0,.105,d));
      `).replace("#include <normal_fragment_maps>",`
        normal=normalize(normal+mat3(viewMatrix)*vec3(.041*a,0.,.046*b));
      `).replace("#include <opaque_fragment>",`
        // Grazing views reflect the warm horizon. Overhead views show the channel bed.
        float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float reflection=.055+.66*pow(1.-facing,4.);
        outgoingLight=mix(outgoingLight,vec3(.74,.65,.49),reflection);
        #include <opaque_fragment>
      `);
  };
  const water=new T.Mesh(waterGeo,river);
  water.onBeforeRender=()=>{tide.value=performance.now()*.001%10000;};
  water.receiveShadow=true;scene.add(water);

  // A ribbon of open meadow keeps the camera sightline into camp unobstructed.
  const vacant=clearance;
  const trees=[],stones=[],grass=[],dark=[];
  for(let i=0;i<3300;i++){
    const theta=rand()*6.283,r=21+rand()*(i<700?130:635),x=Math.cos(theta)*r,z=Math.sin(theta)*r;
    const y=height(x,z),h=3.5+rand()*7;
    if(vacant(x,z)<h*.42+1 || y<1.2||y>39||Math.abs(height(x+1,z)-y)>1.2)continue;
    if(z>13&&Math.abs(x-.71*z)<12)continue;
    if(noise(x+8,z,31)+rand()*.26<.63)continue;
    if(trees.some(t=>(t[0]-x)**2+(t[2]-z)**2<9))continue;
    trees.push([x,y-.14,z,h,[0x5b752b,0x628f48,0x45692c,0x91a339,0x345c3e][i%5]]);
    if(r<75)dark.push([x,y+.04,z,h*.67]);
  }
  const scenery=clearings(height);
  if(typeof document!=="undefined"){
    const woods=grove(trees,{cards:106,size:.21,variants:3});
    for(const m of woods.children)scenery.register(m,true);
    scene.add(woods);
  }
  const temp=new T.Object3D();
  function scatter(points,geometry,material,apply,cast=false){
    const mesh=new T.InstancedMesh(geometry,material,points.length);
    points.forEach(([x,y,z,h],i)=>{
      temp.position.set(x,y,z);temp.rotation.set(0,rand()*6.283,0);temp.scale.setScalar(h);
      apply(mesh,i,h);
      temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);
    });
    mesh.receiveShadow=true;mesh.castShadow=cast;scenery.register(mesh);scene.add(mesh);
  }
  for(let i=0;i<860;i++){
    const x=rand()*152-76,z=rand()*122-78,y=height(x,z);
    if(vacant(x,z)<3||y<-.45|| (y>1.6&&rand()<.74))continue;
    const scale=.22+rand()**3*(y>2?2.4:1.35);
    for(let j=0;j<4;j++){
      const u=x+(rand()-.5)*scale*2,v=z+(rand()-.5)*scale*2;
      if(vacant(u,v)>scale)stones.push([u,height(u,v)-.04,v,scale/(1+j)]);
    }
  }
  scatter(stones,new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({flatShading:true,roughness:1}),(mesh,i,h)=>{
    temp.scale.set(h,h*(.4+rand()*.48),h*(.5+rand()*.64));
    temp.rotation.x=rand()*.65;
    mesh.setColorAt(i,col.set([0x91867b,0xa79e8e,0x6c6760,0x777867][i%4]));
  },true);
  for(let i=0;i<12000;i++){
    const x=rand()*106-53,z=rand()*96-54,y=height(x,z);
    if(vacant(x,z)<.7||y<1.03||noise(x,z,4)+.22*rand()<.58)continue;
    grass.push([x,y-.04,z,.21+rand()*.53]);
  }
  const blades=[],shades=[];
  for(let i=0;i<9;i++){
    const x=rand()-.5,z=rand()-.5,h=.43+.62*rand();
    blades.push(x-.052,0,z,x+.052,0,z,x+.19,h,z*1.35);
    shades.push(.48,.48,.34,.48,.48,.34,1.38,1.22,1.1);
  }
  const tuft=new T.BufferGeometry();
  tuft.setAttribute("position",attr(blades));tuft.setAttribute("color",attr(shades));
  scatter(grass,tuft,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),(mesh,i)=>{
    mesh.setColorAt(i,col.set([0x829449,0x8d9f55,0x718541,0xb0a34d][i%4]));
  });
  // Ground occlusion is baked directly into nearby terrain vertices.
  for(const [x,y,z,h] of dark){
    for(let i=locate(x-h);i<=locate(x+h);i++)for(let j=locate(z-h);j<=locate(z+h);j++){
      const d=Math.hypot(axis[i]-x,axis[j]-z)/h;
      if(d>=1)continue;
      const k=j*span+i;
      const shade=1-.49*(1-d)**2;
      for(let c=0;c<3;c++)terrain.attributes.color.array[3*k+c]*=shade;
    }
  }
  return {height,water:0,sync:scenery.sync};
}
