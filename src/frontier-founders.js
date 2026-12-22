// Settlers submit their own building plans through the same sandbox as visitors.
// Vacant plots near a partner are useful. Repeating a trade on adjacent plots
// leaves the far side of the village unserved, so spread later workshops out.
function settler(id,mission,need,partner,design){
  const source=`({turn,population,sites,projects,needs,budget,state})=>{
    const need="${need}",level=needs[need],next={last:state?.last??-5,level};
    const own=projects.filter(p=>p.benefits[need]>=5);
    const free=sites.filter(s=>!projects.some(p=>p.site===s.id));
    if(!free.length||budget<8||level<Math.min(48,15+own.length*10)||
      (level<65&&own.length&&(turn-next.last<2||level<state?.level-4)))return {state:next};
    const anchor=projects.find(p=>p.benefits["${partner}"]>=5);
    const here=p=>sites.find(s=>s.id===p?.site);
    const near=here(anchor)||sites[0];
    const score=s=>Math.hypot(s.x-near.x,s.z-near.z)+own.reduce((n,p)=>{
      const a=here(p);
      return a?n+Math.max(0,42-Math.hypot(s.x-a.x,s.z-a.z)):n;
    },0);
    let site=free[0].id,best=Infinity;
    for(const s of free){const value=score(s);if(value<best){site=s.id;best=value}}
    const supply=Math.min(12,Math.floor(budget)-3,Math.max(6,Math.ceil(level/6)));
    const benefits={food:0,energy:0,shelter:0};
    benefits[need]=supply;
    const parts=[],grown=population>=12,rich=population>=24,side=turn%2?1:-1;
    function put(color,x,y,z,w,h,d,shape="box"){
      parts.push({shape,color,at:[x,y,z],size:[w,h,d]});
    }
    const oak="#75432a",bark="#4c3224",straw="#d2a354",ash="#776b5e",earth="#755037";
    ${design}
    next.last=turn;
    return {state:next,proposal:{site,title,reason,benefits,parts}};
  }`;
  return {id,mission,source};
}

