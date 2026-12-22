import * as T from "./three.module.min.js";

// Bake a street-level reflection probe once per art revision. The main sky
// dome has a radius of 1800 m, outside the probe's default 100 m far plane.
export function capture(renderer, sky) {
  const reflection = new T.Scene();
  const dome = new T.Mesh(sky.geometry, sky.material);
  dome.scale.setScalar(0.025);
  reflection.add(dome);
  // A stylised street canyon masks the lower sky at grazing angles.
  const shell = new T.SphereGeometry(32, 48, 32);
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader:
      "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 d;
    void main(){
      vec3 ray=normalize(d);
      float block=atan(ray.z,ray.x)*4.45634;
      float id=floor(block);
      float seed=fract(sin(id*4.63)*437.65);
      float height=.17+.56*seed;
      if(abs(ray.z)>.916)height*=.18;
      if(ray.y>height) discard;
      vec3 brick=mix(vec3(.038,.046,.064),vec3(.27,.21,.17),seed);
      vec2 grid=fract(vec2(block*5.,ray.y*26.));
      float pane=step(.32,grid.x)*step(.38,grid.y);
      vec3 facade=mix(brick,vec3(.34,.39,.46),pane*.65);
      vec3 road=vec3(.046,.05,.061);
      gl_FragColor=vec4(ray.y<-.075?road:facade,1.);
    }`,
  });
  reflection.add(new T.Mesh(shell, material));
  const generator = new T.PMREMGenerator(renderer);
  try {
    return generator.fromScene(reflection);
  } finally {
    generator.dispose();
    shell.dispose();
    material.dispose();
  }
}
