import {beginnings,live} from "./valley-life.js";
import {founders} from "./frontier-founders.js";
export function valley(){
  const sites=[[0,-3],[-9,-5],[8,-6],[2,6],[-8,5],[12,4],[-10,14],[0,14],[11,13],[-10,-14],[0,-14],[10,-14]]
    .map(([x,z],i)=>({x,z,id:"vale-"+(i+1)}));
  return {
    sites,period:60000,lifetime:32,
    initial:{population:6,budget:26,needs:{food:62,energy:44,shelter:78},agents:founders.map(a=>({...a,expires:null})),
      life:beginnings(),trees:[],knowledge:0,era:"First camp",peak:6},
    grow(d){
      return d.population;
    },
    afterTurn(d,winner,works){
      const mature=d.trees.filter(t=>d.turn-t.turn>=3).length;
      d.needs.food=Math.max(0,d.needs.food-Math.min(3,Math.ceil(mature/5)));
      live(d,works,mature);
      d.peak=Math.max(d.peak,d.population);
      if(winner)d.knowledge+=1;
      if(d.projects.length>=3&&Math.max(...Object.values(d.needs))<50)d.knowledge+=.25;
      d.era=d.knowledge>=40?"River town":d.knowledge>=15?"Village":d.knowledge>=4?"Homestead":"First camp";
    },
    help(society,{task,x,z,turn},handle){
      const d=society.data;
      if(turn!==d.turn||task!=="plant"||![x,z].every(Number.isFinite))return {error:"Try again this turn."};
      if(x< -15||x>20||Math.abs(z)>18)return {error:"Plant on the flat meadow near camp."};
      if(sites.some(s=>Math.max(Math.abs(x-s.x),Math.abs(z-s.z))<3.72)||
        society.pieces().some(p=>p.parts.length&&Math.hypot(x-p.x,z-p.z)<p.radius+1))
        return {error:"Leave room for buildings. Try the edge of the meadow."};
      if(d.trees.some(t=>Math.hypot(x-t.x,z-t.z)<2.7))return {error:"Give the tree more space."};
      if(d.trees.filter(t=>t.turn===turn).length>=4||d.trees.length>=36)return {error:"The grove has enough trees for now."};
      d.trees.push({x,z,turn,handle});
      society.save();
      return {turn,x,z};
    }
  };
}
