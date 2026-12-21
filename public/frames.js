import * as T from "./three.module.min.js";

// World programs deliver complete snapshots. Keep three draw batches, independent
// of how many installations are present, and interpolate only stable part slots.
export function installations(scene, join, sendKey) {
  const playbar = document.getElementById("playbar");
  const games = document.getElementById("games");
  const controls = document.getElementById("controls");
  const bindings = new Set();
  const slot = (frame) => JSON.stringify([!!frame.rule, frame.id, frame.rev]);
  let joined,
    signature = "";
  // Apply membership from server snapshots only. Keep buttons mounted across HUD updates
  // so pointer and keyboard focus survive high-frequency score changes.
  function syncRules(list) {
    const active = list.filter((f) => f.rule && f.hud);
    joined = active.find((f) => f.joined);
    const visible = joined ? [joined] : active;
    const next = JSON.stringify(
      visible.map((f) => [slot(f), f.name, !!f.joined, f.controls]),
    );
    if (signature !== next) {
      signature = next;
      bindings.clear();
      games.replaceChildren();
      controls.replaceChildren();
      for (const f of visible) {
        const line = document.createElement("div");
        const label = document.createElement("span");
        const title = document.createElement("strong");
        title.textContent = f.name || f.id;
        label.append(title, document.createElement("small"));
        const button = document.createElement("button");
        button.textContent = f.joined ? "Leave" : "Join";
        button.setAttribute(
          "aria-label",
          button.textContent + " " + title.textContent,
        );
        button.onclick = () => join(f.joined ? null : f.id);
        line.append(label, button);
        games.append(line);
      }
      for (const { key, label } of joined?.controls || []) {
        if (
          !/^[a-z0-9]$/.test(key) ||
          "wasde".includes(key) ||
          bindings.has(key)
        )
          continue;
        bindings.add(key);
        const button = document.createElement("button"),
          kbd = document.createElement("kbd");
        kbd.textContent = key.toUpperCase();
        button.append(kbd, document.createTextNode(" " + label));
        button.onclick = () => sendKey(key);
        controls.append(button);
      }
      games.hidden = !visible.length;
      controls.hidden = !bindings.size;
    }
    visible.forEach((f, i) => {
      const text = games.children[i].querySelector("small");
      if (text.textContent !== f.hud) text.textContent = f.hud;
    });
  }
  const action = document.getElementById("action");
  const batches = new Map(),
    obj = new T.Object3D(),
    color = new T.Color();
  for (const [name, geometry] of [
    ["box", new T.BoxGeometry()],
    ["sphere", new T.SphereGeometry(0.5, 16, 10)],
    ["cylinder", new T.CylinderGeometry(0.5, 0.5, 1, 20)],
  ]) {
    const batch = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial(),
      12 * 40 + 8 * 96,
    );
    batch.name = "world:" + name;
    batch.count = 0;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.set(name, batch);
    scene.add(batch);
  }
  let frames = [],
    previous = new Map(),
    elapsed = 0;
  function receive(next) {
    previous = new Map(frames.map((frame) => [slot(frame), frame]));
    syncRules(next);
    frames = next;
    elapsed = 0;
  }
  function clear() {
    frames = [];
    previous.clear();
    syncRules([]);
    playbar.hidden = true;
    for (const mesh of batches.values()) mesh.count = 0;
    action.hidden = true;
    action.textContent = "";
  }
  function update(dt, pos, build) {
    elapsed += dt;
    const t = Math.min(1, elapsed / 0.095);
    let nearest = Infinity,
      label = "";
    for (const mesh of batches.values()) mesh.count = 0;
    for (const f of frames) {
      const distance = Math.hypot(f.x - pos.x, f.z - pos.z);
      if (!f.rule && f.hud && distance < nearest) {
        nearest = distance;
        label = f.hud;
      }
      if (!f.rule && !build && distance < 2) continue;
      const old = previous.get(slot(f));
      for (let i = 0; i < f.parts.length; i++) {
        const part = f.parts[i],
          mesh = batches.get(part.shape);
        if (!mesh || mesh.count >= mesh.instanceMatrix.count) continue;
        const before = old?.parts[i];
        obj.position.fromArray(part.at);
        obj.scale.fromArray(part.size);
        obj.rotation.fromArray(part.rot);
        if (t < 1 && before?.shape === part.shape) {
          for (let k = 0; k < 3; k++) {
            const delta = before.rot[k] - part.rot[k];
            obj.rotation[axes[k]] +=
              Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - t);
            obj.position[axes[k]] += (before.at[k] - part.at[k]) * (1 - t);
            obj.scale[axes[k]] += (before.size[k] - part.size[k]) * (1 - t);
          }
        }
        obj.position.x += f.x;
        obj.position.z += f.z;
        if (
          !f.rule &&
          !build &&
          Math.hypot(obj.position.x - pos.x, obj.position.z - pos.z) < 2
        )
          continue;
        obj.updateMatrix();
        mesh.setMatrixAt(mesh.count, obj.matrix);
        mesh.setColorAt(mesh.count++, color.set(part.color));
      }
    }
    for (const mesh of batches.values()) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    if (joined) label = "E · Action";
    playbar.hidden = build || (!label && games.hidden);
    if (action.textContent !== label) action.textContent = label;
    action.hidden = build || !label;
  }
  return {
    receive,
    update,
    clear,
    joined: () => !!joined,
    accepts: (key) => bindings.has(key),
  };
}
const axes = ["x", "y", "z"];
