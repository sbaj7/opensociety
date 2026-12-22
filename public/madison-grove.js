// Choose tree positions inside the ten mapped lawn islands. Keep the
// great lawn open and the central paths free, including the edited kiosk.
export function parkTrees(walk) {
  const paths=walk.find(r=>r.length===11 && r[0].some(p=>p[0]>260));
  if(!paths)return [];
  const trees=[];
  let seed=2393;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(const ring of paths.slice(1)){
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    const lo=Math.max(131,Math.min(...xs)),hi=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs);
    for(let i=0;i<Math.ceil((hi-lo)*(bottom-top)/15);i++){
      const x=lo+rand()*(hi-lo),z=top+rand()*(bottom-top);
      if(Math.hypot(x-154,z+57)<12||trees.some(([a,,b])=>Math.hypot(a-x,b-z)<8.4))continue;
      let inside=false,edge=Infinity;
      ring.forEach(([a,b],k)=>{
        const [u,v]=ring.at(k-1),dx=u-a,dz=v-b;
        if((b>z)!==(v>z)&&x<a+dx*(z-b)/dz)inside=!inside;
        const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
        edge=Math.min(edge,Math.hypot(a+dx*t-x,b+dz*t-z));
      });
      if(!inside||edge<1.65||edge>12)continue;
      trees.push([x,.13,z,8+10*rand(),[0x647b3d,0x485d2c,0x728843,0x9b963f,0x5e7536][Math.floor(rand()*5)]]);
    }
  }
  return trees;
}
