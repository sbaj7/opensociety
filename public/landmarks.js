import * as T from "./three.module.min.js";
// Hand-built places, fetched only when somebody gets near them.
// Each file exports build(renderer) returning an Object3D in world metres
// (x east, z south, y up) and may export tick(seconds, camera).
// [file, lots it stands in for, centre, metres at which it appears]
export const SITES = [
  ["empire-state", [778052], [367, -826], 2400],
  ["madison-towers", [954036, 10767], [290, -120], 1500],
  ["times-square", [], [296, -1760], 900],
  ["bryant-park", [556382, 53917, 1271104, 1283805, 1292225, 1292226, 1292227, 1294196, 1294197, 1305358, 1305359, 1305831, 1305832, 1305833, 1305835, 1305841, 1305842], [600, -1430], 1000],
  ["herald-square", [1058794, 831086], [-60, -1070], 900],
  ["grand-central", [49507], [1079, -1303], 900],
  ["midtown-glass", [1213537, 996686], [245, -1650], 1500],
  ["union-square", [962095], [60, 700], 1000],
];
export function landmarks({ scene, renderer, models, refresh, version = "", sites = SITES, load = (url) => import(url) }) {
  const places = sites.map(([file, lots, [x, z], reach]) => ({ file, lots, x, z, reach, state: 0 }));
  let busy = false;
  async function open(place) {
    busy = true;
    place.state = 1;
    try {
      const mod = await load(`./${place.file}.js${version && "?v=" + version}`),
        model = await mod.build(renderer);
      place.root = new T.Group();
      place.root.add(model);
      place.tick = mod.tick;
      scene.add(place.root);
      for (const id of place.lots) {
        models.set(id, model);
        refresh(id);
      }
      place.state = 2;
    } catch (error) {
      // The plain building stays up, so a missing model never leaves a hole.
      console.info("Landmark unavailable", place.file, error.message);
      place.state = 3;
    } finally {
      busy = false;
    }
  }
  return (at, seconds) => {
    let next = null, best = Infinity;
    for (const p of places) {
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (p.state === 0 && d < p.reach && d < best) [next, best] = [p, d];
      if (p.state !== 2) continue;
      p.root.visible = d < p.reach * 1.15;
      if (p.root.visible) p.tick?.(seconds, at);
    }
    // One at a time, so arriving somewhere never stalls the drive.
    if (next && !busy) open(next);
  };
}
