import { streamedActivity } from "./stream-activity.js";
import { footpath } from "./footpaths.js";
import { shadowTracker } from "./shadow-grid.js";
import { PARKED, WALKS, oneWay, route, traffic as signalled } from "./signals.js?v=exit1";
import { vehicles, liveFleet, liveHeavy, onVehicleChange, registerWalker } from "./vehicle-live.js?v=4";
import { crowd, sitting, standing } from "./people.js?v=sit1";
import { sky as dome } from "./sky.js?v=cloud1";
import { grove } from "./trees.js?v=leaf1";
import * as T from "./three.module.min.js";
// Ambient actors are deterministic scenery. They never write player or lot state.
export function streets(scene, roads, sun, renderer, car, home, mobile = false) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(mobile ? 768 : 1536);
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
  const trackSun = shadowTracker(sun, sunOffset);
  const sky = dome(sunOffset.clone().normalize());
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
  registerWalker();
  const people = crowd(scene),
    props = pool(new T.BoxGeometry(), 8000),
    trees = [];
  const cars = liveFleet(scene);
  const paths = [];
  const nearby = streamedActivity(roads, home);
  function* activePaths(pos) {
    yield* paths;
    yield* nearby(pos);
  }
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
            const n = i * 7 + id * 13;
            trees.push([X, 0, Z, 7.4 + (n % 5) * 0.7, [0x5f7a3a, 0x7b8a3c, 0x4e6d3a, 0x6f8238][n % 4]]);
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
  scene.add(grove(trees, { cards: 110, size: 0.21, cell: 140 }));
  const trucks = liveHeavy(scene),
    drive = signalled(),
    MIX = ["sedan", "taxi", "suv", "sedan", "suv", "van", "taxi", "sedan"],
    TYPE = { sedan: 0, suv: 1, taxi: 2 },
    BODY = [0x0f1113, 0xdadcdc, 0x3c4146, 0x8c9194, 0x16243c, 0x5c1318, 0x121416, 0xc9cbca],
    walks = WALKS.flatMap((ring, k) => {
      const count = Math.ceil(route([...ring, ring[0]]).length / 9);
      const paths = new Map();
      return Array.from({ length: count }, (_, i) => {
        const way = (i + k) % 2 ? 1 : -1, offset = ((i * 7) % 5) * .32 * way;
        if (!paths.has(offset)) paths.set(offset, footpath(ring, offset));
        return { path: paths.get(offset), way, id: i + k * 4,
          speed: 1.1 + .09 * (i % 6), phase: i * 11.3 + k * 7 };
      });
    });
  // Separate sidewalk circuits keep walkers out of the racks and the lobby.
  for(const [index,ring] of madisonPaths.entries()){
    const path=footpath(ring);
    const count=index===0?8:5;
    for(let i=0;i<count;i++) walks.push({
      path,way:1,id:310+i+index*12,speed:index===0?1.31:1.14,
      phase:(i+.19*Math.sin(i*5.7))*path.length/count
    });
  }
  function vehicle(kind, x, z, angle, tint, braking = false) {
    const type = TYPE[kind];
    trucks.add(type === undefined ? kind : type === 1 ? "suv" : "car", x, 0, z, angle, tint, braking);
    if (type !== undefined)
      cars.add(x, 0, z, angle, kind === "taxi" ? 0xf2a90f : BODY[tint % 8], type);
  }
  function person(X, Z, heading, i, s, pos) {
    const distance = Math.hypot(X - pos.x, Z - pos.z);
    if (distance < 90)
      people.add(X, home.elevation(X, Z), Z, heading, i, s, distance, vehicles.walkers.pose);
  }
  return (pos, build, drivers = []) => {
    trackSun(pos);
    sky.position.copy(pos);
    people.begin();
    cars.reset();
    trucks.begin();
    const time = Date.now() * 0.001;
    if (build) {
      // Clear the last street-level frame before the aerial view.
      cars.finish();
      trucks.finish();
      return;
    }
    for (const { x, z, u, v, len, h, w, point, id, way, local } of activePaths(pos)) {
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
        if (d < 230) vehicle(kind, x, z, angle, tint, braking);
      }, drivers);
      PARKED.forEach(([x, z, dx, dz], i) =>
        vehicle(MIX[(i * 5 + 1) % 8], x, z, Math.atan2(dx, dz), i * 5 + 2),
      );
      for (const { x, y, z, heading, id, sit, talking } of home.people) {
        const d = Math.hypot(x - pos.x, z - pos.z);
        if (d < 90)
          people.add(x, y, z, heading, id, 0, d, sit ? sitting(time, id) : standing(time, id, talking));
      }
      for (const { path, way, speed, phase, id } of walks) {
        const travelled = time * speed + phase;
        const [x, z, heading] = path.at(way * travelled, way);
        person(x, z, heading, id, travelled, pos);
      }
    }
    trucks.finish();
    cars.finish();
    people.finish();
  };
}

// The first path faces the storefronts, the second follows the bicycle tails.
export const madisonPaths=[
  [[56.96,-165.6],[61.45,-202.8],[62.75,-202.45],[58.78,-165.15]],
  [[73.08,-175],[75.46,-198.8],[76.38,-198.6],[74.1,-174.7]],
];
