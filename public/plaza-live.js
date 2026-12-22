import { vehicles, onVehicleChange } from "./vehicle-live.js?v=4";

// These subtrees own all their meshes and textures. The surrounding plaza,
// pedestrians, controls, simulation and socket survive a renderer swap.
function release(root) {
  const resources = new Set();
  root.traverse(node => {
    if (!node.isMesh) return;
    if (node.isInstancedMesh) resources.add(node);
    resources.add(node.geometry);
    for (const material of [node.material].flat()) {
      resources.add(material);
      if (material.map) resources.add(material.map);
    }
  });
  resources.forEach(resource => resource.dispose());
}

export function mountPlazaPart(parent, name, initial, make, register = onVehicleChange) {
  let current;
  function replace(mod) {
    const next = make(mod);
    if (!next?.isGroup || !next.children.length || next.parent)
      throw Error("Incomplete plaza model");
    parent.add(next);
    if (current) {
      parent.remove(current);
      release(current);
    }
    current = next;
  }
  replace(initial);
  vehicles[name] = initial;
  register(name, replace);
}
