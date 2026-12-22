import {societyUI} from "./society-ui.js?v=intro1";
import { nightFlight } from "./night-flight.js";
import { details } from "./flatiron-detail.js";
import { touchDrive } from "./touch-drive.js";
import { createCurbs } from "./midtown-curbs.js?v=paint2";
import { districtName } from "./areas.js";
import { decorateMidtown, removeMidtown } from "./midtown-signs.js";
import { rearMirror } from "./rear-mirror.js?v=2";
import { cockpit, driverCamera } from "./driver-camera.js?v=dials1";
import { vehicles, watchVehicles } from "./vehicle-live.js?v=4";
import { bindAgentCopy } from "./agent-copy.js?v=civic1";
import { asphalt } from "./asphalt.js";
import { measure } from "./street-level.js?v=town1";
import { shopClock } from "./shopfront.js?v=town1";
import { surfaces } from "./textures.js?v=street6";
import { block } from "./block.js?v=park5";
import { landmarks, showLandmark, SITES } from "./landmarks.js?v=street6";
import { LOOKS, MODELS } from "./neighbours.js?v=park4";
import { streamTiles } from "./tiles.js?v=ahead1";
import { installations } from "./frames.js?v=rules1";
import { post } from "./post.js?v=rain1";
import { streets } from "./street.js?v=park4";
const world = await (await fetch("/world.json")).json();
import { connect, orient, turnDelta } from "./online.js?v=civic1";

import * as T from "./three.module.min.js";
const $ = (id) => document.getElementById(id),
  { lots, roads } = await (await fetch(world.geometry)).json(),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(65, 1, 0.15, 2400),
  r = new T.WebGLRenderer({ antialias: false }); // post.js multisamples
r.domElement.id = "scene";
document.body.append(r.domElement);
if (new URLSearchParams(location.search).get("capture") === "1")
  import("./clip.js").then(({ enableClips }) => enableClips(r.domElement));
