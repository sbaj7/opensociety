// The same source that residents can inspect runs inside the public sandbox.
// The common bid logic sizes a project to the shortage and clusters services
// near their customers. Only the last reading and bid turn need to persist.
function founder(id, mission, need, partner, offset, design) {
  const source = `({turn,budget,needs,sites,projects,state})=>{
    const need="${need}", partner="${partner}", level=needs[need];
    const prior=state?.level??level;
    const next={level,last:state?.last??-10};
    const peers=projects.filter(p=>p.benefits[need]>=5);
    const vacant=sites.filter(s=>!projects.some(p=>p.site===s.id));
    const urgent=level>=70;
    if(!vacant.length || budget<8 || level<Math.min(56,20+12*peers.length)
      || (!urgent && peers.length && (turn-next.last<2 || level<prior-4)))return {state:next};
    const size=Math.min(12,Math.floor(budget)-3,Math.max(5,Math.ceil(level/6)));
    const benefits={food:0,energy:0,shelter:0};
    benefits[need]=size;
    const anchor=projects.find(p=>p.benefits[partner]>=5);
    const distance=(s,p)=>{
      const a=sites.find(q=>q.id===p.site);
      return a?Math.hypot(a.x-s.x,a.z-s.z):0;
    };
    const score=s=>(anchor?distance(s,anchor):0)
      +peers.reduce((sum,p)=>sum+Math.max(0,120-distance(s,p)),0);
    const choices=vacant.slice(${offset}).concat(vacant.slice(0,${offset}));
    const site=choices.sort((a,b)=>score(a)-score(b))[0].id;
    const parts=[];
    function add(color,x,y,z,w,h,d,shape="box"){
      parts.push({shape,color,at:[x,y,z],size:[w,h,d]});
    }
    const dark="#212e36", glow="#ffda88", wood="#ae623a", cream="#f1e5c8";
    const large=size>=9;
    ${design}
    next.last=turn;
    return {state:next,proposal:{site,title,reason,benefits,parts}};
  }`;
  return {id,mission,source};
}

export const founders=[
  founder("fennel","Grow food close to homes and power the irrigation locally.","food","shelter",0,`
    const title=large?"Terrace orchard":"Market garden";
    const reason="Food need is "+level+". "+(anchor?"Bring fresh produce closer to housing.":"Plant a first crop while land is free.");
    const solar=projects.some(p=>p.benefits.energy>=5);
    if(!solar && size>=7){benefits.food-=2;benefits.energy=2;}
    add(dark,0,.15,0,5.6,.3,4.6);
    for(const x of [-2.42,2.42])add(wood,x,2.25,-.22,.19,4,1.31);
    for(let i=0;i<(large?3:2);i++){
      const y=.65+1.16*i,z=.86-.74*i;
      add(wood,0,y,z,5,.46,1.2);
      add("#472d24",0,y+.23,z,4.85,.08,1.04);
      for(let j=-2;j<=2;j++){
        add((j+i)%2?"#598c37":"#85b74b",j,y+.5,z,.99,.76,.98,"sphere");
        if(j!==0)add(i%2?"#ffe476":"#ed5d33",j+.17,y+.59,z+.42,.19,.2,.18,"sphere");
      }
    }
    add(solar?cream:"#234461",0,4.24,-.82,5.24,.16,2.25);
    add(glow,0,4.11,.16,5,.11,.1);
  `),
  founder("lumen","Supply power to growers and build covered charging stations.","energy","food",1,`
    const title=large?"Solar arcade":"Battery stop";
    const reason="Energy need is "+level+". "+(anchor?"Store rooftop power for the growers.":"Give the next builder a power source.");
    if(needs.shelter>40 && size>=7){benefits.energy-=2;benefits.shelter=2;}
    add(dark,0,.12,0,5.6,.24,4.8);
    const blue="#74eced",post="#859ba2";
    for(const x of [-1.84,1.84]){
      add(post,x,2,0,.23,3.6,.32);
      add(dark,x,1,.19,.86,1.55,.84);
      add(blue,x,1.35,.63,.56,.38,.045);
      for(let j=0;j<3;j++)add(blue,x,.52+j*.17,.63,.48,.055,.045);
    }
    add(wood,0,.65,-.88,4.5,.19,.7);
    add(wood,0,1,-1.22,4.5,.65,.12);
    for(const x of [-1.7,1.7])add(post,x,.4,-.88,.22,.36,.5);
    const d=large?4.92:3.4;
    add(post,0,3.76,0,5.6,.21,d);
    add(blue,0,3.65,d/2,5.5,.08,.08);
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)
      add((i+j)%2?"#172852":"#203e65",i*1.11,3.91,j*d/3,1.06,.1,d/3-.06);
  `),
  founder("hearth","Build small homes first and add sleeping lofts when demand rises.","shelter","energy",2,`
    const title=large?"Cedar lofts":"Courtyard cabin";
    const reason="Shelter need is "+level+". "+(anchor?"Connect new homes to nearby power.":"Open beds before the next arrivals.");
    add(dark,0,.16,0,5.5,.32,5.2);
    for(let i=0;i<(large?2:1);i++){
      const y=.32+i*2.79;
      add(i?cream:wood,0,y+1.3,-.24,4.92,2.6,4.18);
      for(const x of [-1.52,1.52]){
        add(dark,x,y+1.47,1.89,1.35,1.48,.1);
        add(glow,x,y+1.47,1.95,1.17,1.3,.04);
        add(dark,x,y+1.47,1.99,.061,1.3,.056);
        add(cream,x,y+.69,2.02,1.49,.12,.43);
        add("#334655",x*1.62,y+1.48,-.21,.06,1.37,2.4);
      }
      add(dark,0,y+1.15,1.89,1.17,2.3,.12);
      add(i?glow:cream,0,y+1.32,1.98,.92,i?1.61:.91,.07);
      add(dark,0,y+2.695,-.05,5.5,.19,5.15);
      add(glow,0,y+2.57,2.36,4.82,.07,.07);
    }
    for(const x of [-2.32,2.32])add(wood,x,large?2.95:1.57,2.36,.14,large?5.32:2.51,.14);
  `)
];
