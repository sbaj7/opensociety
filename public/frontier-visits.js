// A project can span several builders and origins. Bound every piece by its
// server-computed radius, including any offsets in its local geometry.
export function destinations(works){
  const groups=new Map();
  for(const w of works){
    if(!/^[a-z][a-z0-9-]{0,39}$/.test(w.project)||typeof w.project!=="string"||
       ![w.x,w.z,w.radius].every(Number.isFinite)||w.radius<0)continue;
    if(!groups.has(w.project))groups.set(w.project,[]);
    groups.get(w.project).push(w);
  }
  const result=new Map();
  for(const [project,pieces] of groups){
    const mid=k=>(Math.min(...pieces.map(p=>p[k]-p.radius))+Math.max(...pieces.map(p=>p[k]+p.radius)))/2;
    const x=mid("x"),z=mid("z");
    const radius=Math.max(...pieces.map(p=>Math.hypot(p.x-x,p.z-z)+p.radius));
    const credits=[...new Set(pieces.map(p=>p.handle?"@"+p.handle:"Guest"))];
    const title=pieces.length===1?pieces[0].title:project.replaceAll("-"," ");
    result.set(project,{project,x,z,radius,title,credits,pieces});
  }
  return result;
}
export function fitDistance(radius,fov,aspect){
  const vertical=fov*Math.PI/360;
  const half=Math.min(vertical,Math.atan(Math.tan(vertical)*aspect));
  return Math.min(640,Math.max(15,(radius+2)*1.12/Math.sin(half)));
}
