import { vehicles, onVehicleChange } from "./vehicle-live.js?v=4";
import { catalog, brakeLights } from "./catalog.js?v=pool1";
// Match angular motion to the position filter between 20 Hz snapshots.
// Keep visual state separate from the authoritative pose and live rules.
const rendered = new WeakMap();
export function turnDelta(from, to) {
  const d = to - from;
  return Math.abs(d) <= Math.PI ? d : Math.atan2(Math.sin(d), Math.cos(d));
}
export function orient(mesh, body, dt, blend) {
  let pose = rendered.get(mesh);
  if (!pose) {
    pose = { heading: body.heading, pitch: body.pitch, roll: body.roll, steer: body.steer ?? 0 };
    rendered.set(mesh, pose);
  }
  const delta = turnDelta(pose.heading, body.heading);
  // An abrupt reset or teleport should face its new direction immediately.
  if (Math.abs(delta) > Math.PI / 2) blend = 1;
  pose.heading += delta * blend;
  pose.pitch += (body.pitch - pose.pitch) * blend;
  pose.roll += (body.roll - pose.roll) * blend;
  pose.steer += ((body.steer ?? 0) - pose.steer) * blend;
  pose.speed = body.speed;
  pose.y = body.y;
  mesh.rotation.set(pose.pitch, pose.heading, pose.roll, "YXZ");
  vehicles.coupe.rollWheels(mesh, pose, dt);
  return pose.heading;
}

export function connect({ refreshSociety, elevation, exhibits, scene, car, apply, status, endpoint, clearInput }) {
  const peers = new Map();
  let ws,
    id,
    revision = 0,
    pose,
    old = "",
    sent = 0;
  const requested = new URLSearchParams(location.search).get("drive");
  let wanted = requested ?? "tideglass", factory = requested === null;
  const models = catalog(car, (select) => {
    wanted = select;
    factory = false;
    if (ws.readyState === 1) ws.send(JSON.stringify({ select }));
  });
  onVehicleChange("coupe", (mod) => {
    models.replace(mod);
    models.display(car, pose?.module);
    brakeLights(car,pose?.braking);
    for(const {mesh,target} of peers.values()){
      models.display(mesh,target?.module);
      brakeLights(mesh,target?.braking);
    }
  });
  function removePeer(key, peer) {
    scene.remove(peer.mesh);
    peer.mesh.userData.privatePaint.dispose();
    peers.delete(key);
  }
  function open() {
    const u = new URL(endpoint, location.href);
    u.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(u);
    ws.onclose = () => {
      clearInput();
      exhibits.clear();
      // Until a fresh snapshot arrives, old cars would freeze on the road
      // and on the minimap, then slide to their new positions on reconnect.
      for (const [key, peer] of peers) removePeer(key, peer);
      pose = null;
      status.textContent = "Reconnecting…";
      setTimeout(open, 2000);
    };
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.self) {
        id = m.self;
        m.modules.forEach((entry) => models.register(entry));
        if (m.modules.some((e) => e.id === wanted))
          ws.send(JSON.stringify({ select: wanted, factory }));
        revision = m.revision;
        m.snapshot.forEach(apply);
        old = "";
      }
      if(m.society) refreshSociety?.();
      if (m.module) models.register(m.module, true);
      if (m.edit) {
        revision = m.edit.rev;
        apply(m.edit);
      }
      if (m.frames) exhibits.receive(m.frames);
      if (!m.players) return;
      status.textContent = "● " + m.players.length + " ONLINE · r" + revision;
      for (const [k, p] of peers)
        if (!m.players.some((b) => b.id === k)) removePeer(k, p);
      for (const b of m.players) {
        if (b.id === id) {
          pose = b;
          models.display(car, b.module);
          brakeLights(car, b.braking);

          continue;
        }
        if (!peers.has(b.id)) {
          const mesh = models.stock.clone();
          mesh.children[0].material = mesh.children[0].material.clone();
          mesh.userData.privatePaint = mesh.children[0].material;
          mesh.children[0].material.color.setHSL(
            parseInt(b.id.slice(0, 4), 16) / 65536,
            0.85,
            0.55,
          );
          mesh.position.set(b.x, b.y ?? 0, b.z);
          scene.add(mesh);
          peers.set(b.id, { mesh });
        }
        models.display(peers.get(b.id).mesh, b.module);
        brakeLights(peers.get(b.id).mesh, b.braking);
        peers.get(b.id).target = b;
      }
    };
  }
  // Hidden tabs can stop rendering before the next controls packet.
  let suspended = document.hidden;
  function suspend() {
    suspended = true;
    clearInput();
    send(0, 0, true);
  }
  window.addEventListener("blur", suspend);
  window.addEventListener("focus", () => (suspended = document.hidden));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else suspended = !document.hasFocus();
  });
  open();
  function send(gas, turn, brake, reset = false) {
    const packet = JSON.stringify({ gas, turn, brake: !!brake, reset });
    if (
      ws.readyState === 1 &&
      (packet !== old || performance.now() - sent > 250)
    ) {
      ws.send(packet);
      old = packet;
      sent = performance.now();
    }
  }
  return {
    peers,
    join: (join) => {
      if (ws.readyState === 1) ws.send(JSON.stringify({ join }));
    },
    key: (key) => {
      if (ws.readyState === 1) ws.send(JSON.stringify({ key }));
    },
    action: () => {
      if (ws.readyState === 1) ws.send(JSON.stringify({ action: true }));
    },
    reset: () => send(0, 0, false, true),
    step(dt, gas, turn, brake) {
      if (suspended) send(0, 0, true);
      else send(gas, turn, brake);
      const f = 1 - Math.exp(-dt * 18);
      for (const { mesh, target: b } of peers.values()) {
        mesh.position.y +=
          ((b.y ?? 0) + elevation(b.x, b.z) - mesh.position.y) * f;
        mesh.position.x += (b.x - mesh.position.x) * f;
        mesh.position.z += (b.z - mesh.position.z) * f;
        orient(mesh, b, dt, f);
      }
      return pose;
    },
  };
}
