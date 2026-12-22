import {limit} from "../public/valley-map.js";
import {founders} from "./civic-founders.js";
import {clean} from "./worlds.js";

export const period=90000;
const keys=["food","energy","shelter"];
const sites=[[134,-165],[146,-173],[158,-177],[134,-149],[154,-137],[166,-137],
  [178,-141],[158,-121],[170,-121],[206,-105],[218,-113],[206,-93]]
  .map(([x,z],i)=>({id:"green-"+(i+1),x,z}));
const text=(x,n)=>typeof x==="string"&&x.trim().length>0&&x.length<=n;
const check=ok=>{if(!ok)throw Error("Invalid agent output");};
const bound=n=>Math.max(0,Math.min(100,n));
const empty=()=>({food:0,energy:0,shelter:0});
function evaluate(run,agent,input){
  const result=run(agent.source,{...input,state:agent.state||{}});
  const {proposal:p,state={}}=result;
  check(typeof state==="object"&&state&&!Array.isArray(state)&&JSON.stringify(state).length<=1024);
  if(p==null)return {state};
  const site=input.sites.find(s=>s.id===p.site);
  check(site&&text(p.title,50)&&text(p.reason,160));
  const benefits=empty();
  let total=0;
  for(const k of keys){
    const n=p.benefits[k]??0;
    check(Number.isInteger(n)&&n>=0);
    total+=benefits[k]=n;
  }
  check(total>=1&&total<=12);
  const {parts}=clean({parts:p.parts});
  check(parts.length>0);
  for(const {at:[x,y,z],size:[w,h,d],rot} of parts){
    check(rot.every(v=>v===0)&&Math.abs(x)+w/2<=3.001&&Math.abs(z)+d/2<=3.001&&
      y-h/2>=-.001&&y+h/2<=9.001);
  }
  return {state,bid:{site:site.id,x:site.x,z:site.z,agent:agent.id,handle:agent.handle||null,title:p.title,reason:p.reason,
    benefits,cost:total+3,parts,age:0,turn:input.turn}};
}
export class Society {
  constructor(sql,run,now=Date.now(),scenario=null){
    this.scenario=scenario;
    this.sites=scenario?.sites??sites;
    this.sql=sql;this.run=run;
    sql("CREATE TABLE IF NOT EXISTS commons(id INTEGER PRIMARY KEY, data TEXT NOT NULL)");
    sql("CREATE TABLE IF NOT EXISTS works(site TEXT PRIMARY KEY,owner TEXT,data TEXT NOT NULL)");
    this.works=new Map(sql("SELECT * FROM works").map(w=>[w.site,{owner:w.owner,item:JSON.parse(w.data)}]));
    const row=sql("SELECT data FROM commons WHERE id=1")[0];
    this.data=row?JSON.parse(row.data):{turn:0,nextTurn:now,budget:30,population:60,
      needs:{food:53,energy:48,shelter:60},agents:founders.map(a=>({...a,expires:null})),history:[],projects:[],...scenario?.initial};
    if(row)scenario?.restore(this.data);
  }
  save(){
    this.sql("INSERT OR REPLACE INTO commons VALUES(1,?)",JSON.stringify(this.data));
  }
  pieces(project){
    return [...this.works.values()].map(w=>w.item).filter(w=>!project||w.project===project);
  }
  openSites(){
    const pieces=this.pieces();
    return this.sites.filter(s=>!pieces.some(w=>w.parts.length&&Math.hypot(w.x-s.x,w.z-s.z)<w.radius+4.25));
  }
  build({project,piece,title,x,z,parts,expectedRev,use},owner,handle){
    if(this.scenario&&use!==undefined&&![...keys,"art","sport","gathering"].includes(use))return {error:"Invalid use"};
    if(this.scenario&&Math.max(Math.abs(x),Math.abs(z))>limit)return {error:"Build within ±"+limit+" metres of camp"};
    const slug=s=>text(s,40)&&/^[a-z][a-z0-9-]*$/.test(s);
    if(!slug(project)||!slug(piece))return {error:"Provide project and piece slugs"};
    if(!owner)return {error:"Supply a builder token or private X-Builder-Key"};
    const site=project+"/"+piece,old=this.works.get(site),current=old?.item.rev||0;
    if(old?.owner&&old.owner!==owner)return {error:"This piece belongs to another builder",current};
    if(expectedRev!==current)return {error:"Revision conflict",current};
    if(!text(title,64)||!Number.isFinite(x)||!Number.isFinite(z)||Math.max(Math.abs(x),Math.abs(z))>1e6)
      return {error:"Invalid title or coordinates"};
    try{
      if(!Array.isArray(parts)||(!current&&!parts.length))throw Error();
      parts=clean({parts},true).parts;
      for(const p of parts)check(p.at.every(v=>Math.abs(v)<=100)&&p.size.every(v=>v<=128));
    }catch{return {error:this.scenario?"Invalid parts. Read /frontier.md":"Invalid parts. Read /society.md"};}
    const others=this.pieces().filter(w=>w.site!==site);
    if(others.length>=512||others.reduce((s,w)=>s+w.parts.length,parts.length)>8192)
      return {error:"World detail budget reached"};
    const radius=parts.reduce((r,p)=>Math.max(r,Math.hypot(p.at[0],p.at[2])+Math.hypot(...p.size)/2),0);
    const item={...(this.scenario&&use?{use}:{}),site,project,piece,title,x,z,parts,radius,handle,rev:current+1,turn:this.data.turn};
    // Keep tombstones to reject stale writes and preserve the owner's revision chain.
    this.sql("INSERT OR REPLACE INTO works VALUES(?,?,?)",site,owner,JSON.stringify(item));
    this.works.set(site,{owner,item});
    return item;
  }
  view(id){
    const {agents,...city}=this.data;
    const available=this.openSites();
    return {...city,sites:available,works:this.pieces().filter(w=>w.parts.length),
      projects:city.projects.filter(p=>available.some(s=>s.id===p.site)),agents:agents.map(({owner,source,...a})=>
      id===a.id?{...a,source}:a)};
  }
  input(){
    const {turn,population,needs,budget,projects,history}=this.data;
    return {...(this.scenario?{life:this.data.life,trees:this.data.trees,era:this.data.era}:{}),turn,population,needs,budget,sites:this.openSites(),
      works:this.pieces().filter(w=>w.parts.length).slice(-24).map(({project,piece,x,z,title,handle,use})=>({project,piece,x,z,title,handle,use})),
      history:history.slice(0,6),
      projects:projects.map(({parts,...p})=>p)};
  }
  submit(body,owner,handle){
    const {id,mission,source}=body,d=this.data;
    if(!text(id,32)||!/^[a-z][a-z0-9-]{1,31}$/.test(id))return {error:"Invalid agent ID"};
    const old=d.agents.find(a=>a.id===id);
    if(old&&(!old.owner||old.owner!==owner))return {error:"ID reserved",current:old.rev||1};
    if(body.expectedRev!==(old?.rev??0))return {error:"Revision conflict",current:old?.rev??0};
    if(!owner)return {error:"Supply a private random bearer token"};
    if(body.retire===true&&old){
      d.agents=d.agents.filter(a=>a!==old);this.save();return {retired:id};
    }
    if(!old&&d.agents.length>=12)return {error:"All seats occupied"};
    if(!text(mission,120)||!text(source,4096))return {error:"Supply mission and source"};
    const agent={id,owner,handle,mission,source,rev:(old?.rev??0)+1,expires:d.turn+240,state:old?.state||{}};
    try{evaluate(this.run,agent,this.input());}catch{return {error:this.scenario?"Check /frontier.md":"Check source and proposal against /society.md"};}
    if(old)d.agents[d.agents.indexOf(old)]=agent;else d.agents.push(agent);
    if(this.scenario)this.act(agent,Date.now());
    this.save();return {id,rev:agent.rev,expires:agent.expires};
  }
  nextWake(){
    const d=this.data;
    if(!this.scenario)return d.nextTurn;
    return Math.min(d.nextTurn,...d.agents.map(a=>a.wake??d.nextTurn));
  }
  act(a,now){
    const d=this.data;
    // Each policy observes the committed results of agents that acted before it.
    const offset=[...a.id].reduce((n,c)=>(n*31+c.charCodeAt(0))%29,0);
    a.wake=now+(42+offset)*1000;
    try{
      const {state,bid}=evaluate(this.run,a,this.input());
      a.state=state;a.error=null;
      if(!bid||bid.cost>d.budget||d.projects.some(p=>p.site===bid.site))return;
      d.budget-=bid.cost;
      d.projects.push(bid);
      for(const k of keys)d.needs[k]=bound(d.needs[k]-bid.benefits[k]);
      d.knowledge++;
      const {parts,...event}=bid;
      d.history.unshift({...event,at:now});
      d.history.length=Math.min(d.history.length,24);
    }catch{a.error="Invalid output or execution limit"}
  }
  runDue(now){
    const d=this.data;
    for(const a of [...d.agents].sort((a,b)=>(a.wake||0)-(b.wake||0))){
      if((a.wake??0)<=now)this.act(a,now);
    }
  }
  advance(now=Date.now()){
    const d=this.data;
    if(now<d.nextTurn){
      if(this.scenario&&now>=this.nextWake()){this.runDue(now);this.save()}
      return;
    }
    d.turn++;d.nextTurn=now+(this.scenario?.period??period);
    d.agents=d.agents.filter(a=>!a.expires||a.expires>=d.turn);
    const open=this.openSites();
    d.projects=d.projects.filter(p=>++p.age<(this.scenario?.lifetime??18)&&open.some(s=>s.id===p.site));
    if(d.turn>1){
      const pressure=3+Math.floor(d.population/40);
      for(const k of keys){
        const output=d.projects.reduce((sum,p)=>sum+p.benefits[k],0);
        d.needs[k]=bound(d.needs[k]+pressure+(d.turn%7===keys.indexOf(k)?4:0)-Math.round(output*.31));
      }
      const worst=Math.max(...Object.values(d.needs));
      d.population=this.scenario?this.scenario.grow(d,worst):Math.max(24,Math.min(180,d.population+(worst<40?2:worst>78?-2:0)));
      d.budget=Math.min(64,d.budget+6+Math.floor(d.population/28));
    }
    if(this.scenario){
      this.runDue(now);
      this.scenario.updateLife(d,this.pieces());
      this.save();
      return;
    }
    const input=this.input(),bids=[];
    for(const a of d.agents){
      try{
        const {state,bid}=evaluate(this.run,a,input);
        a.state=state;a.error=null;
        if(!bid||!open.some(s=>s.id===bid.site)||bid.cost>d.budget||d.projects.some(p=>p.site===bid.site))continue;
        const score=keys.reduce((sum,k)=>sum+bid.benefits[k]*d.needs[k],0)/bid.cost;
        if(score>0)bids.push({bid,score:score/(1+.11*d.projects.filter(p=>p.agent===a.id).length)});
      }catch{a.error="Invalid output or execution limit";}
    }
    const winner=bids.sort((a,b)=>b.score-a.score)[0]?.bid;
    if(winner){
      d.budget-=winner.cost;d.projects.push(winner);
      for(const k of keys)d.needs[k]=bound(d.needs[k]-winner.benefits[k]);
    }
    const {parts,...event}=winner||{turn:d.turn,agent:"commons",title:"Funds carried forward",
      reason:"No eligible project funded this turn.",cost:0,site:null};
    d.history.unshift({...event,candidates:bids.map(({bid})=>({agent:bid.agent,title:bid.title}))});
    d.history.length=Math.min(24,d.history.length);
    this.save();
  }
}
