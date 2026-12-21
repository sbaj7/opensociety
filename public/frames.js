import * as T from "./three.module.min.js";

// World programs deliver complete snapshots. Keep three draw batches, independent
// of how many installations are present, and interpolate only stable part slots.
export function installations(scene) {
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
      12 * 40,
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
    previous = new Map(frames.map((frame) => [frame.id, frame]));
    frames = next;
    elapsed = 0;
  }
  function clear() {
    frames = [];
    previous.clear();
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
      if (f.hud && distance < nearest) {
        nearest = distance;
        label = f.hud;
      }
      if (!build && distance < 2) continue;
      const old = previous.get(f.id);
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
    if (action.textContent !== label) action.textContent = label;
    action.hidden = build || !label;
  }
  return { receive, update, clear };
}
const axes = ["x", "y", "z"];
