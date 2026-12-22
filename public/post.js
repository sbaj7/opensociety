import { sheen } from "./rain-sheen.js";
import * as T from "./three.module.min.js";
// Frames are drawn to a linear HDR buffer first. Ambient occlusion is read back
// from its depth: corners, ledges, wheels and shoes darken where sky is hidden.
const VERTEX = "varying vec2 uv_;void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}";
// View-space position from the depth buffer; `lens` holds projection terms.
const VIEW = `uniform highp sampler2D depth;uniform vec4 lens;varying vec2 uv_;
float far_(vec2 p){return lens.w/(texture2D(depth,p).r*2.-1.+lens.z);}
vec3 at(vec2 p){float z=far_(p);return vec3((p*2.-1.)/lens.xy*z,-z);}`;
const SAMPLES = 14, MOST_PIXELS = 5.6e6;
const screenRatio = () => globalThis.devicePixelRatio || 1;
export const RADIUS = 1.5;

const OCCLUSION = `${VIEW}
uniform vec2 texel;
void main(){
  vec3 p=at(uv_);
  float z=-p.z;
  if(z>110.){gl_FragColor=vec4(1.,z,0.,1.);return;}
  vec3 r=at(uv_+vec2(texel.x,0.))-p,l=p-at(uv_-vec2(texel.x,0.));
  vec3 u=at(uv_+vec2(0.,texel.y))-p,d=p-at(uv_-vec2(0.,texel.y));
  vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
  // Radius on screen, kept wide enough far away and bounded close up.
  float reach=clamp(${RADIUS.toFixed(2)}*lens.y/z*.5,texel.y*3.,.22);
  float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;
  float sum=0.,R=${RADIUS.toFixed(2)}*${RADIUS.toFixed(2)},bias=.012+z*.0016;
  for(int i=0;i<${SAMPLES};i++){
    float k=(float(i)+.5)/${SAMPLES}.,a=turn+float(i)*2.3999632;
    vec2 q=uv_+vec2(cos(a)*texel.x/texel.y,sin(a))*reach*k;
    if(q!=clamp(q,vec2(0.),vec2(1.)))continue; // nothing is known off screen
    vec3 v=at(q)-p;
    float vv=dot(v,v),f=max(0.,1.-vv/R);
    sum+=f*f*max(0.,dot(v,n)-bias)/(vv+.02)*sqrt(vv+.02);
  }
  float open=pow(clamp(1.-sum*3.6/${SAMPLES}.,0.,1.),1.35);
  gl_FragColor=vec4(mix(open,1.,smoothstep(60.,110.,z)),z,0.,1.);
}`;
// Depth-aware blur, run once along each axis.
const BLUR = `uniform sampler2D source;uniform vec2 along;varying vec2 uv_;
void main(){
  vec2 c=texture2D(source,uv_).rg;float sum=c.r*.2,w=.2;
  for(int i=1;i<=3;i++)for(int s=-1;s<=1;s+=2){
    vec2 t=texture2D(source,uv_+along*float(i*s)).rg;
    float k=(.2-.04*float(i))*max(0.,1.-abs(t.g-c.g)/(.05+c.g*.02));
    sum+=t.r*k;w+=k;
  }
  gl_FragColor=vec4(sum/w,c.g,0.,1.);
}`;
// Glow: keep what is brighter than white, shrink it in steps, then add the
// steps back together so small lights get a tight halo and the sun a wide one.
const LEVELS = 5;
const BRIGHT = `uniform sampler2D source;uniform vec2 texel;varying vec2 uv_;
void main(){
  vec3 sum=vec3(0.);float w=0.;
  for(int i=0;i<4;i++){
    vec3 c=min(texture2D(source,uv_+texel*(vec2(float(i%2),float(i/2))*2.-1.)).rgb,vec3(12.));
    float l=max(c.r,max(c.g,c.b)),k=1./(1.+l); // stops single hot pixels flickering
    float over=clamp(l-.72,0.,.5);
    sum+=c*max(over*over,l-.97)/max(l,.001)*k;w+=k;
  }
  gl_FragColor=vec4(sum/w,1.);
}`;
const SHRINK = `uniform sampler2D source;uniform vec2 texel;varying vec2 uv_;
void main(){
  vec3 c=texture2D(source,uv_).rgb*.5;
  for(int i=0;i<4;i++)c+=texture2D(source,uv_+texel*(vec2(float(i%2),float(i/2))*2.-1.)).rgb*.125;
  gl_FragColor=vec4(c,1.);
}`;
const GROW = `uniform sampler2D source;uniform vec2 texel;uniform float gain;varying vec2 uv_;
void main(){
  vec3 c=vec3(0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
    c+=texture2D(source,uv_+texel*vec2(x,y)).rgb*(2.-abs(float(x)))*(2.-abs(float(y)))/16.;
  gl_FragColor=vec4(c*gain,1.);
}`;
const FINISH = `${VIEW}
uniform sampler2D color,shade,glow;uniform vec2 coarse;uniform float strength;
${sheen}
// Film response: deeper shade, and highlights that roll off instead of clipping.
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec3 c=texture2D(color,uv_).rgb;
  float z=far_(uv_),sum=0.,w=0.;
  for(int i=0;i<4;i++){
    vec2 t=texture2D(shade,uv_+coarse*(vec2(float(i%2),float(i/2))-.5)).rg;
    float k=.0001+max(0.,1.-abs(t.g-z)/(.05+z*.03));
    sum+=t.r*k;w+=k;
  }
  c=afterRain(c,z);
  // Direct sun is not occluded by its surroundings, so bright pixels keep more.
  float light=dot(c,vec3(.2126,.7152,.0722));
  float open=mix(1.,sum/w,strength*(1.-.55*smoothstep(.25,.9,light)));
  // Light trapped in a corner has bounced off warm stone.
  c*=mix(vec3(open),vec3(1.),vec3(.07,.03,0.)*(1.-open));
  c+=texture2D(glow,uv_).rgb*.55*strength;
  // Half the curve follows brightness alone, which keeps brick red and taxis yellow.
  c=c*.86+.0022;
  float l=max(dot(c,vec3(.2126,.7152,.0722)),.0001);
  c=mix(film(c),clamp(c/l*film(vec3(l)),0.,1.),.4);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  // A grain finer than one colour step keeps the sky from banding.
  gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
}`;

