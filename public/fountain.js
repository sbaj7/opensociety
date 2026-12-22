import * as T from "./three.module.min.js";

// All animation runs in the vertex/fragment shaders. The landmark loader
// calls tick only while the park is visible.
const time = { value: 0 };
export function tick(seconds) {
  time.value = seconds;
}

function surface(material, key, declarations, color, roughness, normal = "") {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = shader => {
    shader.uniforms.parkTime = time;
    shader.vertexShader = "varying vec3 parkPoint;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\nparkPoint = position;");
    shader.fragmentShader =
      "varying vec3 parkPoint; uniform float parkTime;\n" + declarations +
      shader.fragmentShader
        .replace("#include <map_fragment>", "#include <map_fragment>\n" + color)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + roughness)
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + normal);
  };
}

const stoneFunctions = `
float stoneHash(vec2 p) {
  vec3 t = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  t += dot(t,t.yzx+33.33);
  return fract((t.x+t.y)*t.z);
}
float stoneNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(stoneHash(i),stoneHash(i+vec2(1.,0.)),f.x),
             mix(stoneHash(i+vec2(0.,1.)),stoneHash(i+1.),f.x), f.y);
}
`;

export function stone(mesh, curb = false) {
  // Offset the plaza plane's centre into basin coordinates. The lathed
  // steps are already centred on the pool and use radial stone joints.
  const mapping = curb ? `
    vec2 p = parkPoint.xz;
    float radius = length(p);
    float angle = atan(p.y,p.x);
    vec2 grid = vec2(angle * (64./6.2831853), radius * 1.4);
    vec2 scaleM = vec2(radius * (6.2831853/64.), .714);
    float wet = (1.-smoothstep(9.1,10.5,radius+.42*stoneNoise(3.*p))) * .82;
  ` : `
    vec2 p = parkPoint.xz - vec2(15.29,.765);
    float radius = length(p);
    vec2 scaleM = vec2(1.15,.56);
    vec2 grid = p / scaleM;
    grid.x += .5*mod(floor(grid.y),2.);
    float wet = .52*(1.-smoothstep(11.7,12.35,radius-.42*stoneNoise(2.1*p)));
  `;
  surface(mesh.material, curb ? "wash-granite" : "wash-pavers", stoneFunctions, mapping + `
    float footprint = max(length(dFdx(p)),length(dFdy(p)));
    float grain = stoneNoise(p*3.)-.5;
    float speck = (stoneHash(floor(p*98.))-.5)*(1.-smoothstep(.006,.04,footprint));
    float slab = stoneHash(floor(grid))-.5;
    vec2 seams = abs(fract(grid+.5)-.5)*scaleM;
    float seam = min(seams.x,seams.y);
    float aa = clamp(.6*footprint,.001,.09);
    float visibleJoint = 1.-smoothstep(.035,.25,footprint);
    float joint = (1.-smoothstep(.003-aa,.008+aa,seam))*visibleJoint;
    float bevel = (1.-smoothstep(.009,.023+aa,seam))*visibleJoint;
    float contact = 1.-smoothstep(11.71,11.92,radius);
    diffuseColor.rgb *= (1.+.19*slab+.15*grain+.28*speck+.10*bevel-.59*joint)
      * (1.-.53*wet) * (1.-.14*contact);
    diffuseColor.rgb += slab*vec3(.022,.007,-.008);
  `, "roughnessFactor = mix(.88,.23,wet);");
}

export function ripples(pool) {
  surface(pool.material, "wash-ripples", "", `
    vec2 coord = parkPoint.xz;
    float r = max(.001,length(coord));
    // The nearest of eighteen impact sites, 4.5 m from the centre.
    float sector = 6.2831853/18.;
    float a = floor(atan(coord.y,coord.x)/sector+.5)*sector;
    vec2 delta = coord - vec2(cos(a),sin(a))*4.5;
    float d = max(.001,length(delta));
    float fade = 1.-smoothstep(.025,.18,length(fwidth(coord)));
    float wave = sin(d*21.-parkTime*10.)*exp(-2.1*d);
    float swell = sin(r*8.-parkTime*4.2+sin(coord.y*2.));
    vec2 slope = delta/d*wave*.42 + coord/r*swell*.056
       + .038*sin(coord.yx*vec2(17.,12.)+parkTime*vec2(3.,-2.));
    float froth = 1.-smoothstep(.08,.42,d+.04*swell);
    diffuseColor.rgb *= .88 + .1*swell*fade - .36*smoothstep(8.4,9.,r);
    diffuseColor.rgb += (.65*froth+.22*abs(wave))*fade;
  `, "roughnessFactor = .18 + froth*.42;", `
    normal = normalize(normal + mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*fade);
  `);
}

// Kinematics in metres and seconds, starting .31 m above the waterline.
export const gravity = 9.81;
export const flight = vy => (vy + Math.sqrt(vy*vy+2*gravity*.31))/gravity;
export function fountainSpray() {
  const data = [], phases = [];
  let seed = 1335;
  const rand = () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296);
  function emit(angle, start, reach, velocity, phase, width) {
    data.push(Math.cos(angle), Math.sin(angle), start, reach);
    phases.push(velocity, flight(velocity), phase, width);
  }
  for (let jet=0;jet<18;jet++) {
    for (let i=0;i<120;i++) {
      const fine = i%5===0;
      const spread = fine ? .085 : .006;
      emit(jet*Math.PI/9 + spread*(rand()-.5), .5, 4+(rand()-.5)*spread*8,
        5.28+spread*(rand()-.5)*7, (i+rand()*.5)/120, fine ? .011 : .027);
    }
  }
  for (let i=0;i<720;i++)
    emit(rand()*Math.PI*2,rand()*.11,.18+rand()**2*1.35,6.2+rand()*2.25,rand(),.016+rand()*.036);
  const geometry = new T.InstancedBufferGeometry().copy(new T.OctahedronGeometry(1,0));
  geometry.instanceCount = data.length/4;
  geometry.setAttribute("launch",new T.InstancedBufferAttribute(new Float32Array(data),4));
  geometry.setAttribute("life",new T.InstancedBufferAttribute(new Float32Array(phases),4));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0,2,0),6);
  const material = new T.MeshBasicMaterial({
    color:0xd8f4ff, transparent:true, opacity:.62, depthWrite:false,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.parkTime = time;
    shader.vertexShader = `
      attribute vec4 launch, life;
      uniform float parkTime;
    ` + shader.vertexShader.replace("#include <begin_vertex>", `
      float age = fract(parkTime/life.y + life.z)*life.y;
      float speed = launch.w/life.y;
      vec2 radial = launch.xy;
      vec3 velocity = vec3(radial.x*speed,life.x-${gravity}*age,radial.y*speed);
      vec3 tangent = normalize(velocity);
      vec3 side = vec3(-radial.y,0.,radial.x);
      vec3 centre = vec3(radial.x,0.,radial.y)*(launch.z+speed*age);
      centre.y = .48+life.x*age-${gravity*.5}*age*age;
      vec3 transformed = centre + life.w * (position.x*side + position.z*cross(side,tangent)
        + position.y*tangent*(1.4+.28*length(velocity)));
    `);
  };
  const mesh = new T.Mesh(geometry,material);
  mesh.name = "Fountain spray";
  mesh.position.set(.49,0,56.065);
  return mesh;
}
