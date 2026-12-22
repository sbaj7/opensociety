import { finishRoad } from "./road-surface.js?v=1";
import { roadWear } from "./road-wear.js?v=row1";
import * as T from "./three.module.min.js";
import { markings } from "./markings.js?v=rain1";
import { furniture } from "./plaza.js?v=park5";
// The spawn block (5 Ave / Broadway, 22-25 St) from surveyed city geometry.
// Data: runtime/block.mjs. Everything here is scenery, never shared state.
export const CURB = 0.13;

export async function block(scene, look, asphaltMap) {
  const data = await (await fetch("/block.json?v=park5")).json(),
    [x0, z0, x1, z1] = data.region,
    group = new T.Group();
  scene.add(group);
  const contains = (x, z) => x > x0 && x < x1 && z > z0 && z < z1;

  // Rasterised sidewalks, 25 cm cells, so anything can ask for its height.
  const S = 4,
    rasterTop = Math.min(z0,-264),
    canvas = document.createElement("canvas");
  canvas.width = (Math.max(x1,280) - x0) * S;
  canvas.height = (z1 - rasterTop) * S;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  for (const rings of [...data.walk, ...data.park]) {
    ctx.beginPath();
    for (const ring of rings)
      ring.forEach(([x, z], i) =>
        i
          ? ctx.lineTo((x - x0) * S, (z - rasterTop) * S)
          : ctx.moveTo((x - x0) * S, (z - rasterTop) * S),
      );
    ctx.fill("evenodd");
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data,
    raised = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < raised.length; i++) raised[i] = pixels[i * 4 + 3] > 127;
  const elevation = (x, z) =>
    x >= x0 && x < x0 + canvas.width / S && z >= rasterTop && z < z1 &&
    raised[Math.floor((z - rasterTop) * S) * canvas.width + Math.floor((x - x0) * S)]
      ? CURB
      : 0;

  // Flat layers are separated by depth offset as well as millimetres, which
  // keeps them stable from the high Explore camera.
  function material(rank, options) {
    return new T.MeshLambertMaterial({
      ...options,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -10 - rank * 8,
    });
  }
  function sheet(polygons, y, mat, scale = 12) {
    for (const rings of polygons) {
      const [outer, ...holes] = rings.map((r) =>
          r.map(([x, z]) => new T.Vector2(x, -z)),
        ),
        shape = new T.Shape(outer);
      shape.holes = holes.map((h) => new T.Path(h));
      const g = new T.ShapeGeometry(shape);
      g.rotateX(-Math.PI / 2);
      const p = g.attributes.position,
        uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++)
        uv.setXY(i, p.getX(i) / scale, p.getZ(i) / scale);
      if (mat.aoMap) {
        const world = new T.BufferAttribute(new Float32Array(p.count * 2), 2);
        for (let i = 0; i < p.count; i++) world.setXY(i, p.getX(i), p.getZ(i));
        g.setAttribute("uv1", world);
      }
      const m = new T.Mesh(g, mat);
      m.position.y = y;
      m.receiveShadow = true;
      group.add(m);
    }
  }
  const lift = (material, rank) =>
    Object.assign(material, {
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -10 - rank * 8,
    });
  sheet(
    [[[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]]],
    0.022,
    lift(look.ground(0xa8a39b), 0),
  );
  sheet(data.road, 0.026, lift(finishRoad(new T.MeshStandardMaterial({
    map: asphaltMap, aoMap: roadWear(data.region),
  })), 1));
  // Pedestrian plazas are street level: tan epoxy gravel over old roadway.
  const gravel = material(2, { map: asphaltMap });
  // Pale resin-bound aggregate, with smaller grains than the traffic lanes.
  gravel.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      float fleck = texture2D(map, vMapUv * 3.3).r;
      float mottling = texture2D(map, vMapUv * .74).r;
      diffuseColor.rgb *= vec3(.48,.412,.326) * clamp(.73 + 2.4*fleck + 1.1*mottling,.65,1.38);
    `);
  };
  sheet(data.plaza, 0.03, gravel);
  sheet(data.median, 0.031, gravel);
  // Worth Square is paved; Madison Square is lawn under the surveyed paths.
  const [worth, ...lawns] = data.park;
  sheet([worth], CURB, lift(look.ground(0xb5aea4), 6));
  sheet(lawns, CURB, material(6, { color: 0x4c5f30 }));
  sheet(data.walk, CURB + 0.01, lift(look.ground(0xc9c3ba), 7));

  markings(group, (rank, painted, map) =>
    material(
      rank,
      painted
        ? { map: asphaltMap, vertexColors: true }
        : { map, transparent: true, depthWrite: false },
    ),
  );

  // Granite curb faces around every raised edge.
  const pos = [],
    face = (a, b) => {
      // Region cuts are not real edges.
      for (const [k, v] of [[0, x0], [0, x1], [1, z0], [1, z1]])
        if (Math.abs(a[k] - v) < 0.02 && Math.abs(b[k] - v) < 0.02) return;
      const A = [a[0], 0, a[1]],
        B = [a[0], CURB + 0.01, a[1]],
        C = [b[0], CURB + 0.01, b[1]],
        D = [b[0], 0, b[1]];
      pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    };
  for (const rings of [...data.walk, ...data.park])
    for (const r of rings) r.forEach((p, i) => face(p, r[(i + 1) % r.length]));
  const curb = new T.BufferGeometry();
  curb.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  curb.computeVertexNormals();
  group.add(
    new T.Mesh(
      curb,
      new T.MeshLambertMaterial({ color: 0xaaa69f, side: T.DoubleSide }),
    ),
  );
  const { signals, people } = furniture(group, data, elevation);
  return { signals, people, group, data, contains, elevation };
}
