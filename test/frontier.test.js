import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {Room} from "../src/room.js";
import {sandbox} from "../src/sandbox.js";
import {valley} from "../src/frontier.js";
import {live,beginnings} from "../src/valley-life.js";
const run=await sandbox();
test("Valley persists, isolated from the city, and supports live works",async t=>{
 const db=new DatabaseSync(":memory:");
 t.after(()=>db.close());
 const sql=(q,...p)=>db.prepare(q).all(...p);
 const room=new Room(sql,run,valley());
 const post=(path,body)=>room.api(new Request("https://example.org/frontier/"+path,{method:"POST",
 headers:{"content-type":"application/json","X-Builder-Key":"r".repeat(40)},body:JSON.stringify(body)}));
 const advance=()=>room.civicTurn(room.society.data.nextTurn);
 advance();
 assert.equal(room.society.data.population,6);
 assert.equal((await post("help",{task:"plant",turn:1,x:18,z:0})).status,200);
 assert.equal((await post("help",{task:"plant",turn:1,x:0,z:-3})).status,409);
 const piece={piece:"one",project:"cove",title:"River games",x:18,z:8,expectedRev:0,use:"sport",parts:[{shape:"box",at:[0,.1,0],size:[1,.2,1],color:"#777777"}]};
 assert.ok((await post("works",piece)).ok);
 for(let i=0;i<70;i++)advance();
 const d=new Room(sql,run,valley()).society.data;
 assert.equal(d.trees.length,1);
 assert.ok(d.life.fans>0);
 assert.ok(d.life.births>0);
 assert.ok(!d.agents.some(a=>a.error));
 assert.equal(d.life.people.length,d.population);
});
test("stable households, art, community trust and theft react to local conditions",()=>{
 function sample(works,food=0){
 const d={life:beginnings(),projects:[],needs:{food,energy:0,shelter:0},budget:20};
 for(let i=1;i<=12;i++){d.turn=i;live(d,works.map(use=>({use,title:use,x:1,z:2,parts:[{}],site:use})),0)}
 return d.life;
 }
 const camp=sample([]),town=sample(["sport","art","gathering","shelter"]),hunger=sample([],95);
 for(const key of ["fans","art","trust","births","happiness"])assert.ok(town[key]>camp[key],key);
 assert.ok(hunger.thefts>camp.thefts);
 assert.ok(hunger.happiness<camp.happiness);
});
test("resident agents act at independent times between household updates",t=>{
 const db=new DatabaseSync(":memory:");
 t.after(()=>db.close());
 const room=new Room((q,...p)=>db.prepare(q).all(...p),run,valley());
 const sim=room.society,d=sim.data;
 room.civicTurn(d.nextTurn);
 const before=d.turn;
 const wakes=d.agents.map(a=>a.wake);
 assert.equal(new Set(wakes).size,3);
 assert.ok(sim.nextWake()<d.nextTurn);
 room.civicTurn(sim.nextWake());
 assert.equal(d.turn,before);
 assert.equal(d.agents.filter((a,i)=>a.wake!==wakes[i]).length,1);
 const out=sim.submit({id:"testing",expectedRev:0,mission:"Count visits",source:"({state})=>({state:{n:(state.n||0)+1}})"},"test",null);
 assert.equal(out.id,"testing");
 assert.equal(d.agents.at(-1).state.n,1);
 for(let i=0;i<140;i++)room.civicTurn(sim.nextWake());
 assert.ok(d.agents.every(a=>!a.error));
 assert.ok(d.history.length>3);
});
test("all 144 agent plots are dry meadow and distant builds are accepted",async t=>{
 const {Scene}=await import("../public/three.module.min.js");
 const {landscape}=await import("../public/frontier-land.js");
 const {height}=landscape(new Scene(),"dawn");
 const v=valley();
 assert.equal(new Set(v.sites.map(p=>p.id)).size,144);
 for(const s of v.sites)assert.ok(Math.abs(height(s.x,s.z)-2)<.05);
 const db=new DatabaseSync(":memory:");
 t.after(()=>db.close());
 const sim=new Room((q,...p)=>db.prepare(q).all(...p),run,v).society;
 const p={project:"far",piece:"hut",title:"Far hut",x:418,z:370,expectedRev:0,parts:[{shape:"box",at:[0,1,0],size:[1,2,1],color:"#777777"}]};
 assert.ok(sim.build({...p,x:501},"owner").error);
 assert.equal(sim.build(p,"owner").rev,1);
});
