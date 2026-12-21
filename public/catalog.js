import * as T from "./three.module.min.js";
const shapes = {
  box: new T.BoxGeometry(),
  sphere: new T.SphereGeometry(0.5, 16, 12),
  cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 24),
};
export function catalog(car, select) {
  const stock = car.clone(),
    entries = new Map(),
    menu = document.querySelector("#catalog"),
    notice = document.querySelector("#notice");
  function register(entry, live = false) {
    const old = entries.get(entry.id);
    if (old?.rev === entry.rev) return;
    old?.group.children.forEach((m) => m.material.dispose());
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
      mesh.position.fromArray(part.at);
      mesh.scale.fromArray(part.size);
      mesh.rotation.set(...(part.rot ?? [0, 0, 0]));
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    entries.set(entry.id, { group, rev: entry.rev });
    const opt = old
      ? Array.from(menu.options).find((o) => o.value === entry.id)
      : new Option(entry.name, entry.id);
    opt.textContent = entry.name;
    if (!old) menu.add(opt);
    if (live) {
      notice.textContent = "New build · " + entry.name + " — Use";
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
  menu.onchange = () => {
    select(menu.value);
    notice.hidden = true;
    menu.blur();
  };
  return { register, display, stock, menu };
}
