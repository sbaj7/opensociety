const names="Mira Orin Tala Ren Ivo Aya Jun Nia Sol Rue Paz Eno Asa Lin Uma Rio".split(" ");
const resident=(id,born)=>({id,name:names[id%16]+(id>=16?" "+(1+Math.floor(id/16)):""),born,happiness:55,activity:"Gathering supplies"});
export function beginnings(){
  return {people:Array.from({length:6},(_,i)=>resident(i,-20)),nextId:6,
    happiness:55,trust:55,births:0,thefts:0,art:0,fans:0,events:[],prosperity:0,tension:0};
}
const clamp=n=>Math.min(100,Math.max(0,Math.round(n)));
export function live(d,works,mature){
  const s=d.life,t=d.turn;
  const record=(text,place)=>s.events.unshift({text,turn:t,x:place?.x,z:place?.z});
  const venues=works.filter(w=>w.parts.length&&Math.hypot(w.x,w.z)<=40);
  const find=use=>venues.find(w=>w.use===use);
  const hall=find("gathering"),field=find("sport"),studio=find("art");
  for(const k of ["food","energy","shelter"])if(find(k))d.needs[k]=Math.max(0,d.needs[k]-3);
  const homes=d.projects.filter(p=>p.benefits.shelter>=5);
  const beds=6+homes.length*7+(find("shelter")?6:0);
  const shortage=Math.max(...Object.values(d.needs));
  const crowded=Math.max(0,s.people.length-beds);
  const hearth=d.projects.find(p=>p.benefits.energy>=5);
  const green=Math.min(8,mature*2);
  const comfort=70-shortage*.65+green+(hall?9:0)+(hearth?4:0)-crowded*5+(s.trust-50)*.22;
  for(const p of s.people){
    const free=shortage<50&&t-p.born>=3;
    const match=free&&field&&(p.id+t)%3===0;
    const art=free&&!match&&(studio||hearth)&&(p.id+t)%(studio?4:11)===0;
    p.activity=match?"Watching games at "+field.title:art?"Making art at "+(studio||hearth).title:
      free&&hall&&p.id%2?"Meeting neighbors at "+hall.title:t-p.born<3?"At home with family":
      shortage>=50?"Working on "+Object.keys(d.needs).find(k=>d.needs[k]===shortage):
      ["Tending crops","Repairing roofs","Carrying water"][p.id%3];
    if(match){
      p.games=(p.team===field.site?p.games:0)+1;
      p.team=field.site;
      if(p.games===2)record(p.name+" became a regular at "+field.title+" after two matches.",field);
    }
    p.happiness=clamp(.72*p.happiness+.28*(comfort+(match||art?12:0)+(p.id%7-3)*2));
  }
  s.fans=s.people.filter(p=>p.games>=2).length;
  const artist=s.people.find(p=>p.activity.startsWith("Making art"));
  if(artist&&t%(studio?3:8)===0){
    s.art++;
    record(artist.name+" "+["carved a river bird","painted the first harvest","composed a work song"][s.art%3]+" at "+(studio||hearth).title+".",(studio||hearth));
  }
  s.happiness=Math.round(s.people.reduce((a,p)=>a+p.happiness,0)/s.people.length);
  s.tension=Math.max(0,s.tension+(shortage>70||crowded>=3?22: -12)+(s.happiness<35?12:0)-(hall?8:0));
  if(s.tension>=100){
    s.tension-=100;s.thefts++;s.trust=clamp(s.trust-10);
    d.budget=Math.max(0,d.budget-3);
    record((crowded>=3?"Overcrowding":"Shortages")+" strained the camp. Three bundles went missing from storage.");
  }else if(s.happiness>=56&&t%(hall?4:9)===0){
    s.trust=clamp(s.trust+2);
    d.budget=Math.min(64,d.budget+2);
    record(s.people[t%s.people.length].name+" organized a work party"+(hall?" at "+hall.title:"")+". Neighbors donated two bundles.",hall);
  }
  s.prosperity=s.happiness>=58&&shortage<=40&&beds>s.people.length?s.prosperity+1:0;
  if(s.prosperity>=5){
    const baby=resident(s.nextId++,t);
    s.people.push(baby);s.births++;s.prosperity=0;
    record(baby.name+" was born after five settled turns with spare beds and supplies.",homes[0]||find("shelter"));
  }else if(shortage>88&&t%5===0&&s.people.length>3){
    const leaving=s.people.splice(Math.floor(s.people.length/2),1)[0];
    record(leaving.name+" left the valley in search of supplies.");
  }
  s.beds=beds;s.events=s.events.slice(0,32);d.population=s.people.length;
}
