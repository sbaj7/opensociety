import * as T from "./three.module.min.js";
import * as coupe from "./coupe.js";
import * as fleet from "./fleet.js";
import * as reflections from "./reflections.js";
import * as walkers from "./walkers.js";
import * as trucks from "./vehicles.js?v=van1";
export const vehicles = { coupe, fleet, reflections, walkers, vehicles: trucks };
export function registerWalker() {
  onVehicleChange("walkers", (mod) => {
    if (typeof mod.walk !== "function") throw Error("Invalid walker animation");
  });
}
let busy = false;
const listeners = new Map();
export function onVehicleChange(name, prepare) {
  listeners.set(name, prepare);
}
// A manifest may reach an edge before the assets it names. Failed module
// URLs can stay cached for the page lifetime, so retry with a fresh URL.
export function rendererUpdater(active, handlers, load, report) {
  const current = new Map(),
    failures = new Map();
  return async (manifest) => {
    await Promise.all(
      Object.keys(active).map(async (name) => {
        const hash = manifest[name],
          apply = handlers.get(name);
        if (
          !apply ||
          typeof hash !== "string" ||
          !/^[a-f0-9]{16}$/.test(hash) ||
          current.get(name) === hash
        )
          return;
        const previous = failures.get(name);
        const attempt = previous?.hash === hash ? previous.attempt : 0;
        if (attempt && Date.now() < previous.retryAt) return;
        const suffix = attempt ? "?retry=" + attempt : "";
        try {
          const mod = await load("./" + name + "." + hash + ".js" + suffix);
          apply(mod);
          active[name] = mod;
          current.set(name, hash);
          failures.delete(name);
          report(name, hash);
        } catch (error) {
          // Retry on the next poll, then back off only this revision.
          const delay = attempt ? 5000 * 2 ** Math.min(6, attempt) : 0;
          failures.set(name, {
            hash,
            attempt: attempt + 1,
            retryAt: Date.now() + delay,
          });
          if (!attempt) report(name, hash, error);
        }
      }),
    );
  };
}
const update = rendererUpdater(
  vehicles,
  listeners,
  (url) => import(url),
  (name, hash, error) => {
    if (error)
      console.warn("Keeping previous renderer until retry", name, hash, error);
    else console.info("Vehicle renderer applied", name, hash);
  },
);
export function watchVehicles() {
  async function check() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const res = await fetch("/vehicles.json", { cache: "no-store" });
      if (!res.ok) return;
      await update(await res.json());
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
  return livePool(scene, "fleet", "traffic", "reset", onVehicleChange);
}
export function liveHeavy(scene, register = onVehicleChange) {
  return livePool(scene, "vehicles", "heavy", "begin", register);
}
function livePool(scene, name, factory, begin, register) {
  function make(mod) {
    const root = new T.Group(),
      cars = mod[factory](root);
    for (const fn of [begin, "add", "finish"])
      if (typeof cars[fn] !== "function") throw Error("Invalid " + name);
    return { root, cars };
  }
  let active = make(vehicles[name]);
  scene.add(active.root);
  register(name, (mod) => {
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
    [begin]() {
      active.cars[begin]();
    },
    add(...args) {
      active.cars.add(...args);
    },
    finish() {
      active.cars.finish();
    },
  };
}
