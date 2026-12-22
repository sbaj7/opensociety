// Age for clean surfaces, worked out from world position so nothing repeats:
// rain streaks, uneven tone, street grime and dirty ledges on walls; slabs,
// stains and hairline cracks on sidewalks.
const NOISE = `
float ageHash(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float ageNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(ageHash(i),ageHash(i+vec2(1.,0.)),f.x),mix(ageHash(i+vec2(0.,1.)),ageHash(i+1.),f.x),f.y);}`;
// Unit vectors across and along the avenues, from the surveyed Fifth Ave kerb.
export const ACROSS = [0.875, 0.485];
export const SLAB = 1.524; // five feet

export const WALL_AGE = `${NOISE}
vec3 ageWall(vec3 c,vec3 at,float amount){
  vec3 n=normalize(cross(dFdx(at),dFdy(at)));
  vec2 side=normalize(vec2(-n.z,n.x)+vec2(1e-4,0.));
  float u=dot(at.xz,side),ledge=smoothstep(.45,.85,abs(n.y)),y=max(0.,at.y);
  float tone=ageNoise(vec2(u*.17,y*.21))*.6+ageNoise(vec2(u*.75,y*.8)+9.)*.4;
  float run=ageNoise(vec2(u*3.4,y*.12))*ageNoise(vec2(u*.55,y*.06+3.));
  float low=exp(-y*.8)*(.45+.65*ageNoise(vec2(u*1.4,y*2.2)));
  float keep=(.87+.26*tone)*(1.-.5*smoothstep(.24,.66,run)*(1.-ledge))*mix(1.,.6+.2*tone,ledge);
  c*=mix(1.,keep,amount);
  return c*mix(vec3(1.),vec3(.5,.46,.42),clamp(low*amount,0.,.8));
}`;

const f = (v) => v.toFixed(4);
export const WALK_AGE = `${NOISE}
vec2 slabs(vec2 w){return vec2(dot(w,vec2(${f(ACROSS[0])},${f(ACROSS[1])})),dot(w,vec2(${f(-ACROSS[1])},${f(ACROSS[0])})));}
vec3 ageWalk(vec3 c,vec2 p){
  vec2 q=p/${f(SLAB)},cell=floor(q),edge=(.5-abs(fract(q)-.5))*${f(SLAB)};
  float wide=max(fwidth(p.x),fwidth(p.y)),seen=1.-smoothstep(.12,.7,wide);
  float pick=ageHash(cell+17.);
  c*=.93+.14*pick;
  float stain=ageNoise(p*.42)*.55+ageNoise(p*1.9+5.)*.3+ageNoise(p*6.3)*.15;
  c*=.8+.38*stain;
  float joint=1.-smoothstep(.008,.02+wide,min(edge.x,edge.y));
  float crack=(1.-smoothstep(.004,.02+wide*.6,abs(ageNoise(p*1.15+pick*40.)-.5)))*step(.88,pick);
  return c*(1.-seen*max(joint*.5,crack*.42));
}`;

// Adds wall age to a standard or Lambert material, instanced or not.
export function weathered(material, amount = 1) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vAge;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 agePoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        agePoint=instanceMatrix*agePoint;
        #endif
        vAge=(modelMatrix*agePoint).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vAge;${WALL_AGE}`)
      .replace("#include <map_fragment>", `#include <map_fragment>\ndiffuseColor.rgb=ageWall(diffuseColor.rgb,vAge,${f(amount)});`);
  };
  material.customProgramCacheKey = () => `weathered${amount}`;
  return material;
}
