import * as T from "./three.module.min.js";
import { grove } from "./trees.js?v=leaf2";

// Scenic placements in metres, not a survey. Last column is tree height.
// The long side of each bed follows the curb, with a seat facing the road.
export const beds=[
  [82,-167.6,.48,11.6],[85.9,-174.8,.48,7.8],[90,-182.6,.48,13.9],
  [94,-190,.48,12],[79,-183.5,.48,8.3],[91.5,-199,.48,10],
  [106,-158,3.63,8.4],[102.1,-150.6,3.63,14.5],[98,-143,3.63,8.1],
  [95.7,-134,3.12,13.3],[96,-126,3.12,9.4]
];
export function squareEdge(group,add,floor){
  const crowns=[],shrubs=[],shade=[];
  let seed=11;
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  for(const [x,z,a,h] of beds){
    const y=floor(x,z)+.012, c=Math.cos(a),s=Math.sin(a);
    function part(u,v,w,height,width,depth,color,lean=0){
      add("box",x+c*u+s*w,y+v,z-s*u+c*w,width,height,depth,color,a,0,lean);
    }
    // Recessed plinth, folded weathering steel lip and dark mulch.
    part(0,.16,0,.28,1.34,4.2,0x392e29);
    part(0,.28,0,.37,1.46,4.32,0x794435);
    part(0,.47,0,.04,1.5,4.36,0x9c6546);
    part(0,.495,0,.02,1.39,4.25,0x30271c);
    for(const w of [-.98,.98]){
      part(1,.22,w,.44,.44,.085,0x242725);
      part(.8,.68,w,.53,.05,.065,0x262b29,.14);
    }
    for(let j=0;j<6;j++){
      const wood=[0x975835,0xbd8053,0xad6a40,0xbd885d][j%4];
      part(.82+j*.09,.46,0,.048,.08,2.35,wood);
      if(j<4)part(.87-j*.014,.588+j*.101,0,.09,.04,2.35,wood,.14);
    }
    // Stagger the trunks inside their four-metre beds, keeping the seat and
    // path clear. Some trees are just starting to turn gold.
    const index=crowns.length, offset=1.24*Math.sin(index*2.68+.82);
    const foliage=[0x708c40,0xd7a339,0x508868,0x96a948,0xa4753e,0x698845,
      0x98a144,0x607f37,0xc58a33,0x458367,0x96a853];
    crowns.push([x+s*offset,y+.48,z+c*offset,h,foliage[index]]);
    shade.push([x,y,z,a,5,7],[x,y,z,a,10,10]);
    for(let j=0;j<14;j++){
      const u=(j%2?1:-1)*(.26+rand()*.21), w=(Math.floor(j/2)-3)*.595;
      const X=x+c*u+s*w,Z=z-s*u+c*w;
      shrubs.push([X,y+.22,Z,.78+rand()*.57,[0x698439,0x45612d,0x91a447,0x774334][j%4],true]);
      if(j%3===1)for(let k=0;k<6;k++){
        const b=u+rand()*.25-.125,d=w+rand()*.3-.15,t=1.1+rand()*.4;
        part(b,(t+.52)/2,d,t-.52,.012,.012,0x64873a);
        add("ball",x+c*b+s*d,y+t,z-s*b+c*d,.084,.18,.084,j%2?0xb48ad2:0xffdfa3);
      }
    }
  }
  group.add(grove(crowns,{cards:450,size:.137,variants:4}),grove(shrubs,{cards:52,size:.25,variants:2}));
  const patches=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-8,
    vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){float f=max(0.,1.-dot(p,p));gl_FragColor=vec4(.012,.016,.023,.47*f*f);}`
  }),shade.length);
  const o=new T.Object3D();
  shade.forEach(([x,y,z,a,w,d],i)=>{
    o.position.set(x,y+.002,z);o.rotation.y=a;o.scale.set(w,1,d);o.updateMatrix();
    patches.setMatrixAt(i,o.matrix);
  });
  group.add(patches);
}
