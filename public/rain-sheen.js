// Reconstruct the street from the existing depth buffer. The reflected ray
// advances in reciprocal camera depth to keep samples evenly spaced on screen.
// No reflected scene render and no change to collisions or world state.
export const sheen = `
uniform mat4 cameraWorld;
uniform float wetStreet;
float poolHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float poolNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(poolHash(i),poolHash(i+vec2(1,0)),f.x),
             mix(poolHash(i+vec2(0,1)),poolHash(i+1.),f.x),f.y);
}
vec3 afterRain(vec3 base, float z) {
  if(wetStreet<.5 || z>82.) return base;
  vec3 p=vec3((uv_*2.-1.)/lens.xy*z,-z);
  vec3 world=(cameraWorld*vec4(p,1.)).xyz;
  // Street level only. Leave the raised sidewalks, vehicles and plazas dry.
  float patchEdge=max(abs(world.x-48.)/108.,abs(world.z+86.)/142.);
  float fade=(1.-smoothstep(.77,1.,patchEdge))*(1.-smoothstep(47.,82.,z));
  if(fade<=0. || abs(world.y-.029)>.015+z*.00018) return base;
  vec3 up=vec3(cameraWorld[0].y,cameraWorld[1].y,cameraWorld[2].y);
  vec3 ray=reflect(normalize(p),up);
  float slope=dot(ray,up);
  if(slope<=.015 || ray.z>=-.08) return base;
  vec2 m=world.xz;
  vec2 grid=vec2(dot(m,vec2(.872,.49)),dot(m,vec2(-.49,.872)));
  float basin=poolNoise(grid*vec2(.86,.37))*.54+poolNoise(m*1.7)*.29+poolNoise(m*6.1)*.17;
  float pool=smoothstep(.42,.65,basin);
  float spec=mix(.16,.77,pool)*pow(1.-slope,1.55);
  vec2 edge=.5+.5*lens.xy*ray.xy/(-ray.z);
  vec2 delta=edge-uv_;
  float grit=poolNoise(m*25.)-.5;
  float ripple=grit*.006+(poolNoise(grid*vec2(4.,18.))-.5)*.009;
  vec2 warp=vec2(grit*.002,ripple)*(1.45-.85*pool);
  float lo=0.,hi=1.,found=0.;
  vec2 hit=uv_;
  for(int j=1;j<=16;j++){
    float t=float(j)/16.;
    vec2 q=uv_+delta*t;
    if(any(lessThan(q,vec2(.002))) || any(greaterThan(q,vec2(.998)))) break;
    float sceneZ=far_(q);
    if(sceneZ>z+.06 && sceneZ*(1.-t)<z){
      hi=t;found=1.;break;
    }
    lo=t;
  }
  vec3 damp=base*mix(.76,.46,pool);
  if(found<.5) return mix(base,damp,fade);
  for(int j=0;j<4;j++){
    float t=.5*(lo+hi);
    float d=far_(uv_+delta*t);
    if(d>z+.06 && d*(1.-t)<z) hi=t; else lo=t;
  }
  hit=uv_+delta*hi;
  float sceneZ=far_(hit);
  // Reject discontinuities and foreground objects crossing the reflected ray.
  float agreement=1.-smoothstep(.09,.32,abs(sceneZ*(1.-hi)/z-1.));
  vec2 margin=min(hit,1.-hit);
  float visibility=agreement*smoothstep(.002,.045,min(margin.x,margin.y));
  float blur=.001+.006*(1.-pool);
  vec2 q=hit+warp;
  vec3 light=texture2D(color,q).rgb*.5+
    (texture2D(color,q+vec2(0.,blur)).rgb+texture2D(color,q-vec2(0.,blur)).rgb)*.25;
  return mix(base,damp+min(light,vec3(2.5))*visibility*spec,fade);
}`;
