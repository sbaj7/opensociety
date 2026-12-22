// Horizontal units are metres. Keep the original twelve site ids stable.
export const limit=500;
export const centers=[[0,0],[58,-14],[35,64],[13,-82],[-100,46],[-147,-118],[206,94],[350,-280],[-350,310],[170,372],[-392,-300],[418,370]];
const offsets=[[0,-3],[-9,-5],[8,-6],[2,6],[-8,5],[12,4],[-10,14],[0,14],[11,13],[-10,-14],[0,-14],[10,-14]];
export const plots=centers.flatMap(([u,v],j)=>offsets.map(([x,z],i)=>({x:x+u,z:z+v,id:"vale-"+(j*12+i+1)})));
export const clearance=(x,z)=>centers.reduce((min,[u,v])=>Math.min(min,Math.max(u-16-x,x-u-21,Math.abs(z-v)-19)),Infinity);
