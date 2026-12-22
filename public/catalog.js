import { coupe } from "./coupe.js";
import * as T from "./three.module.min.js";
const shapes = {
  box: new T.BoxGeometry(),
  sphere: new T.SphereGeometry(0.5, 16, 12),
  cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 24),
};
// Share the two lamp materials, never the choice of which one to display.
const lamps = new WeakMap();
function prepareLamp(mesh) {
  const off = mesh.material,
    on = off.clone();
  off.color.setHex(0x800f1e);
  off.emissive.setHex(0x68010a);
  on.emissive.setHex(0xff1827);
  on.emissiveIntensity = 3;
  const pair = { off, on };
  lamps.set(off, pair);
  lamps.set(on, pair);
}
export function brakeLights(group, active) {
  for (const child of group.children) {
    const pair = lamps.get(child.material);
    if (pair) child.material = active ? pair.on : pair.off;
  }
}
export function catalog(car, select) {
  const stock = car.clone(),
    entries = new Map(),
    notice = document.querySelector("#notice");
  for (const part of car.children)
    if (part.userData.brakeLight) prepareLamp(part);
  function register(entry, live = false) {
    const old = entries.get(entry.id);
    if (old?.rev === entry.rev) return;
    old?.group.children.forEach((m) => {
      lamps.get(m.material)?.on.dispose();
      m.material?.dispose();
      if (old.factory)
        m.traverse((node) => {
          node.geometry?.dispose();
          if (node !== m) node.material?.dispose();
        });
    });
    // Only the original design gets the factory body. Live edits take precedence.
    if (
      entry.id === "tideglass" &&
      entry.rev === 1 &&
      entry.parts.length === 84
    ) {
      const group = coupe();
      for (const m of group.children) if (m.userData.brakeLight) prepareLamp(m);
      entries.set(entry.id, { group, rev: entry.rev, factory: true });
      return;
    }
    const group = new T.Group();
    for (const part of entry.parts) {
      const mesh = new T.Mesh(
        shapes[part.shape],
        new T.MeshStandardMaterial({
          color: part.color,
          roughness: 0.38,
          metalness: 0.18,
        }),
      );
      if (
        part.brakeLight === true ||
        (entry.id === "tideglass" &&
          part.at[2] > 2.2 &&
          part.color.toLowerCase() === "#ff223e")
      )
        prepareLamp(mesh);
      mesh.position.fromArray(part.at);
      mesh.scale.fromArray(part.size);
      mesh.rotation.set(...(part.rot ?? [0, 0, 0]));
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    entries.set(entry.id, { group, rev: entry.rev });
    if (live && !old) {
      notice.textContent = "Drive " + entry.name;
      notice.hidden = false;
      notice.onclick = () => {
        select(entry.id);
        notice.hidden = true;
      };
    }
  }
  function display(mesh, id) {
    const entry = entries.get(id),
      rev = entry?.rev || 0;
    if ((mesh.userData.version || 0) === rev) return;
    mesh.clear();
    mesh.add(...[...(entry?.group || stock).clone().children]);
    mesh.userData.version = rev;
  }
  return { register, display, stock };
}