// `steady` keeps full quality whatever the frame rate, for stills and films.
export function post(renderer, steady = false, mobile = false) {
  const size = new T.Vector2(),
    screen = new T.Scene(),
    camera = new T.Camera(),
    quad = new T.Mesh(new T.BufferGeometry()),
    lens = new T.Vector4(),
    texel = new T.Vector2(),
    coarse = new T.Vector2();
  quad.geometry.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  quad.frustumCulled = false;
  screen.add(quad);
  const buffer = (options) => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, ...options }),
    frame = buffer({ samples: 4, depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType) }),
    half = { format: T.RGFormat, depthBuffer: false },
    raw = buffer(half),
    swap = buffer(half),
    pass = (fragmentShader, uniforms, extra) =>
      new T.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra,
      }),
    glow = Array.from({ length: LEVELS }, () => buffer({ depthBuffer: false })),
    step = (shader, extra) =>
      pass(shader, { source: { value: null }, texel: { value: new T.Vector2() }, gain: { value: 1 } }, extra),
    bright = step(BRIGHT),
    shrink = step(SHRINK),
    grow = step(GROW, { blending: T.AdditiveBlending, transparent: true }),
    depth = { value: frame.depthTexture },
    occlude = pass(OCCLUSION, { depth, lens: { value: lens }, texel: { value: texel } }),
    across = pass(BLUR, { source: { value: raw.texture }, along: { value: new T.Vector2() } }),
    down = pass(BLUR, { source: { value: swap.texture }, along: { value: new T.Vector2() } }),
    finish = pass(FINISH, {
      cameraWorld: { value: new T.Matrix4() }, wetStreet: { value: 0 },
      depth, lens: { value: lens }, coarse: { value: coarse }, strength: { value: 1 },
      color: { value: frame.texture }, shade: { value: raw.texture }, glow: { value: glow[0].texture },
    });
  const draw = (material, target) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(screen, camera);
  };
  const from = (material, source, target, gain = 1) => {
    material.uniforms.source.value = source.texture;
    material.uniforms.texel.value.set(1 / source.width, 1 / source.height);
    material.uniforms.gain.value = gain;
    draw(material, target);
  };
  function bloom() {
    from(bright, frame, glow[0]);
    for (let i = 1; i < LEVELS; i++) from(shrink, glow[i - 1], glow[i]);
    // Add upward without clearing what each level already holds.
    renderer.autoClear = false;
    for (let i = LEVELS - 1; i; i--) from(grow, glow[i], glow[i - 1], 0.85);
    renderer.autoClear = true;
  }
  // Quality steps down only as far as needed for smooth driving: first screen
  // sharpness, then the shading and glow.
  let last = 0, count = 0, late = 0, begun = 0, ratio = 0, limit = mobile ? 1.15 : steady ? 2 : 1.5, rich = !mobile;
  const wanted = () => {
    renderer.getSize(size);
    const full = Math.sqrt(MOST_PIXELS / Math.max(1, size.x * size.y));
    if (mobile) return Math.min(screenRatio(), limit, Math.sqrt(720000 / Math.max(1, size.x * size.y)));
    return Math.max(Math.min(1, screenRatio()), Math.min(screenRatio(), limit, full));
  };
  function pace(now) {
    const took = now - last;
    last = now;
    begun ||= now;
    // Loading stalls and hidden tabs say nothing about the machine.
    if (steady || took > 250 || now - begun < 4000) return;
    count++;
    if (took > (ratio > 1 ? 21 : 34)) late++;
    if (count < 90) return;
    if (late > 32) {
      if (mobile) limit = Math.max(.75, limit - .2);
      else if (ratio > 1) limit = Math.max(1, Math.min(limit, ratio) - 0.5);
      else rich = false;
    }
    count = late = 0;
  }
  function resize() {
    const next = wanted();
    if (next !== ratio) renderer.setPixelRatio((ratio = next));
    renderer.getDrawingBufferSize(size);
    if (frame.width === size.x && frame.height === size.y) return;
    // Soft effects keep the same cost and width however sharp the frame is.
    const coarseBy = ratio >= 1.5 ? 4 : 2,
      w = Math.max(1, Math.floor(size.x / coarseBy)), h = Math.max(1, Math.floor(size.y / coarseBy));
    frame.samples = mobile ? 0 : ratio >= 1.5 ? 2 : 4;
    frame.setSize(size.x, size.y);
    raw.setSize(w, h);
    swap.setSize(w, h);
    glow.forEach((t, i) => t.setSize(Math.max(1, w >> i), Math.max(1, h >> i)));
    texel.set(1 / size.x, 1 / size.y);
    coarse.set(1 / w, 1 / h);
    across.uniforms.along.value.set(1 / w, 0);
    down.uniforms.along.value.set(0, 1 / h);
  }
  return {
    get rich() { return rich; },
    get ratio() { return ratio; },
    render(scene, view) {
      pace(performance.now());
      resize();
      const e = view.projectionMatrix.elements;
      lens.set(e[0], e[5], e[10], e[14]);
      renderer.setRenderTarget(frame);
      renderer.render(scene, view);
      finish.uniforms.cameraWorld.value.copy(view.matrixWorld);
      finish.uniforms.wetStreet.value = !mobile && view.matrixWorld.elements[13] < 12 ? 1 : 0;
      finish.uniforms.strength.value = rich ? 1 : 0;
      if (rich) {
        draw(occlude, raw);
        draw(across, swap);
        draw(down, raw);
        bloom();
      }
      draw(finish, null);
    },
  };
}
