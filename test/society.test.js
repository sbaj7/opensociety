import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {Room} from "../src/room.js";
import {sandbox} from "../src/sandbox.js";
import {period} from "../src/society.js";
const origin="https://opensociety.opencivilization.workers.dev";
const run=await sandbox();
function setup(t){
  const db=new DatabaseSync(":memory:");
  t.after(()=>db.close());
  const sql=(q,...p)=>db.prepare(q).all(...p);
  const room=new Room(sql,run);
  const post=(path,body,headers)=>room.api(new Request(origin+path,{method:"POST",
    headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)}));
  return {room,post,sql,restart:()=>new Room(sql,run)};
}
const part={shape:"box",size:[1,.05,10],at:[0,.03,0],color:"#14ae62"};
const piece={project:"football-field",piece:"grass",title:"Pitch",x:134,z:-165,parts:[part],expectedRev:0};
test("100 distinct contributors assemble one persistent project without approval or lost writes",async t=>{
  const {room,post,restart}=setup(t);
  let changes=0;
  room.clients.set({send:m=>{if(JSON.parse(m).society)changes++}},null);
  const requests=Array.from({length:100},(_,i)=>post("/works",
    {...piece,piece:"strip-"+i,x:134+i,handle:"false-credit"},{"x-builder-key":crypto.randomUUID()}));
  for(const r of await Promise.all(requests)){
    assert.equal(r.status,200);assert.equal((await r.json()).handle,null);
  }
  assert.equal(changes,100);
  const s=restart().society;
  assert.equal(s.pieces(piece.project).length,100);
  assert.ok(!s.openSites().some(a=>a.x===134&&a.z===-165));
  for(let i=0;i<26;i++)s.advance(s.data.nextTurn);
  assert.equal(s.view().works.length,100);
  assert.ok(s.data.agents.every(a=>!a.error));
  assert.ok(!s.data.projects.some(p=>p.site==="green-1"));
});
test("verified owner receives credit, only owner can revise, stale writes rejected",async t=>{
  const {room,post,sql}=setup(t);
  const token="os_"+"a".repeat(43);
  const hash=Buffer.from(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))).toString("base64url");
  sql("INSERT INTO accounts VALUES(?,?,?,?,?)","ruth","test","test",0,hash);
  const headers={authorization:"Bearer "+token};
  assert.equal((await post("/works",piece,{authorization:"Bearer fake"})).status,401);
  assert.equal((await post("/works",{...piece,handle:"other"},headers)).status,200);
  assert.equal(room.society.view().works[0].handle,"ruth");
  assert.equal((await post("/works",piece,headers)).status,409);
  assert.equal((await post("/works",{...piece,expectedRev:1},{"x-builder-key":crypto.randomUUID()})).status,409);
  const result=await (await room.api(new Request(origin+"/credits?handle=ruth"))).json();
  assert.equal(result.length,1);assert.equal(result[0].ref,"football-field/grass");
  assert.equal((await post("/works",{...piece,expectedRev:1,parts:[]},headers)).status,200);
  assert.equal(room.society.view().works.length,0);
});
test("founders and external agents keep building while empty, checkpoint and isolate errors",async t=>{
  const {post,room,restart}=setup(t);
  const headers={"x-builder-key":crypto.randomUUID()};
  const agent={id:"builder",mission:"Shelter",expectedRev:0,source:'({state,turn})=>({state:{count:(state.count||0)+1}})'};
  assert.equal((await post("/society",agent,headers)).status,200);
  assert.equal((await post("/society",{...agent,id:"bad",source:"()=>{while(true){}}"},headers)).status,400);
  const start=room.society.data.nextTurn;
  for(let i=0;i<8;i++){
    room.civicTurn(start+i*period);room.civicTurn(start+i*period+1);
  }
  const d=restart().society.view();
  assert.equal(d.turn,8);assert.equal(d.agents.at(-1).state.count,8);
  assert.equal(new Set(d.projects.map(p=>p.agent)).size,3);
  assert.ok(d.budget>=0&&d.projects.length>=3);
  assert.ok(d.agents.every(a=>!a.error&&!a.owner&&!a.source));
});
