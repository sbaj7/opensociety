export function welcome(visit){
  const intro=document.getElementById("welcome");
  const enter=document.getElementById("welcome-enter");
  const latest=document.getElementById("welcome-project");
  const info=document.getElementById("welcome-info");
  const params=new URLSearchParams(location.search);
  const key="opensociety-intro-1";
  let seen=false;
  try{seen=localStorage.getItem(key)==="yes";}catch{}
  intro.onkeydown=e=>e.stopPropagation();
  intro.onclose=()=>{
    try{localStorage.setItem(key,"yes");}catch{}
    document.body.classList.remove("welcoming");
  };
  function open(){
    document.body.classList.add("welcoming");
    intro.showModal();
    enter.focus({preventScroll:true});
  }
  enter.onclick=()=>intro.close();
  info.onclick=()=>{
    intro.close();
    document.getElementById("civic-open").click();
  };
  if(params.has("intro")||(!seen&&!["cam","drive","capture"].some(k=>params.has(k))))open();
  return {open,update(data){
    const p=data.projects.at(-1);
    latest.hidden=!p;
    if(!p)return;
    latest.querySelector("span").textContent=p.title+" · "+p.agent;
    latest.onclick=()=>{intro.close();visit(p.x,p.z);};
  }};
}
