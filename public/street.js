import * as T from "./three.module.min.js";
// Ambient actors are deterministic scenery. They never write player or lot state.
export function streets(scene, roads, sun, renderer, car, home) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, {
    left: -85,
    right: 85,
    bottom: -85,
    top: 85,
    near: 1,
    far: 410,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.00017;
  scene.add(sun.target);
  // Keep the visible sun, reflected highlights and cast shadows on one bearing.
  const sunOffset = new T.Vector3(-140, 106, 120);
  const sky = new T.Mesh(
    new T.SphereGeometry(1800, 40, 24),
    new T.ShaderMaterial({
      uniforms: { sunDirection: { value: sunOffset.clone().normalize() } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 d;void main(){d=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform vec3 sunDirection; varying vec3 d;
 void main(){vec3 p=normalize(d);float a=max(dot(p,sunDirection),0.);
 vec3 sky=mix(vec3(1.,.49,.31),vec3(.075,.23,.52),pow(max(0.,p.y),.53));
 gl_FragColor=vec4(sky+vec3(1.,.62,.24)*(pow(a,14.)*.63+pow(a,1200.)*3.),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  // Glass and metal reflect the same sunset sky.
  const reflection = new T.Scene();
  reflection.add(new T.Mesh(sky.geometry, sky.material));
  scene.environment = new T.PMREMGenerator(renderer).fromScene(reflection).texture;
  const obj = new T.Object3D(),
    color = new T.Color();
  function pool(geometry, capacity) {
    const m = new T.InstancedMesh(
      geometry,
      new T.MeshLambertMaterial(),
      capacity,
    );
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    m.count = 0;
    scene.add(m);
    return {
      m,
      add(x, y, z, w, h, d, angle, c, swing = 0) {
        if (m.count >= capacity) return;
        obj.position.set(x, y, z);
        obj.rotation.set(swing, angle, 0, "YXZ");
        obj.scale.set(w, h, d);
        obj.updateMatrix();
        m.setMatrixAt(m.count, obj.matrix);
        m.setColorAt(m.count++, color.set(c));
      },
      finish() {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      },
    };
  }
  const moving = pool(new T.BoxGeometry(), 2000),
    heads = pool(new T.SphereGeometry(0.5, 10, 8), 220),
    props = pool(new T.BoxGeometry(), 8000),
    leaves = pool(new T.DodecahedronGeometry(0.5, 1), 1600);
  const paths = [];
  for (const [name, pts, width] of roads)
    for (let j = 1; j < pts.length; j++) {
      const [x, z] = pts[j - 1],
        [u, v] = pts[j],
        len = Math.hypot(u - x, v - z);
      if (len < 32) continue;
      const a = (u - x) / len,
        b = (v - z) / len,
        h = Math.atan2(a, b),
        w = (width || (/AVE|BROADWAY|23 ST/.test(name) ? 17 : 9.1)) / 2;
      const point = (s, l) => [x + a * s + b * l, z + b * s - a * l];
      const id = paths.length;
      paths.push({ x, z, u, v, len, h, w, point, id });
      for (let side of [-1, 1]) {
        for (let i = 17; i < len - 12; i += 28) {
          const [X, Z] = point(i, w * side + side * 0.72);
          if (home.contains(X, Z)) continue;
          if ((i + id) % 3) {
            props.add(X, 2.3, Z, 0.31, 4.6, 0.31, h, 0x594338);
            leaves.add(
              X,
              5.2,
              Z,
              4.1,
              5.8,
              4.6,
              h,
              [0x59713c, 0x788438, 0x365747][id % 3],
            );
          } else {
            props.add(X, 3.6, Z, 0.15, 7.2, 0.15, h, 0x373745);
            props.add(
              X - side * b * 0.85,
              7.2,
              Z + side * a * 0.85,
              0.19,
              0.17,
              2,
              h + Math.PI / 2,
              0x343644,
            );
            props.add(
              X - side * b * 1.7,
              7.1,
              Z + side * a * 1.7,
              0.45,
              0.13,
              1,
              h,
              0xffedb7,
            );
          }
        }
        for (let k = -w + 1; k < w; k += 1.1) {
          const [X, Z] = point(side < 0 ? 10 : len - 10, k);
          if (home.contains(X, Z)) continue;
          props.add(X, 0.047, Z, 0.52, 0.012, 3.4, h, 0xe2dcd1);
        }
      }
    }
  props.finish();
  leaves.finish();
  const paint = [0xfab521, 0x43516a, 0xe7e2d9, 0x202433, 0x954431, 0x287381];
  return (pos, build) => {
    sun.position.addVectors(pos, sunOffset);
    sun.target.position.copy(pos);
    sky.position.copy(pos);
    moving.m.count = heads.m.count = 0;
    const time = Date.now() * 0.001;
    if (build) return;
    for (const { x, z, u, v, len, h, w, point, id } of paths) {
      if (
        Math.abs((x + u) / 2 - pos.x) > len / 2 + 140 ||
        Math.abs((z + v) / 2 - pos.z) > len / 2 + 140
      )
        continue;
      for (let n = 0; n < Math.ceil(len / 48); n++) {
        const sign = (n + id) % 2 ? 1 : -1;
        const s = (time * (6 + (id % 5)) + id * 31 + n * 48) % len;
        const [X, Z] = point(sign === 1 ? s : len - s, -sign * 2.2);
        const distance = Math.hypot(X - pos.x, Z - pos.z);
        if (distance < 9 || distance > 125) continue;
        const angle = h + (sign < 0 ? Math.PI : 0);
        const part = (l, y, f, width, height, depth, c) =>
          moving.add(
            X + l * Math.cos(angle) + f * Math.sin(angle),
            y,
            Z - l * Math.sin(angle) + f * Math.cos(angle),
            width,
            height,
            depth,
            angle,
            c,
          );
        const tint = paint[(id + n) % paint.length];
        part(0, 0.62, 0, 1.88, 0.71, 4.48, tint);
        part(0, 1.12, -0.14, 1.65, 0.58, 2.58, 0x273044);
        part(0, 1.43, -0.14, 1.7, 0.09, 2.5, tint);
        if (tint === paint[0]) part(0, 1.62, 0, 0.82, 0.29, 0.38, 0xffedad);
        for (let k of [-1, 1]) {
          part(0.66 * k, 0.75, 2.25, 0.46, 0.13, 0.045, 0xfff2bc);
          part(0.66 * k, 0.76, -2.25, 0.45, 0.13, 0.05, 0xd81928);
          for (let f of [-1.42, 1.42])
            part(0.87 * k, 0.34, f, 0.22, 0.64, 0.68, 0x17151c);
        }
      }
      for (let i = 0; i < Math.ceil(len / 15); i++) {
        let sign = (id + i) % 2 ? 1 : -1,
          s = (time * (1.04 + 0.1 * (i % 6)) + i * 17.24 + id * 19) % len;
        const [X, Z] = point(
          sign === 1 ? s : len - s,
          sign * (w + 1.45 + (i % 3) * 0.42),
        );
        if (Math.hypot(X - pos.x, Z - pos.z) > 68) continue;
        const lift = home.elevation(X, Z);
        const heading = h + (sign < 0 ? Math.PI : 0),
          jacket = paint[(i + id) % 6],
          skin = [0xc68965, 0x78513e, 0xe1af8c][i % 3];
        heads.add(X, 1.63 + lift, Z, 0.26, 0.32, 0.28, heading, skin);
        moving.add(X, 1.14 + lift, Z, 0.42, 0.64, 0.26, heading, jacket);
        for (let side of [-1, 1]) {
          let phase = Math.sin(s * 5) * side * 0.53;
          for (let arm of [true, false]) {
            const swing = arm ? -phase : phase,
              l = side * (arm ? 0.264 : 0.115),
              f = -Math.sin(swing) * 0.32;
            moving.add(
              X + l * Math.cos(heading) + f * Math.sin(heading),
              (arm ? 1.09 : 0.43) + lift,
              Z - l * Math.sin(heading) + f * Math.cos(heading),
              arm ? 0.116 : 0.17,
              arm ? 0.65 : 0.83,
              0.17,
              heading,
              arm ? jacket : 0x28273a,
              swing,
            );
          }
        }
      }
    }
    moving.finish();
    heads.finish();
  };
}
