import { streets } from "./street.js";
const world = await (await fetch("/world.json")).json();
import { connect } from "./online.js";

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
const cube = new T.BoxGeometry(),
  box = (x, y, z, w, h, d, color, parent = scene) => {
    let m = new T.Mesh(cube, new T.MeshLambertMaterial({ color }));
    m.receiveShadow = true;
    m.castShadow = parent !== scene;
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
box(0, -0.2, 0, 2600, 0.4, 2600, 0x988984);
for (let [name, pts] of roads)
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
      0x393848,
    ).rotation.y = angle;
    box((a + x) / 2, 0.03, (z + b) / 2, 0.16, 0.01, len, 0xffbd52).rotation.y =
      angle;
  }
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
for (let l of lots) {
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
}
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
  selected,
  zoom = 320;
car.position.set(world.spawn[0], 0, world.spawn[1]);
$("reset").onclick = () => session.reset();
onkeydown = (e) => (keys[e.key.toLowerCase()] = true);
onkeyup = (e) => (keys[e.key.toLowerCase()] = false);
onblur = () => (keys = {});
for (let b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.key] = true;
  };
  b.onlostpointercapture = () => (keys[b.dataset.key] = false);
}
$("mode").onclick = () => {
  build = !build;
  v = 0;
  $("panel").hidden = true;
  $("mode").textContent = build ? "Drive" : "Build ↗";
  $("hint").textContent = build
    ? "Pick a roof · Scroll to zoom"
    : "WASD or arrows to drive";
  scene.fog.density = build ? 0.00055 : 0.003;
};
r.domElement.onwheel = (e) =>
  (zoom = Math.max(70, Math.min(1200, zoom + e.deltaY * 0.5)));
async function edit(l) {
  selected = l;
  selected.editRev = l.rev ?? 0;
  $("panel").hidden = false;
  $("name").textContent = l.id === 507159 ? "Flatiron Building" : "Lot " + l.id;
  $("height").value = l.height ?? l.h;
  $("color").value = l.color || l.base;
  let hist = $("history");
  hist.replaceChildren();
  let rows = await (await fetch("/api?lot=" + l.id)).json();
  if (selected !== l) return;
  if (rows.length) {
    apply(rows[0]);
    l.editRev = l.rev;
    $("height").value = l.height;
    $("color").value = l.color;
  }
  for (let row of [{ height: l.h, color: l.base }, ...rows]) {
    let b = document.createElement("button");
    b.textContent =
      (row.rev ? "#" + row.rev : "Original") +
      " · " +
      row.height +
      " m · Restore";
    b.onclick = () => publish(l, row.height, row.color, row.tiers);
    hist.append(b);
  }
}
r.domElement.onclick = (e) => {
  if (!build) return;
  let ray = new T.Raycaster();
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    cam,
  );
  let hit = ray.intersectObjects(
    lots.flatMap((l) => [l.m, ...(l.parts || [])]),
    false,
  )[0];
  if (hit) edit(byId.get(hit.object.userData.id));
};
function apply(row) {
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
async function publish(l, height, color, tiers = []) {
  let res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      lot: l.id,
      height,
      color,
      tiers,
      expectedRev: l.editRev,
    }),
  });
  if (res.status === 409) {
    edit(l);
    return alert(
      "A newer edit arrived. Review the latest history before publishing.",
    );
  }
  if (!res.ok) return alert("Use whole meters from 0 to 500.");
  apply(await res.json());
  edit(l);
}
$("save").onclick = () =>
  publish(selected, +$("height").value, $("color").value);
const session = connect({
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
    build ? 0 : s,
    build ? 0 : t,
    build || keys[" "],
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
  cam.position.set(
    pos.x - dx * (build ? 0 : 7),
    build ? zoom : 3.05,
    pos.z + (build ? zoom * 0.24 : -dz * 7),
  );
  cam.lookAt(pos.x + dx * 5, build ? 0 : 1.08, pos.z + dz * 5);

  ambience(pos, build);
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
