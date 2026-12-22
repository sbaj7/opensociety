import { heavy } from "./vehicles.js?v=b5";
import { PARKED, WALKS, oneWay, route, traffic as signalled } from "./signals.js?v=b5";
import { vehicles, liveFleet, onVehicleChange } from "./vehicle-live.js?v=2";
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
  let env = vehicles.reflections.capture(renderer,sky);
  scene.environment = env.texture;
  onVehicleChange("reflections", mod => {
    const next = mod.capture(renderer,sky);
    if(!next?.texture) throw Error("Invalid reflection map");
    scene.environment = next.texture;
    env.dispose();
    env = next;
  });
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
  const moving = pool(new T.BoxGeometry(), 2400),
    heads = pool(new T.SphereGeometry(0.5, 10, 8), 220),
    props = pool(new T.BoxGeometry(), 8000),
    leaves = pool(new T.DodecahedronGeometry(0.5, 1), 1600);
  const cars = liveFleet(scene);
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
      const one = oneWay(name),
        way = one ? Math.sign(one[0] * a + one[1] * b) : 0,
        // Segments the surveyed block drives itself.
        local = [0, 0.25, 0.5, 0.75, 1].some((f) =>
          home.contains(x + (u - x) * f, z + (v - z) * f),
        );
      paths.push({ x, z, u, v, len, h, w, point, id, way, local });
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
  const trucks = heavy(scene),
    drive = signalled(),
    MIX = ["sedan", "taxi", "suv", "sedan", "suv", "van", "taxi", "sedan"],
    TYPE = { sedan: 0, suv: 1, taxi: 2 },
    BODY = [0x0f1113, 0xdadcdc, 0x3c4146, 0x8c9194, 0x16243c, 0x5c1318, 0x121416, 0xc9cbca],
    walks = WALKS.map((ring) => {
      const road = route([...ring, ring[0]]);
      return { road, count: Math.ceil(road.length / 9) };
    });
  function vehicle(kind, x, z, angle, tint, braking = false) {
    const type = TYPE[kind];
    trucks.add(type === undefined ? kind : type === 1 ? "suv" : "car", x, 0, z, angle, tint, braking);
    if (type !== undefined)
      cars.add(x, 0, z, angle, kind === "taxi" ? 0xf2a90f : BODY[tint % 8], type);
  }
  function person(X, Z, heading, i, s, pos) {
    if (Math.hypot(X - pos.x, Z - pos.z) > 90) return;
    const lift = home.elevation(X, Z),
      jacket = paint[i % 6],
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
  return (pos, build) => {
    sun.position.addVectors(pos, sunOffset);
    sun.target.position.copy(pos);
    sky.position.copy(pos);
    moving.m.count = heads.m.count = 0;
    cars.reset();
    trucks.begin();
    const time = Date.now() * 0.001;
    if (build) {
      // Clear the last street-level frame before the aerial view.
      cars.finish();
      trucks.finish();
      return;
    }
    for (const { x, z, u, v, len, h, w, point, id, way, local } of paths) {
      if (
        Math.abs((x + u) / 2 - pos.x) > len / 2 + 140 ||
        Math.abs((z + v) / 2 - pos.z) > len / 2 + 140
      )
        continue;
      for (let n = 0; !local && n < Math.ceil(len / 48); n++) {
        // One-way streets use both lanes; two-way streets keep right.
        const sign = way || ((n + id) % 2 ? 1 : -1),
          lane = way ? (n % 2 ? 1.7 : -1.7) : -sign * 2.2,
          s = (time * (6 + (id % 5)) + id * 31 + n * 48) % len,
          [X, Z] = point(sign === 1 ? s : len - s, lane),
          distance = Math.hypot(X - pos.x, Z - pos.z);
        if (distance < 4.5 || distance > 150) continue;
        vehicle(MIX[(id * 3 + n) % 8], X, Z, h + (sign < 0 ? Math.PI : 0), id + n * 3);
      }
      for (let i = 0; i < Math.ceil(len / 15); i++) {
        let sign = (id + i) % 2 ? 1 : -1,
          s = (time * (1.04 + 0.1 * (i % 6)) + i * 17.24 + id * 19) % len;
        const [X, Z] = point(
          sign === 1 ? s : len - s,
          sign * (w + 1.45 + (i % 3) * 0.42),
        );
        if (!home.contains(X, Z))
          person(X, Z, h + (sign < 0 ? Math.PI : 0), i + id, s, pos);
      }
    }
    // The surveyed block: signalled lanes, kerbside cars and walkers.
    if (Math.hypot(pos.x - 40, pos.z + 79) < 330) {
      home.signals(time);
      drive(time, (x, z, angle, { kind, tint }, braking) => {
        const d = Math.hypot(x - pos.x, z - pos.z);
        if (d > 4.5 && d < 230) vehicle(kind, x, z, angle, tint, braking);
      });
      PARKED.forEach(([x, z, dx, dz], i) =>
        vehicle(MIX[(i * 5 + 1) % 8], x, z, Math.atan2(dx, dz), i * 5 + 2),
      );
      walks.forEach(({ road, count }, k) => {
        for (let i = 0; i < count; i++) {
          const way = (i + k) % 2 ? 1 : -1,
            t = (time * (1.1 + 0.09 * (i % 6)) + i * 11.3 + k * 7) % road.length,
            s = way > 0 ? t : road.length - t,
            [x, z] = road.point(s),
            [u, v] = road.point((s + way * 0.6 + road.length) % road.length),
            a = Math.atan2(u - x, v - z),
            off = ((i * 7) % 5) * 0.32;
          person(x - Math.cos(a) * off, z + Math.sin(a) * off, a, i + k * 4, t, pos);
        }
      });
    }
    trucks.finish();
    cars.finish();
    moving.finish();
    heads.finish();
  };
}
