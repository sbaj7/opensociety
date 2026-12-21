import { asphalt } from "./asphalt.js";
import { streamTiles } from "./tiles.js?v=5557d19";
import { installations } from "./frames.js?v=5557d19";
import { streets } from "./street.js?v=5557d19";
const world = await (await fetch("/world.json")).json();
import { connect } from "./online.js?v=5557d19";

import * as T from "./three.module.min.js";
const $ = (id) => document.getElementById(id),
  { lots, roads } = await (await fetch(world.geometry)).json(),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(65, 1, 0.15, 2400),
  r = new T.WebGLRenderer({ antialias: true });
r.domElement.id = "scene";
document.body.append(r.domElement);
onresize = () => {
  r.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
};
onresize();
scene.background = new T.Color(0xffc3a6);
scene.fog = new T.FogExp2(0xffaf96, 0.003);
scene.add(new T.HemisphereLight(0xbad6ff, 0xa293bf, 1.32));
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
const ground = box(0, -0.2, 0, 2600, 0.4, 2600, 0x988984);
function addRoad(road, seed = false) {
  const [name, pts] = road,
    group = new T.Group();
  scene.add(group);
  if (!seed) roads.push(road);

  for (let i = 1; i < pts.length; i++) {
    let [x, z] = pts[i - 1],
      [a, b] = pts[i],
      len = Math.hypot(a - x, b - z),
      angle = Math.atan2(a - x, b - z);
    box(
      (a + x) / 2,
      0.01 + (name?.includes("AVE") ? 0.005 : 0),
      (z + b) / 2,
      /AVE|BROADWAY|23 ST/.test(name) ? 16 : 10,
      0.02,
      len + 6,
      pavement,
      group,
    ).rotation.y = angle;
    box(
      (a + x) / 2,
      0.03,
      (z + b) / 2,
      0.16,
      0.01,
      len,
      0xffbd52,
      group,
    ).rotation.y = angle;
  }
  for (const m of group.children) m.castShadow = false;
  return { group, road };
}
function removeRoad({ group, road }) {
  roads.splice(roads.indexOf(road), 1);
  scene.remove(group);
  group.children.forEach((m) => {
    if (m.material !== pavement) m.material.dispose();
  });
}
for (const road of roads) addRoad(road, true);
const tile = document.createElement("canvas");
tile.width = tile.height = 256;
const ct = tile.getContext("2d");
ct.fillStyle = "#fff";
ct.fillRect(0, 0, 256, 256);
for (let i = 0; i < 256; i += 32)
  for (let j = 0; j < 256; j += 32) {
    ct.fillStyle = "#baaca3";
    ct.fillRect(i, j, 32, 2);
    ct.fillStyle = Math.random() < 0.18 ? "#fff0aa" : "#414862";
    ct.fillRect(i + 6, j + 5, 20, 23);
    ct.fillStyle = "#222434";
    ct.fillRect(i + 6, j + 5, 20, 3);
    ct.fillRect(i + 15, j + 5, 1, 22);
  }
