import * as T from "./three.module.min.js";

// Washington Square North, six adjoining structures east of Fifth Avenue.
// Footprints and heights from NYC Open Data, via the local base tile.
// The architectural details interpret the Greek Revival row, not interiors.
// Reference: https://landmarkbranding.com/no-s-7-13-washington-square-north/
export const row = [
  {"id":491906,"h":19,"p":[[-496.96,1087.9],[-506.01,1102.92],[-513.52,1098],[-502.07,1080.51],[-496.03,1071.28],[-491.4,1074.08],[-498.99,1086.68],[-496.96,1087.9]],"left":2,"right":1},
  {"id":398218,"h":18,"p":[[-483.54,1082.06],[-498.91,1107.57],[-506.01,1102.92],[-496.96,1087.9],[-490.8,1077.68],[-483.54,1082.06]],"left":2,"right":1},
  {"id":139792,"h":17,"p":[[-477.41,1083.88],[-484.56,1095.73],[-482.57,1096.92],[-487.51,1105.12],[-491.8,1112.23],[-492.45,1111.8],[-498.91,1107.57],[-483.54,1082.06],[-482.71,1080.68],[-477.41,1083.88]],"left":6,"right":4},
  {"id":648218,"h":20,"p":[[-459.94,1077.06],[-464.27,1084.24],[-465.31,1085.97],[-466.97,1085.97],[-467.64,1087.07],[-467.43,1088.4],[-468.48,1090.15],[-473.45,1098.38],[-484.62,1116.93],[-491.8,1112.23],[-487.51,1105.12],[-482.57,1096.92],[-474.25,1083.12],[-472.21,1083.44],[-471.5,1082.26],[-472.07,1080.73],[-471.91,1080.47],[-467.39,1072.96],[-459.94,1077.06]],"left":9,"right":8},
  {"id":503058,"h":17,"p":[[-468.32,1106.23],[-477.56,1121.55],[-484.62,1116.93],[-473.45,1098.38],[-470.6,1100.1],[-468.94,1101.1],[-471.04,1104.59],[-468.32,1106.23]],"left":2,"right":1},
  {"id":136737,"h":17,"p":[[-477.56,1121.55],[-468.32,1106.23],[-461.62,1095.12],[-454.27,1099.55],[-455.59,1101.73],[-455.14,1101.99],[-460.93,1111.6],[-461.96,1110.98],[-470.95,1125.88],[-477.56,1121.55]],"left":0,"right":8},
];

