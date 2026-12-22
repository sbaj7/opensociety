import * as T from "./three.module.min.js";
// Sunset dome with drifting clouds, lit from the same bearing as the shadows.
const SIZE = 256;

// Seamless layered noise: soft masses in red, wispy ridges in green.
export function noise(size = SIZE) {
  const data = new Uint8Array(size * size * 4),
    soft = new Float32Array(size * size),
    wisp = new Float32Array(size * size);
  const hash = (x, y, o) => {
    let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(o + 3, 2246822519);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  for (let o = 0, cells = 4, gain = 0.5; o < 6; o++, cells *= 2, gain *= 0.52)
    for (let y = 0; y < size; y++) {
      const v = (y / size) * cells, j = Math.floor(v), fy = v - j, sy = fy * fy * (3 - 2 * fy), j1 = (j + 1) % cells;
      for (let x = 0; x < size; x++) {
        const u = (x / size) * cells, i = Math.floor(u), fx = u - i, sx = fx * fx * (3 - 2 * fx), i1 = (i + 1) % cells,
          top = hash(i, j, o) * (1 - sx) + hash(i1, j, o) * sx,
          low = hash(i, j1, o) * (1 - sx) + hash(i1, j1, o) * sx,
          n = top * (1 - sy) + low * sy;
        soft[y * size + x] += n * gain;
        wisp[y * size + x] += (1 - Math.abs(2 * n - 1)) * gain;
      }
    }
  const pack = (field, channel) => {
    let a = Infinity, b = -Infinity;
    for (const v of field) { a = Math.min(a, v); b = Math.max(b, v); }
    field.forEach((v, i) => (data[i * 4 + channel] = ((v - a) / (b - a)) * 255));
  };
  pack(soft, 0);
  pack(wisp, 1);
  return data;
}

export function sky(sunDirection) {
  const map = new T.DataTexture(noise(), SIZE, SIZE);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const hours = { value: 0 },
    dome = new T.Mesh(
      new T.SphereGeometry(1800, 40, 24),
      new T.ShaderMaterial({
        uniforms: { sunDirection: { value: sunDirection }, clouds: { value: map }, hours },
        side: T.BackSide,
        depthWrite: false,
        vertexShader:
          "varying vec3 d;void main(){d=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform vec3 sunDirection;uniform sampler2D clouds;uniform float hours;varying vec3 d;
float mass(vec2 u){return texture2D(clouds,u).r*.62+texture2D(clouds,u*2.7+vec2(.31,.17)).r*.25+texture2D(clouds,u*7.3).g*.13;}
void main(){
  vec3 p=normalize(d);
  float a=max(dot(p,sunDirection),0.),up=max(0.,p.y);
  vec3 c=mix(vec3(1.,.49,.31),vec3(.075,.23,.52),pow(up,.53));
  c+=vec3(1.,.62,.24)*(pow(a,14.)*.63+pow(a,1200.)*3.);
  if(p.y>.005){
    // Clouds lie on a flat sheet overhead, so they crowd toward the horizon.
    vec2 sheet=p.xz/(up+.09),wind=vec2(.9,.44)*hours;
    vec2 toSun=normalize(sunDirection.xz);
    float clear=smoothstep(.015,.17,p.y),near=pow(a,2.5);
    // High thin streaks catch the last light first.
    vec2 h=vec2(dot(sheet,vec2(.8,.6))*.05,dot(sheet,vec2(-.6,.8))*.2)+wind*1.6;
    float streak=texture2D(clouds,h).g*.6+texture2D(clouds,h*vec2(2.1,3.4)).r*.4;
    streak=smoothstep(.5,.78,streak)*clear*.5;
    c=mix(c,mix(vec3(.86,.5,.52),vec3(1.45,.76,.42),near),streak);
    // Lower broken cloud: bright on the side that faces the sun, grey-violet behind.
    vec2 u=sheet*.115+wind;
    float m=mass(u),body=smoothstep(.47,.6,m)*clear;
    if(body>.002){
      float lit=clamp(.45+(m-mass(u+toSun*.021))*5.5,0.,1.),thin=1.-smoothstep(.47,.7,m);
      vec3 shade=mix(vec3(.27,.255,.4),vec3(.52,.3,.32),near);
      vec3 glow=mix(vec3(.95,.5,.44),vec3(1.75,.9,.42),near);
      vec3 cloud=mix(shade,glow,lit*.8)+glow*thin*(.12+near*.5);
      c=mix(c,cloud,body*.88);
    }
  }
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      }),
    );
  // The clock sets the drift, so everyone online shares one sky.
  dome.onBeforeRender = () => (hours.value = ((Date.now() / 3.6e6) % 1000) * 0.9);
  dome.onBeforeRender();
  return dome;
}
