import * as T from "./three.module.min.js";
// Hand-built places, fetched only when somebody gets near them.
// Each file exports build(renderer) returning an Object3D in world metres
// (x east, z south, y up) and may export tick(seconds, camera).
// [file, lots it stands in for, centre, metres at which it appears]
export const SITES = [
  ["east23", [702116,289399,332429,756986], [143,23], 530],
  ["met-north", [1273168,1115385], [297,-58], 1150],
  ["worth-north", [748423], [112,-274], 850],
  ["one-madison", [1107079], [162, 41], 1350],
  ["one-madison-ave", [1114315], [258, 12], 1050],
  ["madison-west", [367681], [34, -192], 850],
  ["madison-bikes", [], [71, -186], 210],
  ["cooper-union", [34518], [-38, 1292], 850],
  ["wash-row", [491906, 398218, 139792, 648218, 503058, 136737], [-495, 1110], 510],
  ["wash-arch", [442932], [-599.53, 1084.055], 800],
  ["wash-park", [], [-629.46, 1131.46], 650],
  ["empire-state", [778052], [367, -826], 2400],
  ["madison-towers", [954036, 10767], [290, -120], 1500],
  ["bryant-park", [556382, 53917, 1271104, 1283805, 1292225, 1292226, 1292227, 1294196, 1294197, 1305358, 1305359, 1305831, 1305832, 1305833, 1305835, 1305841, 1305842], [600, -1430], 1000],
  ["midtown-glass", [1213537, 996686], [245, -1650], 1500],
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
        // A single module can supply independently editable buildings.
        models.set(id, model.getObjectByName("lot-" + id) || model);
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

// The original Flatiron restoration is itself a persisted edit. Any later
// revision, including a paint-only change, belongs to the player.
export function showLandmark(l) {
  if (l.tiers?.length || (l.height ?? l.h) !== l.h) return false;
  return !l.rev || (l.id === 507159 && l.rev === 2 && l.height === 92 && l.color === "#d9b6a4");
}