let tex = new T.CanvasTexture(tile);
tex.wrapS = tex.wrapT = T.RepeatWrapping;
tex.repeat.set(1 / 24, 1 / 28);
tex.colorSpace = T.SRGBColorSpace;
const byId = new Map();
const changes = new Map();
function addLot(l, seed = false) {
  if (!seed) lots.push(l);
  const shape = new T.Shape(l.p.map(([x, z]) => new T.Vector2(x, -z))),
    g = new T.ExtrudeGeometry(shape, { depth: l.h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.computeBoundingBox();
  l.base = ["#dfa38a", "#edd6b7", "#bc8175", "#adbed2", "#d9b6a4"][l.id % 5];
  l.m = new T.Mesh(g, [
    new T.MeshLambertMaterial({ color: l.base }),
    new T.MeshLambertMaterial({ color: l.base, map: tex }),
  ]);
  l.m.userData.id = l.id;
  l.m.castShadow = l.m.receiveShadow = true;
  scene.add(l.m);
  byId.set(l.id, l);
  if (changes.has(l.id)) apply(changes.get(l.id));
}
function removeLot(l) {
  byId.delete(l.id);
  lots.splice(lots.indexOf(l), 1);
  for (const mesh of [l.m, ...(l.parts || [])]) {
    scene.remove(mesh);
    mesh.material.forEach((m) => m.dispose());
  }
  l.m.geometry.dispose();
}
for (const l of lots) addLot(l, true);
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
  exhibits = installations(scene);
const car = new T.Group();
scene.add(car);
function part(...a) {
  return box(...a, car);
}
part(0, 0.62, 0, 1.98, 0.68, 4.45, 0xf73527);
part(0, 1.09, 0.12, 1.72, 0.54, 2.35, 0x192336);
part(0, 1.38, 0.14, 1.71, 0.09, 1.88, 0xff4028);
part(0, 0.72, 2.24, 1.94, 0.3, 0.06, 0x180f20);
part(0, 0.68, 2.28, 0.42, 0.17, 0.03, 0xffbd48);
for (let x of [-1, 1]) {
  part(x * 0.66, 0.76, 2.28, 0.55, 0.1, 0.05, 0xff1239);
  for (let z of [-1.4, 1.4]) {
    let w = new T.Mesh(
      new T.CylinderGeometry(0.37, 0.37, 0.27, 20),
      new T.MeshLambertMaterial({ color: 0x141321 }),
    );
    w.rotation.z = Math.PI / 2;
    w.position.set(x * 0.9, 0.37, z);
    car.add(w);
  }
}
const ambience = streets(scene, roads, sun, r, car);
let chase = world.spawn[2],
  yaw = chase,
  v = 0,
  build = false,
  keys = {},
  drag,
  zoom = 320;
car.position.set(world.spawn[0], 0, world.spawn[1]);
const focus = new T.Vector3(),
  brief = $("brief"),
  iframe = brief.querySelector("iframe");
$("create").onclick = () => {
  keys = {};
  const { x, z } = build ? focus : car.position;
  const url =
    "/connect.html?v=5557d19&x=" + x.toFixed(1) + "&z=" + z.toFixed(1);
  if (iframe.getAttribute("src") !== url) iframe.src = url;
  brief.showModal();
};
$("close").onclick = () => brief.close();
brief.onclose = () => document.activeElement?.blur();
window.addEventListener("message", (e) => {
  if (
    e.origin === location.origin &&
    e.source === iframe.contentWindow &&
    e.data === "closeBrief"
  )
    brief.close();
});
$("reset").onclick = () => {
  if (build) toggle();
  session.reset();
  $("reset").blur();
};
$("action").onclick = () => {
  session.action();
  $("action").blur();
};
onkeydown = (e) => {
  if (brief.open) return;
  const key = e.key.toLowerCase();
  if (key === "escape" && build) toggle();
  if (key === "e" && !e.repeat && !$("action").hidden) session.action();
  if (key.startsWith("arrow") || key === " ") e.preventDefault();
  keys[key] = true;
};
onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
onblur = () => {
  keys = {};
  drag = null;
};
for (let b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.key] = true;
  };
  b.onlostpointercapture = () => (keys[b.dataset.key] = false);
}
function toggle() {
  build = !build;
  keys = {};
  drag = null;
  focus.copy(car.position);
  document.body.classList.toggle("building", build);
  $("tools").hidden = $("reticle").hidden = !build;
  $("mode").textContent = build ? "Drive" : "Explore";
  $("mode").blur();
  scene.fog.density = build ? 0.00055 : 0.003;
  r.domElement.style.cursor = build ? "grab" : "default";
}
$("mode").onclick = toggle;
function scale(n) {
  zoom = T.MathUtils.clamp(zoom * n, 160, 900);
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
    const mesh = i
      ? new T.Mesh(
          l.m.geometry,
          l.m.material.map((m) => m.clone()),
        )
      : l.m;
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
}
const session = connect({
  exhibits,
  scene,
  car,
  apply,
  endpoint: world.players,
  status: $("status"),
});
const c = $("map").getContext("2d"),
  clock = new T.Clock(),
  pos = car.position;
function frame() {
  let dt = Math.min(0.06, clock.getDelta()),
    k = (a, b) => +!!(keys[a] || keys[b]),
    s = k("w", "arrowup") - k("s", "arrowdown"),
    t = k("d", "arrowright") - k("a", "arrowleft");
  const body = session.step(
    dt,
    build || brief.open ? 0 : s,
    build || brief.open ? 0 : t,
    build || brief.open || keys[" "],
  );
  if (body) {
    v = body.speed;
    yaw = body.heading;
    const f = 1 - Math.exp(-dt * 22);
    pos.x += (body.x - pos.x) * f;
    pos.z += (body.z - pos.z) * f;
    car.rotation.set(body.pitch, yaw, body.roll, "YXZ");
  }
  let dx, dz;
  chase += (yaw - chase) * (1 - Math.exp(-dt * 6));
  dx = -Math.sin(chase);
  dz = -Math.cos(chase);
  cam.fov = build ? 65 : 58 + Math.abs(v) * 0.36;
  cam.updateProjectionMatrix();
  const target = build ? focus : pos;
  if (build) {
    const [a, b, c, d] = world.coverage;
    focus.x = T.MathUtils.clamp(focus.x + t * dt * zoom * 0.7, a, c);
    focus.z = T.MathUtils.clamp(focus.z - s * dt * zoom * 0.7, b, d);
    $("location").textContent =
      "X " + Math.round(focus.x) + " · Z " + Math.round(focus.z);
    cam.position.set(focus.x, zoom, focus.z + zoom * 0.24);
    cam.lookAt(focus);
  } else {
    cam.position.set(pos.x - dx * 8, 3.4, pos.z - dz * 8);
    cam.lookAt(pos.x + dx * 5, 1.55, pos.z + dz * 5);
  }
  ground.position.set(target.x, -0.2, target.z);
  stream(target.x, target.z);
  ambience(target, build);
  exhibits.update(dt, pos, build);
  for (const { mesh } of session.peers.values()) {
    const x = mesh.position.x - pos.x,
      z = mesh.position.z - pos.z,
      along = x * dx + z * dz;
    mesh.visible =
      Math.hypot(x, z) > 3.9 &&
      (build || along > 0 || along < -10 || Math.abs(x * dz - z * dx) > 2);
  }
  $("district").textContent =
    Math.hypot(pos.x, pos.z) < 450 ? "FLATIRON DISTRICT" : "MANHATTAN";
  r.render(scene, cam);
  $("speed").textContent = Math.round(Math.abs(v) * 2.237);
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
  requestAnimationFrame(frame);
}
frame();