export const founders=[
  settler("mira","Sow the first seeds near camp. Save fruit and grain for lean seasons.","food","shelter",`
    const grain=(turn+own.length)%3===0;
    const title=rich?"Orchard and kitchen garden":grain?"Millet patch":grown?"Squash terraces":"First garden";
    const reason=anchor?"Keep fresh food within a short walk of the huts.":"Plant while we still have seed to spare.";
    const rows=grown?4:3;
    put("#987044",0,.05,0,5.7,.1,5.55);
    for(let i=0;i<rows;i++){
      const x=(i-(rows-1)/2)*1.23;
      put(earth,x,.16,0,1.03,.18,4.72);
      for(let j=0;j<5;j++){
        const z=(j-2)*.89,H=(grain?.88:.43)+.19*Math.sin(4*j+turn+i);
        put(grain?(i%2?straw:"#bf8735"):(j%2?"#68832f":"#49662a"),x,.23+H/2,z,.85,H,.81,grain?"cylinder":"sphere");
        if(j===1||j===3)put(grain?"#f5cd6a":"#e7882c",x+side*.28,.26+H*.7,z+.12,.32,.29,.3,"sphere");
      }
    }
    for(const z of [-2.49,2.49])put(oak,0,.23,z,5.3,.23,.19);
    if(rich){
      put(bark,2.38,1.28,-2.27,.24,2.44,.24,"cylinder");
      put("#46672a",2,2.48,-1.97,1.95,1.74,1.95,"sphere");
      put("#729339",2.27,3.19,-2.14,1.41,1.09,1.56,"sphere");
      put("#cc4824",1.73,2.33,-1.06,.27,.26,.26,"sphere");
    }
  `),
  settler("orin","Gather fallen wood, shelter the embers and keep the cooking fire alive.","energy","food",`
    const title=rich?"Kiln and wood yard":grown?"Communal cookfire":"Stone hearth";
    const reason=anchor?"The harvest needs a cooking fire. Stack dry wood beside it.":"A bank of hot coals will keep us warm through the night.";
    if(anchor&&needs.food>35&&supply>=7){benefits.energy-=2;benefits.food=2;}
    put(earth,0,.044,0,5.56,.088,5.56,"cylinder");
    put("#302622",0,.1,0,2.55,.14,2.55,"cylinder");
    for(let i=0;i<11;i++){
      const a=i*6.2832/11;
      put(i%2?ash:"#9f9588",1.13*Math.cos(a),.30,1.13*Math.sin(a),.69,.49+.08*Math.sin(turn+i),.66,"sphere");
    }
    for(const s of [-1,1]){
      put(bark,s*.31,.25,0,.25,.23,1.52);
      put(oak,0,.44,s*.32,1.49,.21,.24);
      put("#eb511e",s*.28,.69,.02,.61,.97,.61,"sphere");
      put("#ffaf27",s*.18,.67,s*.33,.36,.78,.41,"sphere");
      put(oak,s*1.94,.3,.11,.46,.52,2.36);
    }
    put("#ffd760",0,.92,0,.45,1.16+.27*Math.sin(turn),.52,"sphere");
    for(let i=0;i<(grown?6:3);i++)
      put(i%2?oak:bark,side*(i%3-1)*.82,.23+Math.floor(i/3)*.31,-2.17,.79,.32,.62);
    if(grown){
      for(const x of [-1.48,1.48])put(bark,x,1.17,0,.12,2.31,.12,"cylinder");
      put(bark,0,2.27,0,3.15,.13,.15);
      put("#493b32",0,1.78,0,.11,.91,.11);
      put("#382823",0,1.49,0,.87,.55,.87,"cylinder");
    }
    if(rich)for(let i=0;i<4;i++)put("#a14f31",side*1.82,.31+i*.44,-1.94,1.22-i*.16,.44,1.22-i*.16,"cylinder");
  `),
  settler("tala","Raise timber frames and thatch a dry roof for every household.","shelter","energy",`
    const title=rich?"Oak longhouse":grown?"Family lodge":"Reed roof hut";
    const reason=anchor?"Keep sleepers near the warmth of the hearth.":"We need a dry place to sleep before the rains come.";
    const w=grown?4.43:3.65,d=rich?4.33:3.63,H=grown?2.64:2.21;
    put(ash,0,.16,0,w+.19,.32,d+.19);
    put(turn%3?"#bb8856":"#d5b27d",0,H/2+.14,0,w,H-.28,d);
    for(const s of [-1,1]){
      for(const z of [-1,1])put(bark,s*w/2,H/2,z*d/2,.2,H,.21);
      put(oak,s*.61,1.11,d/2+.06,.17,1.93,.21);
      put(bark,0,H-.1,s*d/2,w+.32,.2,.2);
      put(bark,s*w/2,1.32,0,.1,.89,1.08);
      put("#e7a856",s*(w/2+.07),1.32,0,.05,.67,.83);
      put(oak,s*(w/2+.11),1.32,0,.09,.79,.09);
    }
    put("#34261c",0,1.13,d/2+.04,1.1,1.75,.12);
    put(oak,0,2.02,d/2+.14,1.65,.2,.23);
    put(ash,0,.11,d/2+.32,1.57,.22,.57);
    for(let i=0;i<12;i++){
      const width=(w+.84)*(12-i)/12;
      put(i%3===0?"#b18742":turn%2?straw:"#ad7942",0,H+.072+i*.144,0,width,.161,d+.72);
    }
    put(bark,0,H+1.78,0,.26,.19,d+.94);
    if(grown)put(ash,side*1.34,H+.88,-1.25,.65,1.95,.64);
    if(rich){
      put(bark,side*1.34,H+1.91,-1.25,.83,.16,.86);
      put(earth,-side*1.71,.57,d/2+.34,.63,.89,.62,"cylinder");
    }
  `)
];