const mobile = matchMedia("(any-pointer: coarse), (max-width: 680px), (max-height: 500px)").matches;
const picture = post(r, new URLSearchParams(location.search).has("cam"), mobile);
onresize = () => {
  r.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
};
onresize();
scene.background = new T.Color(0xffc3a6);
scene.fog = new T.FogExp2(0xffaf96, 0.0021);
// Shade is lit by open sky above and warm pavement and masonry below.
scene.add(new T.HemisphereLight(0xcfdcf2, 0xb8a48c, 1.32));
const sun = new T.DirectionalLight(0xffc18a, 3.5);
sun.position.set(-5, 4, 2);
scene.add(sun);
const pavement = asphalt(r);
const cube = new T.BoxGeometry(),
  box = (x, y, z, w, h, d, color, parent = scene) => {
    let m = new T.Mesh(
      cube,
      color === pavement ? pavement : new T.MeshLambertMaterial({ color }),
    );
    m.receiveShadow = true;
    m.castShadow = parent !== scene;
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
const look = surfaces(r, pavement.map);
const ground = new T.Mesh(cube, look.ground(0xc9c3ba));
ground.scale.set(2600, 0.4, 2600);
ground.receiveShadow = true;
scene.add(ground);
const home = await block(scene, look, pavement.map);
// Surveyed curb-to-curb widths and lane counts from runtime/widths.mjs.
const curbs = createCurbs(scene);
const roadWidth = (road) =>
  road[2] || (/AVE|BROADWAY|23 ST/.test(road[0]) ? 17 : 9.1);
function addRoad(road, seed = false) {
  const [, pts, , lanes = 1, park = 2, oneWay = 1] = road,
    width = roadWidth(road),
    rank = width < 11 ? 0 : width < 15 ? 1 : width < 19 ? 2 : 3,
    group = new T.Group();
  scene.add(group);
  if (!seed) {
    roads.push(road);
    curbs.add(road);
  }
  for (let i = 1; i < pts.length; i++) {
    const [x, z] = pts[i - 1],
      [u, v] = pts[i];
    if (Math.hypot(u - x, v - z) < 0.05) continue;
    // The spawn block draws its own surveyed roadway.
    if (home.contains(x, z) && home.contains(u, v)) continue;
    const m = new T.Mesh(
      look.roadGeometry(pts[i - 1], pts[i], width, lanes, park, oneWay),
      look.roadMaterial(rank),
    );
    m.receiveShadow = true;
    group.add(m);
  }
  return { group, road };
}
function removeRoad({ group, road }) {
  curbs.remove(road);
  roads.splice(roads.indexOf(road), 1);
  scene.remove(group);
  group.children.forEach((m) => m.geometry.dispose());
}
for (const road of roads) addRoad(road, true);
const byId = new Map();
// Detailed landmarks stand until a shared edit rebuilds their lot.
const models = new Map(MODELS.map(([id, build]) => [id, build(r)]));
for (const model of models.values()) scene.add(model);
function landmark(l) {
  decorateMidtown(l);
  const model = models.get(l.id);
  if (!model) return;
  model.visible = showLandmark(l);
  l.m.visible = !model.visible;
}
const changes = new Map();
function addLot(l, seed = false) {
  if (!seed) lots.push(l);
  const shape = new T.Shape(l.p.map(([x, z]) => new T.Vector2(x, -z))),
    g = new T.ExtrudeGeometry(shape, { depth: l.h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.computeBoundingBox();
  measure(g, l.id, l.h);
  // Towers lean to curtain wall; low lots to brick and brownstone.
  const pick = (l.id * 2654435761) >>> 0;
  l.style =
    l.h > 70 && pick % 3
      ? 2
      : l.h > 40
        ? [1, 3, 2, 1][pick % 4]
        : [0, 0, 3, 4, 1][pick % 5];
  const tints = look.styles[l.style].tints;
  l.base = tints[(pick >>> 4) % tints.length];
  if (LOOKS[l.id]) [l.style, l.base] = LOOKS[l.id];
  l.m = new T.Mesh(g, materials(l, l.base));
  l.m.userData.id = l.id;
  l.m.castShadow = l.m.receiveShadow = true;
  scene.add(l.m);
  byId.set(l.id, l);
  landmark(l);
  if (changes.has(l.id)) apply(changes.get(l.id));
}
function materials(l, color) {
  return [look.roofMaterial(0xa9a6a2), look.wall(l.style, color)];
}
function removeLot(l) {
  removeMidtown(l);
  byId.delete(l.id);
  lots.splice(lots.indexOf(l), 1);
  for (const mesh of [l.m, ...(l.parts || [])]) {
    scene.remove(mesh);
    mesh.material.forEach((m) => m.dispose());
  }
  l.m.geometry.dispose();
}
for (const l of lots) addLot(l, true);
const retireDetails = details(scene,lots,new Set([...models.keys(),...SITES.flatMap(s=>s[1])]),mobile);
const updateFlight = nightFlight(scene,byId);
const places = landmarks({
  scene, renderer: r, models, version: "msw2",
  refresh: (id) => byId.has(id) && landmark(byId.get(id)),
});
const stream = streamTiles({
    world,
    lots,
    roads,
    byId,
    addLot,
    addRoad,
    removeLot,
    removeRoad,
  }),
  exhibits = installations(
    scene,
    (id) => session.join(id),
    (key) => session.key(key),
  );
const car = vehicles.coupe.coupe(0xc32323);
scene.add(car, cam);
let interior, reflect;
ground.onBeforeRender = shopClock;
const ambience = streets(scene, roads, sun, r, car, home, mobile);
let driverView = new URLSearchParams(location.search).get("view") === "driver",
  chase = world.spawn[2],
  yaw = chase,
  v = 0,
  build = false,
  keys = {},
  drag,
  zoom = 320;
car.position.set(world.spawn[0], 0, world.spawn[1]);
const focus = new T.Vector3();
bindAgentCopy($("create"), $("message"), () => (build ? focus : car.position));
$("reset").onclick = () => {
  if (build) toggle();
  session.reset();
  $("reset").blur();
};
$("action").onclick = () => {
  session.action();
  $("action").blur();
};
// Capture just the WebGL scene, without browser chrome or HUD controls.
function savePhoto() {
  picture.render(scene, cam);
  r.domElement.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "opensociety-" + Date.now() + ".jpg";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }, "image/jpeg", 0.96);
}
onkeydown = (e) => {
  const key = e.key.toLowerCase();
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
  if (key === "p" && !e.repeat && !exhibits.accepts(key)) {
    savePhoto();
    return;
  }
  if (key === "escape" && !e.repeat) {
    if (build) toggle();
    if (exhibits.joined()) session.join(null);
    return;
  }
  if (!build && !e.repeat) {
    if (key === "e" && !$("action").hidden) session.action();
    else if (exhibits.accepts(key)) session.key(key);
    else if (key === "c") driverView = !driverView;
  }
  if (key.startsWith("arrow") || key === " ") e.preventDefault();
  keys[key] = true;
};
onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
const touch = touchDrive($("touch"));
$("camera").onclick = () => {
  driverView = !driverView;
  $("camera").blur();
};
function clearInput() {
  touch.clear();
  keys = {};
  drag = null;
}
window.addEventListener("orientationchange", clearInput);
function toggle() {
  if(build&&visiting){visiting=false;zoom=320;}
  build = !build;
  clearInput();
  focus.copy(car.position);
  document.body.classList.toggle("building", build);
  $("tools").hidden = $("reticle").hidden = !build;
  $("mode").textContent = build ? "Drive" : "Explore";
  $("mode").blur();
  scene.fog.density = build ? 0.0004 : 0.0021;
  r.domElement.style.cursor = build ? "grab" : "default";
}
$("mode").onclick = toggle;
function scale(n) {
  zoom = T.MathUtils.clamp(zoom * n, visiting?10:160, 900);
}
$("plus").onclick = () => scale(0.8);
$("minus").onclick = () => scale(1.25);
r.domElement.onwheel = (e) => {
  if (build) scale(Math.exp(e.deltaY * 0.001));
};
r.domElement.onpointerdown = (e) => {
  if (build) {
    drag = e;
    r.domElement.setPointerCapture(e.pointerId);
  }
};
r.domElement.onpointermove = (e) => {
  if (build && drag?.pointerId === e.pointerId) {
    const m = (zoom * 1.32) / innerHeight;
    focus.x -= (e.clientX - drag.clientX) * m;
    focus.z -= (e.clientY - drag.clientY) * m;
    drag = e;
  }
};
r.domElement.onlostpointercapture = () => (drag = null);
function apply(row) {
  if (changes.get(row.lot)?.rev > row.rev) return;
  changes.set(row.lot, row);
  let l = byId.get(row.lot);
  if (!l || l.rev >= row.rev) return;
  Object.assign(l, row);
  retireDetails(l.id);
  for (const mesh of l.parts || []) {
    scene.remove(mesh);
    mesh.material.forEach((m) => m.dispose());
  }
  l.parts = [];
  const levels = row.tiers?.length
    ? row.tiers
    : [{ height: row.height || 0.12, scale: 1, color: row.color }];
  let base = 0;
  const center = l.m.geometry.boundingBox.getCenter(new T.Vector3());
  for (const [i, t] of levels.entries()) {
    const mesh = i ? new T.Mesh(l.m.geometry, materials(l, t.color)) : l.m;
    mesh.scale.set(t.scale, t.height / l.h, t.scale);
    mesh.position.set(center.x * (1 - t.scale), base, center.z * (1 - t.scale));
    mesh.userData.id = l.id;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.material.forEach((m) => m.color.set(t.color));
    if (i) {
      scene.add(mesh);
      l.parts.push(mesh);
    }
    base += t.height;
  }
  landmark(l);
}
let visiting=false;
const refreshSociety=societyUI(scene,(x,z)=>{
  if(!build)toggle();
  fixed=null;
  visiting=true;
  focus.set(x,0,z);
  zoom=18;
});
const session = connect({
  refreshSociety,
  elevation: home.elevation,
  exhibits,
  scene,
  car,
  apply,
  endpoint: world.players,
  clearInput,
  status: $("status"),
});
watchVehicles();
const c = $("map").getContext("2d"),
  clock = new T.Clock(),
  pos = car.position;
// ?cam=x,y,z,toX,toY,toZ,fov pins the camera for checks against photographs.
let fixed = new URLSearchParams(location.search)
  .get("cam")
  ?.split(",")
  .map(Number);
let lastMap = -Infinity;
function frame() {
  let dt = Math.min(0.06, clock.getDelta()),
    k = (a, b) => +!!(keys[a] || keys[b] || touch.held(a)),
    s = k("w", "arrowup") - k("s", "arrowdown"),
    t = k("d", "arrowright") - k("a", "arrowleft");
  const body = session.step(
    dt,
    build ? 0 : s,
    build ? 0 : t,
    build || keys[" "] || touch.held(" "),
  );
  v = body?.speed ?? 0;
  if (body) {
    const f = 1 - Math.exp(-dt * 22);
    car.visible = !body.hidden;
    pos.y += ((body.y ?? 0) + home.elevation(pos.x, pos.z) - pos.y) * f;
    pos.x += (body.x - pos.x) * f;
    pos.z += (body.z - pos.z) * f;
    yaw = orient(car, body, dt, f);
  }
  let dx, dz;
  chase += turnDelta(chase, body?.heading ?? yaw) * (1 - Math.exp(-dt * 6));
  dx = -Math.sin(chase);
  dz = -Math.cos(chase);
  const seated = driverView && !build && !fixed && !body?.hidden;
  if (interior) interior.root.visible = seated;
  if (seated) {
    driverCamera(cam, car, yaw);
    interior ??= cockpit(cam);
    reflect ??= rearMirror(interior.root);
    interior.update(v, yaw, body?.braking);
    const lock = (body?.steer ?? 0) * 13;
    interior.wheel.rotation.z += (lock - interior.wheel.rotation.z) * (1 - Math.exp(-dt * 22));
  }
  else {
    cam.near = 0.15;
    cam.fov = build ? 65 : (cam.aspect < .8 ? 74 : 58) + Math.min(16, Math.abs(v) * .36);
    cam.updateProjectionMatrix();
  }
  const target = fixed ? cam.position : build ? focus : pos;
  if (build) {
    const [a, b, c, d] = world.coverage;
    focus.x = T.MathUtils.clamp(focus.x + t * dt * zoom * 0.7, a, c);
    focus.z = T.MathUtils.clamp(focus.z - s * dt * zoom * 0.7, b, d);
    $("location").textContent =
      "X " + Math.round(focus.x) + " · Z " + Math.round(focus.z);
    if(visiting){
      cam.position.set(focus.x+.34*zoom, .42*zoom, focus.z+.79*zoom);
      cam.lookAt(focus.x,2.4,focus.z);
    }else{
      cam.position.set(focus.x, zoom, focus.z + zoom * 0.24);
      cam.lookAt(focus);
    }
  } else if (!seated) {
    const distance = cam.aspect < .8 ? 10.5 : 8;
    cam.position.set(pos.x - dx * distance, pos.y + (cam.aspect < .8 ? 4.3 : 3.4), pos.z - dz * distance);
    cam.lookAt(pos.x + dx * 5, pos.y + 1.55, pos.z + dz * 5);
  }
  if (fixed) {
    cam.fov = fixed[6] || 65;
    cam.updateProjectionMatrix();
    cam.position.set(...fixed.slice(0, 3));
    cam.lookAt(...fixed.slice(3, 6));
  }
  ground.position.set(target.x, -0.2, target.z);
  const travel = yaw - (body?.slip ?? 0);
  const speed = build || fixed ? 0 : v;
  stream(target.x, target.z, -Math.sin(travel) * speed, -Math.cos(travel) * speed);
  places(cam.position, performance.now() / 1000);
  updateFlight(cam.position);
  const drivers = [...session.peers.values()].map((p) => p.target);
  if (body) drivers.push(body);
  ambience(target, build, drivers.filter((d) => !d.hidden));
  exhibits.update(dt, pos, build);
  for (const { mesh, target: peer } of session.peers.values()) {
    const x = mesh.position.x - pos.x,
      z = mesh.position.z - pos.z,
      along = x * dx + z * dz;
    mesh.visible =
      !peer.hidden &&
      Math.hypot(x, z) > 3.9 &&
      (seated || build || along > 0 || along < -10 || Math.abs(x * dz - z * dx) > 2);
  }
  $("district").textContent =
    districtName(target.x, target.z);
  if (seated) reflect(r, scene, car, cam, yaw, performance.now());
  picture.render(scene, cam);
  $("speed").textContent = Math.round(Math.abs(v) * 2.237);
  requestAnimationFrame(frame);
  if (build || (mobile && performance.now() - lastMap < 100)) return;
  lastMap = performance.now();
  c.fillStyle = "#211f30";
  c.fillRect(0, 0, 170, 150);
  c.save();
  c.translate(85, 75);
  c.scale(0.5, 0.5);
  c.translate(-pos.x, -pos.z);
  c.beginPath();
  for (let [, pts] of roads)
    pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
  c.strokeStyle = "#847d91";
  c.lineWidth = 12;
  c.stroke();
  for (let { mesh } of session.peers.values()) {
    c.fillStyle = "#57ffd6";
    c.beginPath();
    c.arc(mesh.position.x, mesh.position.z, 9, 0, 7);
    c.fill();
  }
  c.restore();
  c.save();
  c.translate(85, 75);
  c.rotate(-yaw);
  c.fillStyle = "#ff6047";
  c.beginPath();
  c.moveTo(0, -10);
  c.lineTo(8, 9);
  c.lineTo(0, 5);
  c.lineTo(-8, 9);
  c.fill();
  c.restore();
  c.fillStyle = "white";
  c.fillRect(10, 137, 50, 2);
  c.fillText("100 m", 10, 132);
}
frame();