// 12 stretchers across, 32 courses up, alternating half-brick bond.
function brick() {
  const w = 576, h = 512, pixels = new Uint8Array(w*h*4);
  let seed = 1829;
  const random = () => (seed = Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const reds = Array.from({length:384},()=>.76+random()*.32);
  for (let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const course = y>>4, offset = (x+(course%2)*24)%w;
    const mortar = y%16<2 || offset%48<2;
    const shade = (mortar ? 1 : reds[course*12+Math.floor(offset/48)])
      * (.9+.19*random()) * (y%16===2?.68:1);
    const i = (y*w+x)*4;
    pixels[i] = shade*(mortar?177:158);
    pixels[i+1] = shade*(mortar?154:74);
    pixels[i+2] = shade*(mortar?135:52);
    pixels[i+3] = 255;
  }
  const map = new T.DataTexture(pixels,w,h);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function build() {
  const group = new T.Group();
  const map = brick();
  const cube = new T.BoxGeometry();
  const trim = new T.MeshStandardMaterial({roughness:.78});
  const glass = new T.MeshStandardMaterial({roughness:.17,metalness:.37});
  const ivory=0xeee1c9, stone=0xbca890, dark=0x312621, iron=0x222627;
  for (const [index,lot] of row.entries()) {
    const {id,p,h,left,right} = lot;
    const [x,z]=p[left], dx=p[right][0]-x, dz=p[right][1]-z;
    const width=Math.hypot(dx,dz), c=dx/width, s=dz/width;
    const house=new T.Group();
    house.name="lot-"+id;
    house.userData.id=id;
    house.position.set(x,0,z);
    house.rotation.y=-Math.atan2(dz,dx);
    group.add(house);

    // Extrude the original survey including rear additions, in a frame
    // whose positive Z points toward the park.
    const outline=new T.Shape(p.map(([u,v])=>new T.Vector2(
      (u-x)*c+(v-z)*s,(u-x)*s-(v-z)*c)));
    const shell=new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false});
    shell.rotateX(-Math.PI/2);
    const {uv,position,normal}=shell.attributes;
    for (let i=0;i<position.count;i++) {
      const ax=Math.abs(normal.getX(i))>.7;
      uv.setXY(i,(ax?position.getZ(i):position.getX(i))/2.58,position.getY(i)/2.24);
    }
    const wall = new T.Mesh(shell,new T.MeshStandardMaterial({
      map, color:[0xfff6ee,0xefdfd6,0xeacbbd,0xffeeee,0xe8d8ca,0xf4e3d9][index],
    }));
    wall.name="Surveyed shell";
    wall.castShadow=wall.receiveShadow=true;
    house.add(wall);

    const solid=[], panes=[], o=new T.Object3D();
    function box(u,y,v,w,a,d,color,angle=0,batch=solid) {
      o.position.set(u,y,v);
      o.rotation.x=angle;
      o.scale.set(w,a,d);
      o.updateMatrix();
      batch.push([o.matrix.clone(),new T.Color(color)]);
    }
    function pane(u,y,v,w,a,color) {
      box(u,y,v,w,a,.035,color,0,panes);
    }
    const bay=width/3, door=bay*.5, landing=1.84;
    box(width/2,.86,.035,width,1.72,.09,0x807267);
    box(width/2,1.77,.11,width,.15,.28,stone);
    const pitch=(h-3.95)/4;
    for (let floor=0;floor<5;floor++) {
      for(let i=0;i<3;i++) {
        if(i===0 && floor===0)continue;
        const attic=floor===4, w=attic?1.03:1.32;
        const a=attic?.75:Math.min(pitch-.9,2.74-floor*.25);
        const u=bay*(i+.5), y=attic?h-1.29:landing+.48+floor*pitch+a/2;
        box(u,y,.055,w+.23,a+.21,.1,dark);
        box(u,y,.11,w+.074,a+.08,.055,ivory);
        const lit=(i*5+index+floor*3)%7===2;
        pane(u,y,.153,w-.084,a-.08,lit?0xffcf80:((floor+i)%2?0x36424b:0x26323d));
        // Vary the depth of the shades behind the upper sash.
        if(!attic && (i+index+floor)%3===1) {
          const shade=a*(.17+.08*((i+index)%3));
          box(u,y+(a-shade)/2,.174,w-.09,shade,.012,lit?0xe8ac66:0x92877a);
        }
        for(const r of [-1,1]) box(u+r*w/6,y,.196,.028,a,.035,ivory);
        if(!attic) for(const r of [-1,0,1])
          box(u,y+r*a/4,.197,w,r?.031:.075,.04,ivory);
        box(u,y-a/2-.083,.16,w+.36,.145,.38,stone);
        box(u,y+a/2+.125,.13,w+.36,.22,.29,ivory);
        if(!floor) {
          box(u,.89,.092,w,1,.065,dark);
          for(let n=-3;n<=3;n++)box(u+n*.16,.89,.17,.033,1.08,.03,iron);
        }
      }
    }

    // Shadowed entrance, side lights, divided transom, and paired pilasters.
    const paint=[0x1e302b,0x4b2320,0x232935,0x103329,0x282427,0x20333d][index];
    box(door,3.18,.11,2.15,2.86,.2,dark);
    box(door,3.02,.22,1.14,2.36,.095,paint);
    for(const side of [-1,1]){
      for(let n=0;n<3;n++){
        box(door+side*.26,2.29+n*.73,.277,.44,.6,.05,0x14191a);
        box(door+side*.26,2.29+n*.73,.31,.37,.52,.055,paint);
      }
      pane(door+side*.73,3.06,.239,.22,2.22,0xd9ad69);
      for(const offset of [.585,.88]) box(door+side*offset,3.05,.27,.065,2.42,.1,ivory);
      const col=door+side*1.04;
      box(col,3.2,.39,.23,2.84,.52,ivory);
      for(const y of [2,4.52]) box(col,y,.39,.34,.22,.62,stone);
    }
    pane(door,4.37,.22,1.76,.32,0xedc281);
    for(let k=-2;k<=2;k++)box(door+k*.29,4.37,.25,.035,.32,.042,ivory);
    box(door,4.19,.26,1.86,.07,.11,ivory);
    box(door,4.74,.46,2.43,.26,1.05,ivory);
    box(door,4.93,.52,2.65,.12,1.25,stone);
    box(door+.39,2.91,.36,.085,.14,.11,0xc0994e);

    const rise=.18, tread=.285;
    box(door,.92,.76,2.07,1.84,1.52,stone);
    for(let n=0;n<9;n++){
      const height=landing-(n+1)*rise, depth=1.52+(n+.5)*tread;
      box(door,height/2,depth,2.07,height,tread,0x938577);
      box(door,height-.032,depth+.018,2.12,.065,tread+.03,0xc5b29b);
      for(const side of [-1,1]) box(door+side*.94,height+.49,depth,.04,1,.04,iron);
    }
    for(const side of [-1,1]) {
      const post=door+side*.94;
      box(post,2.73,1.03,.065,.065,1.02,iron);
      box(post,1.92,2.8,.074,.075,9*Math.hypot(rise,tread),iron,Math.atan2(rise,tread));
      for(const v of [1.5,4.08]) {
        const y=v<2?1.84:.16;
        box(post,y+.54,v,.104,1.08,.104,iron);
        box(post,y+1.1,v,.16,.12,.16,iron);
      }
    }
    // Areaway rail and projecting dentil cornice.
    const start=door+1.15;
    for(let u=start;u<width;u+=.154)box(u,.63,4.18,.03,1.25,.03,iron);
    for(const y of [.22,1.13])box((start+width)/2,y,4.18,width-start,.056,.06,iron);
    box(width/2,h-.55,.145,width,.39,.32,ivory);
    box(width/2,h-.15,.31,width,.2,.69,stone);
    box(width/2,h-.035,.36,width,.09,.76,iron);
    for(let u=.19;u<width;u+=.365)box(u,h-.34,.43,.13,.2,.32,ivory);
    for(const [batch,mat] of [[solid,trim],[panes,glass]]){
      const mesh=new T.InstancedMesh(cube,mat,batch.length);
      batch.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
      mesh.receiveShadow=true;
      mesh.castShadow=mat===trim;
      house.add(mesh);
    }
  }
  return group;
}
