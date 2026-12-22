import * as T from "./three.module.min.js";

// Local +Z looks out of the hatch, +X runs right along the counter.
// Keep these origins and rotations aligned with LINES in plaza.js.
const stands = [
  [53.2,-14.8,6.2,4.3,2.8,-.1],
  [74,-111.6,3.2,2.5,2.7,-.12],
];
const steel=0x292625, oak=0xa3653d, cream=0xf3debb;

// One shared material for the folded panels. Weathering follows the vertical
// runoff beneath joints; avoid expensive texture uploads on startup.
function cladding() {
  const material = new T.MeshStandardMaterial({roughness:.78,metalness:.26});
  material.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec3 metalP;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nmetalP=(instanceMatrix*vec4(position,1.)).xyz;");
    shader.fragmentShader = `
      varying vec3 metalP;
      float patina(vec2 p) {
        vec3 h=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float stain(vec2 p) {
        vec2 i=floor(p), f=smoothstep(vec2(0.),vec2(1.),fract(p));
        return mix(mix(patina(i),patina(i+vec2(1.,0.)),f.x),
          mix(patina(i+vec2(0.,1.)),patina(i+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec2 sheet=vec2(metalP.x+metalP.z,metalP.y);
      float rust=stain(sheet*vec2(25.,1.1))*.4+stain(sheet*5.)*.42+stain(sheet*64.)*.18;
      diffuseColor.rgb*=vec3(.59,.53,.48)+rust*vec3(.84,.98,1.03);
      diffuseColor.rgb*=.57+.43*smoothstep(.02,.36,sheet.y);
    `);
  };
  return material;
}

function lettering(small,menu) {
  const mat = new T.MeshBasicMaterial({color:menu?0x192521:0x332419});
  if(typeof document==="undefined")return mat;
  const canvas=document.createElement("canvas");
  canvas.width=menu?512:1024;
  canvas.height=menu?768:128;
  const g=canvas.getContext("2d");
  g.fillStyle=small?"#1f3733":"#2b211c";
  g.fillRect(0,0,canvas.width,canvas.height);
  g.strokeStyle="#d9ad63";g.lineWidth=3;
  g.strokeRect(10,10,canvas.width-20,canvas.height-20);
  function label(text,x,y,size,align="center",color="#fff0cb") {
    g.fillStyle=color;
    g.font="bold "+size+"px Helvetica, Arial, sans-serif";
    g.textAlign=align;
    g.fillText(text,x,y);
  }
  if(menu) {
    label(small?"CAFFÈ":"ESPRESSO",256,96,56);
    const items=small?["Espresso","Americano","Cappuccino","Affogato","Cornetto","Biscotti"]:["Drip coffee","Cold brew","Flat white","Mocha","Bagel","Croissant"];
    items.forEach((text,i)=>{
      const y=168+76*i+(i>3?95:0);
      label(text,42,y,38,"left");
      label((small?[3,4,5,7,4,3]:[3,5,5,6,4,5])[i]+".00",470,y,35,"right","#eec076");
    });
    label("BAKERY",256,488,45);
  } else if (small) {
    label("EATALY   •   CAFFÈ",512,89,75);
  } else {
    label("FLATIRON PLATE",512,77,74);
    label("B R O A D W A Y    /    2 3 R D   S T",512,107,21,"center","#deb170");
  }
  mat.color.setScalar(menu?.88:1.04);
  mat.map=new T.CanvasTexture(canvas);
  mat.map.colorSpace=T.SRGBColorSpace;
  mat.map.anisotropy=4;
  return mat;
}

