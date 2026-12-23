import * as T from "./three.module.min.js";

// Only register procedurally scattered scenery. Player trees and buildings
// live in other batches and must never get hidden by a neighboring edit.
export function clearings(height){
  const cells=new Map(),batches=[];
  const cell=x=>Math.floor(x/12);
  const key=(x,z)=>x+4096*z;
  let signature="[]";
  function register(mesh,tree=false){
    const matrices=mesh.instanceMatrix.array.slice();
    const colors=mesh.instanceColor?.array.slice();
    const hidden=new Uint8Array(mesh.count);
    batches.push({mesh,matrices,colors,hidden});
    // Preserve the original culling envelope even when an empty batch regrows.
    mesh.computeBoundingSphere();
    for(let i=0;i<mesh.count;i++){
      const k=i*16,x=matrices[k+12],y=matrices[k+13],z=matrices[k+14];
      const h=Math.hypot(matrices[k+4],matrices[k+5],matrices[k+6]);
      const r=tree?h*.29:Math.hypot(matrices[k],matrices[k+1],matrices[k+2]);
      const id=key(cell(x),cell(z));
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push({x,z,r,low:tree?y:y-r,high:y+(tree?h:r),hidden,i});
    }
  }
  function sync(works){
    const next=JSON.stringify(works.map(w=>[w.site,w.rev,w.x,w.z]));
    if(next===signature)return;
    for(const b of batches)b.hidden.fill(0);
    const obj=new T.Object3D(),box=new T.Box3();
    for(const w of works){
      const base=height(w.x,w.z);
      for(const p of w.parts){
        obj.position.set(w.x+p.at[0],base+p.at[1],w.z+p.at[2]);
        obj.rotation.fromArray(p.rot??[0,0,0]);
        obj.scale.fromArray(p.size);
        obj.updateMatrix();
        box.min.setScalar(-.5);box.max.setScalar(.5);box.applyMatrix4(obj.matrix);
        const {min,max}=box;
        const yaw=obj.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
        for(let a=cell(min.x-4);a<=cell(max.x+4);a++)for(let b=cell(min.z-4);b<=cell(max.z+4);b++){
          const items=cells.get(key(a,b));
          if(!items)continue;
          for(const item of items){
            const {x,z,r,low,high,hidden,i}=item;
            if(hidden[i]||low>max.y||high<min.y||x<min.x-r||x>max.x+r||z<min.z-r||z>max.z+r)continue;
            // Avoid clearing the entire bounding square of a diagonal road.
            if(!obj.rotation.x&&!obj.rotation.z){
              const dx=x-obj.position.x,dz=z-obj.position.z;
              if(Math.abs(dx*c-dz*s)>p.size[0]/2+r||Math.abs(dx*s+dz*c)>p.size[2]/2+r)continue;
            }
            hidden[i]=1;
          }
        }
      }
    }
    for(const {mesh,matrices,colors,hidden} of batches){
      let n=0;
      for(let i=0;i<hidden.length;i++)if(!hidden[i]){
        mesh.instanceMatrix.array.set(matrices.subarray(i*16,i*16+16),n*16);
        if(colors)mesh.instanceColor.array.set(colors.subarray(i*3,i*3+3),n*3);
        n++;
      }
      mesh.count=n;
      mesh.instanceMatrix.needsUpdate=true;
      if(colors)mesh.instanceColor.needsUpdate=true;
    }
    signature=next;
  }
  return {register,sync};
}
