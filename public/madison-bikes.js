import * as T from "./three.module.min.js";

// East side of Broadway at Worth Square. Local X points away from the road,
// Z follows the curb, Y=0 is the walk drawn above the plaza in block.js.
const black=0x202328, rubber=0x16191e, steel=0xaeb5b9, chrome=0xd1d3cf;
const occupied = [0,2,3,6,8,9,13,16,18,19,22,24];
const TAU=Math.PI*2;

export function build() {
  const rack=new T.Group();
  rack.name="Broadway bike share";
  rack.position.set(68.31-.10*(-186+177.23)+1.65,.14,-186);
  rack.rotation.y=-Math.atan(.10);

  const shapes={
    plate:new T.BoxGeometry(),
    cheek:new T.BoxGeometry(),
    rod:new T.CylinderGeometry(.5,.5,1,8),
    tyre:new T.TorusGeometry(.317,.022,6,36),
    rim:new T.TorusGeometry(.288,.012,4,36),
    mudguard:new T.TorusGeometry(.354,.022,5,24,Math.PI*1.09),
    cover:new T.CircleGeometry(.28,28,0,Math.PI),
    saddle:new T.SphereGeometry(1,12,6),
  };
  const post=shapes.cheek.attributes.position;
  for(let j=0;j<post.count;j++) if(post.getY(j)>0) post.setX(j,post.getX(j)*.69);
  const bins={}, obj=new T.Object3D(), axis=new T.Vector3(0,1,0);
  let shift=0, yaw=0;
  const transform=new T.Matrix4();
  function record(type,color) {
    obj.updateMatrix();
    (bins[type]??=[]).push([new T.Matrix4().multiplyMatrices(transform,obj.matrix),new T.Color(color)]);
  }
  function piece(type,x,y,z,w,h,d,color,angle=0,flip=0) {
    obj.position.set(x,y,z);
    obj.rotation.set(0,flip,angle,"YXZ");
    obj.scale.set(w,h,d);
    record(type,color);
  }
  const box=(...args)=>piece("plate",...args);
  const delta=new T.Vector3();
  function strut(x,y,z,u,v,w,r,color) {
    delta.set(u-x,v-y,w-z);
    obj.position.set((x+u)/2,(y+v)/2,(z+w)/2);
    obj.scale.set(r,delta.length(),r);
    obj.quaternion.setFromUnitVectors(axis,delta.normalize());
    record("rod",color);
  }

  for(let i=0;i<25;i++) {
    shift=(i-12)*.795;
    transform.makeTranslation(0,0,shift);
    const full=occupied.includes(i);
    // Steel foot plates with an anchor at either side of each socket.
    box(.075,.014,0,.64,.028,.785,0x585a58);
    box(.075,.033,0,.60,.01,.77,0x777872);
    for(const side of [-1,1]) {
      for(const x of [-.16,.30]) box(x,.047,side*.31,.044,.016,.044,0x363a3c);
      // The bicycle nose sits inside an open slot between two swept cheeks.
      const z=side*.092;
      piece("cheek",.023,.369,z,.235,.663,.096,i%3?0x8e9192:0x888989,.13);
      box(-.045,.727,z,.23,.127,.106,0xb3b6b5,.13);
      box(-.052,.799,z,.219,.032,.103,black,.13);
      box(.212,.079,z,.36,.078,.053,black);
      box(-.033,.496,side*.142,.101,.18,.008,0x43484c,.13);
      box(-.035,.50,side*.147,.065,.11,.006,0xdfded5,.13);
    }
    box(-.065,.72,0,.194,.144,.099,0x4c5050,.13);
    box(-.066,.813,0,.154,.023,.22,0x292c2d,.13);
    box(-.037,.831,0,.073,.008,.125,0x090f16,.13);
    box(.05,.768,0,.014,.018,.046,full?0x78bc59:0xeeb445);
    if(!full)continue;

    // Small differences in docking angle and saddle height.
    yaw=.026*Math.sin(i*4.91);
    // Front tyre rests on the plate while the rear stays on the pavement.
    transform.makeRotationFromEuler(new T.Euler(0,yaw,-.0344,'YXZ')).setPosition(.392,.0382,shift);
    const blue=[0x0752a6,0x095bb6,0x074997,0x1261b4][i%4];
    const height=.955+.052*Math.sin(i*2.53);
    for(const x of [0,1.105]){
      piece("tyre",x,.339,0,1,1,1.19,rubber);
      piece("rim",x,.339,0,1,1,1.7,chrome);
      piece("mudguard",x,.339,0,1,1,1.85,black,-.145);
      strut(x,.339,-.074,x,.339,.074,.081,steel);
      for(let k=0;k<24;k++){
        const a=k*TAU/24, side=k%2?1:-1;
        strut(x+.033*Math.cos(a+side*.95),.339+.033*Math.sin(a+side*.95),.033*side,
          x+.288*Math.cos(a),.339+.288*Math.sin(a),0,.0028,steel);
      }
    }
    for(const side of [-1,1]){
      const z=side*.055;
      piece("cover",1.105,.339,z,1,1,1,blue,0,side<0?Math.PI:0);
      // Small white chevrons on both sides of the rear skirt.
      for(let n=0;n<3;n++)box(1.08+n*.061,.504,side*.06,.026,.105,.006,0xe8efe9,-.53);
      strut(.166,.751,z,0,.339,z,.036,blue);
      strut(.67,.322,z,1.105,.339,z,.029,blue);
      strut(.77,.669,z,1.105,.339,z,.028,blue);
      strut(1.105,.339,z,1.397,.534,z,.009,steel);
      strut(0,.339,z,-.287,.533,z,.009,steel);
      strut(.157,1.008,0,.27,1.065,.20*side,.024,steel);
      strut(.27,1.065,.20*side,.385,1.063,.282*side,.035,rubber);
      strut(.245,1.039,.205*side,.32,1.03,.296*side,.011,black);
    }
    // Hydroformed step-through frame, cranks and chain guard.
    strut(.126,.885,0,.19,.716,0,.092,blue);
    strut(.18,.749,0,.433,.417,0,.097,blue);
    strut(.417,.428,0,.683,.321,0,.099,blue);
    strut(.33,.558,0,.734,.543,0,.047,blue);
    strut(.675,.31,0,.806,.776,0,.064,blue);
    strut(.806,.774,0,.84,height-.03,0,.034,chrome);
    piece("saddle",.846,height,0,.135,.044,.094,black,-.058);
    strut(.14,.858,0,.157,1.008,0,.037,chrome);
    strut(.675,.319,-.11,.675,.319,.11,.178,black);
    box(.89,.338,-.082,.448,.111,.043,0x3c4148,.035);
    for(const side of [-1,1]){
      const a=i*2.34, u=.675+side*.161*Math.cos(a), v=.319+side*.161*Math.sin(a);
      strut(.675,.319,.112*side,u,v,.112*side,.027,steel);
      box(u,v,.149*side,.097,.029,.087,black);
      box(u,v,.195*side,.07,.012,.005,0xe19424);
    }
    strut(.902,.33,.059,.974,.012,.182,.017,black);
    box(1.454,.402,0,.03,.063,.045,0xb31d21);
    // Open wire carrier with an angled front and a headlight below the rail.
    box(-.07,.758,0,.31,.027,.368,black);
    for(let k=-3;k<=3;k++) {
      strut(-.211,.76,k*.056,-.251,.968,k*.056,.012,black);
      strut(.086,.76,k*.056,.097,.968,k*.056,.012,black);
    }
    for(const x of [-.251,.097])strut(x,.968,-.19,x,.968,.19,.019,black);
    for(const side of [-1,1]){
      strut(-.251,.968,.19*side,.097,.968,.19*side,.019,black);
      for(let k=0;k<6;k++)strut(-.21+.058*k,.76,side*.173,-.24+.065*k,.968,side*.19,.01,black);
    }
    box(-.242,.841,0,.036,.067,.116,0x292c2c);
    box(-.264,.841,0,.012,.044,.086,0xf6edce);
  }
  const finish=new T.MeshStandardMaterial({roughness:.46,metalness:.24});
  for(const [type,items] of Object.entries(bins)){
    const mesh=new T.InstancedMesh(shapes[type],finish,items.length);
    items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
    mesh.name=type;
    mesh.castShadow=mesh.receiveShadow=true;
    rack.add(mesh);
  }
  // A soft contact patch per rear tire and underneath the dock. Front
  // tires are on the steel plate, not on the walk.
  const shadow=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-90,
      vertexShader:`varying vec2 coords;
        void main(){coords=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 coords;
        void main(){float d=dot(coords,coords);gl_FragColor=vec4(.004,.006,.012,.62*pow(max(0.,1.-d),2.));}`,
    }),1+occupied.length*2);
  shadow.name="Contact shadows";
  const footprint=(i,x,z,width,depth)=>{
    const m=new T.Matrix4().makeScale(width,1,depth);
    shadow.setMatrixAt(i,m.setPosition(x,.003,z));
  };
  footprint(0,.08,0,1.75,23.5);
  occupied.forEach((i,k)=>{
    const z=(i-12)*.795;
    footprint(1+2*k,1.51,z-1.105*Math.sin(.026*Math.sin(i*4.91)),.49,.185);
    footprint(2+2*k,.97,z,2.27,.65);
  });
  rack.add(shadow);
  return rack;
}