export function plazaKiosks(floor) {
  const root=new T.Group(), cube=new T.BoxGeometry();
  const tube=new T.CylinderGeometry(.5,.5,1,12);
  const skin=cladding(), fixtures=new T.MeshStandardMaterial({roughness:.55}),
    lamps=new T.MeshBasicMaterial(), frame=new T.Object3D();

  stands.forEach(([x,z,w,d,h,yaw],small)=>{
    const stand=new T.Group(), front=d/2, hatch=w*.21;
    stand.position.set(x,floor(x,z),z);
    stand.rotation.y=yaw-Math.PI/2;
    root.add(stand);
    const bins=[[],[],[],[]];
    function put(X,Y,Z,W,H,D,tone,bin=0,tilt=0) {
      frame.position.set(X,Y,Z);
      frame.rotation.x=tilt;
      frame.scale.set(W,H,D);
      frame.updateMatrix();
      bins[bin].push([frame.matrix.clone(),new T.Color(tone).multiplyScalar(bin===3?3:1)]);
    }
    function sign(menu,X,Y,Z,W,H) {
      put(X,Y,Z-.03,W+.065,H+.065,.055,steel);
      const panel=new T.Mesh(new T.PlaneGeometry(W,H),lettering(small,menu));
      panel.name=menu?"Menu":"Fascia";
      panel.position.set(X,Y,Z);
      stand.add(panel);
    }
    const tint=small?0x46534f:0x684536;
    put(0,h/2,-front+.04,w,h,.08,tint,1);
    put(0,.49,front-.045,w,.98,.09,tint,1);
    put(0,(h+2.1)/2,front-.05,w,h-2.1,.1,tint,1);
    put(0,.08,0,w+.03,.16,d+.03,steel);
    put(0,h+.06,0,w+.3,.12,d+.3,steel);
    put(0,h-.035,0,w+.14,.065,d+.14,0x9c7759);
    for(const side of [-1,1]){
      put(side*(w/2-.04),h/2,0,.08,h,d,tint,1);
      const wing=w/2-hatch;
      put(side*(hatch+wing/2),1.54,front-.045,wing,1.12,.09,tint,1);
      for(let t=-front+.1;t<front;t+=.39)
        put(side*w/2,h/2,t,.055,h,.035,steel);
      for(let u=hatch;u<w/2;u+=.36)
        put(side*u,h/2,front,.034,h,.055,steel);
      put(side*hatch,1.54,front-.35,.08,1.16,.92,steel);
    }
    // Open hatch, stainless worktop, folding canopy and warm strip lights.
    put(0,1,front-.28,2*hatch+.24,.075,1.25,0x918776);
    put(0,.946,front+.32,2*hatch+.24,.065,.068,oak);
    put(0,2.17,front+.32,2*hatch+.34,.073,.86,steel,0,.12);
    put(0,2.11,front+.3,2*hatch,.022,.05,0xb9925c,3);
    put(0,1.51,front-1.31,2*hatch,1.25,.09,0x9e5c31);
    for(let i=0;i<12;i++)put((i-5.5)*hatch/6,1.51,front-1.253,hatch/6-.012,1.23,.03,i%2?0x85512e:0x734222,3);
    sign(false,0,h-.25,front+.084,2*hatch+.3,small?.27:.365);
    sign(true,hatch+(w/2-hatch)*.5,1.55,front+.12,small?.68:.93,small?1.02:1.395);
    // Bulbs along the drip edge and a freestanding chalkboard beside the hatch.
    for(let j=0;j<9;j++){
      const u=(j-4)*hatch*.24;
      put(u,2.074,front+.64,.026,.065,.026,steel,2);
      put(u,2.02,front+.64,.044,.058,.044,0xedac54,3);
    }
    if(!small){
      const u=hatch+.74;
      for(const side of [-1,1]) for(const dir of [-1,1])
        put(u+side*.31,.51,front+.49+dir*.105,.044,1.04,.048,oak,0,-dir*.2);
      put(u,.59,front+.6,.6,.81,.044,0x202226,0,-.2);
      const board=new T.Mesh(new T.PlaneGeometry(.54,.77),lettering(false,true));
      board.name="Chalkboard";
      if (typeof document !== "undefined") {
        const g = board.material.map.image.getContext("2d");
        g.fillStyle="#172525";
        g.fillRect(0,0,512,768);
        g.textAlign="center";
        g.fillStyle="#f1ddaa";
        g.font="italic bold 74px Georgia";
        g.fillText("Iced",256,119);
        g.fillText("Coffee",256,206);
        g.strokeStyle="#fff4d2";
        g.lineWidth=9;
        g.beginPath();
        g.moveTo(168,312); g.lineTo(193,541); g.lineTo(319,541); g.lineTo(344,312);
        g.closePath();g.stroke();
        g.strokeRect(156,286,200,24);
        g.beginPath();g.moveTo(289,284);g.lineTo(314,235);g.stroke();
        g.font="bold 68px Georgia";g.fillText("$5",256,670);
        board.material.map.needsUpdate=true;
      }
      board.rotation.x=-.2;
      board.position.set(u,.59,front+.628);
      stand.add(board);
    }
    // Bottle shelves and stacked ceramic cups.
    for(const y of [1.31,1.69]) {
      put(0,y,front-1.09,2*hatch,.048,.29,oak);
      for(let i=0;i<Math.floor(2*hatch/.14)-1;i++){
        const u=-hatch+.135+i*.14;
        put(u,y+.115,front-1.09,.082,.18,.082,[0x66391b,0x2b4b31,cream][i%3],2);
        put(u,y+.228,front-1.09,.038,.054,.038,steel,2);
        put(u,y+.11,front-1.09,.084,.063,.084,cream,2);
      }
    }
    const machine=-hatch+.38;
    put(machine,1.247,front-.46,.57,.416,.4,0xb6aaa0);
    put(machine,1.29,front-.241,.54,.17,.045,steel);
    for(const offset of [-.16,0,.16]) {
      put(machine+offset,1.33,front-.21,.039,.026,.022,0xffc783,3);
      put(machine+offset,1.518,front-.4,.091,.114,.091,cream,2);
      put(machine+offset,1.576,front-.4,.094,.008,.094,0x39261d,2);
    }
    put(hatch-.23,1.161,front-.1,.07,.25,.09,steel);
    put(hatch-.23,1.32,front-.06,.31,.205,.046,steel,0,-.3);
    put(hatch-.23,1.32,front-.031,.27,.16,.008,0x587485,3,-.3);
    for(let i=0;i<3;i++) {
      put(hatch-.46,1.10+.04*i,front+.075,.089,.122,.089,cream,2);
      put(hatch-.46,1.16+.04*i,front+.075,.097,.012,.097,0x59321e,2);
    }
    bins.forEach((batch,i)=>{
      const mesh=new T.InstancedMesh(i===2?tube:cube,[fixtures,skin,fixtures,lamps][i],batch.length);
      batch.forEach(([m,c],k)=>{mesh.setMatrixAt(k,m);mesh.setColorAt(k,c)});
      mesh.castShadow=mesh.receiveShadow=i!==3;
      stand.add(mesh);
    });
  });
  return root;
}
