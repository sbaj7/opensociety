import * as T from "./three.module.min.js";
import * as coupe from "./coupe.js";
import * as fleet from "./fleet.js";
import * as reflections from "./reflections.js";
import * as walkers from "./walkers.js";
export const vehicles = { coupe, fleet, reflections, walkers };
export function registerWalker() {
  onVehicleChange("walkers", (mod) => {
    if (typeof mod.walk !== "function") throw Error("Invalid walker animation");
  });
}
let current = {},
  busy = false;
const listeners = new Map();
export function onVehicleChange(name, prepare) {
  listeners.set(name, prepare);
}
export function watchVehicles() {
  async function check() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const res = await fetch("/vehicles.json", { cache: "no-store" });
      if (!res.ok) return;
      const next = await res.json();
      for (const name of Object.keys(vehicles)) {
        const hash = next[name];
        if (!/^[a-f0-9]{16}$/.test(hash) || hash === current[name]) continue;
        const mod = await import("./" + name + "." + hash + ".js");
        const replace = listeners.get(name);
        if (!replace) continue;
        replace(mod);
        vehicles[name] = mod;
        current[name] = hash;
        console.info("Vehicle renderer applied", name, hash);
      }
    } catch (e) {
      console.warn("Keeping previous vehicle renderer", e);
    } finally {
      busy = false;
    }
  }
  document.addEventListener("visibilitychange", check);
  setInterval(check, 5000);
  check();
}
export function liveFleet(scene) {
  function make(mod) {
    const root = new T.Group(),
      cars = mod.traffic(root);
    for (const fn of ["reset", "add", "finish"])
      if (typeof cars[fn] !== "function") throw Error("Invalid fleet");
    return { root, cars };
  }
  let active = make(vehicles.fleet);
  scene.add(active.root);
  onVehicleChange("fleet", (mod) => {
    const next = make(mod);
    scene.add(next.root);
    scene.remove(active.root);
    active.root.traverse((m) => {
      if (m.isMesh) {
        m.dispose?.();
        m.geometry.dispose();
        m.material.dispose();
      }
    });
    active = next;
  });
  return {
    reset() {
      active.cars.reset();
    },
    add(...args) {
      active.cars.add(...args);
    },
    finish() {
      active.cars.finish();
    },
  };
}
