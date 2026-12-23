import * as T from "./three.module.min.js";

// Only the level ground walked by the camp's route planner. The first
// texture row maps to the south edge after rotating the plane onto XZ.
const width=36, size=512, scale=size/width;
export function footpaths(scene){
  const pixels=new Uint8Array(size*size*4);
  const map=new T.DataTexture(pixels,size,size);
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshLambertMaterial({
    map,transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-3
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(width,width),material);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(2.5,2,0);
  mesh.name="Camp footpaths";
  mesh.receiveShadow=true;
  mesh.renderOrder=-1;
  mesh.visible=false;
  scene.add(mesh);

  // Stamp at equal distances along the actual routes. Overlapping journeys
  // compact a wider strip of earth. Reuse the same texture on every rebuild.
  const wear=new Float32Array(size*size);
  return walkers=>{
    mesh.visible=walkers.length>0;
    if(!mesh.visible)return;
    wear.fill(0);
    pixels.fill(0);
    const radius=.74*scale;
    for(const {point,length} of walkers){
      for(let s=0;s<=length;s+=.16){
        const [x,z]=point(s);
        const u=(x+15.5)*scale-.5,v=(18-z)*scale-.5;
        for(let j=Math.max(0,Math.ceil(v-radius));j<=Math.min(size-1,v+radius);j++){
          for(let i=Math.max(0,Math.ceil(u-radius));i<=Math.min(size-1,u+radius);i++){
            const weight=1-((i-u)**2+(j-v)**2)/(radius*radius);
            if(weight>0)wear[j*size+i]+=weight*weight*.21;
          }
        }
      }
    }
    let seed=1337;
    for(let k=0;k<wear.length;k++){
      const i=4*k;
      if(!wear[k])continue;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const grain=(seed>>>24)/255-.5;
      const packed=1-Math.exp(-wear[k]*1.4);
      const shade=grain*37+packed*22;
      pixels[i]=166+shade;
      pixels[i+1]=121+shade;
      pixels[i+2]=77+shade;
      pixels[i+3]=Math.min(245,packed*(232+grain*47));
    }
    map.needsUpdate=true;
  };
}
