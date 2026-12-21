import { drive } from "../public/drive.js";
import world from "../public/world.json" with { type: "json" };
import city from "../public/city.json" with { type: "json" };
export const lots = new Map(city.lots.map((l) => [l.id, l]));
const grid = new Map();
const cell = (x) => Math.floor(x / 32);
for (const lot of lots.values()) {
  const xs = lot.p.map((p) => p[0]),
    zs = lot.p.map((p) => p[1]);
  for (let x = cell(Math.min(...xs)); x <= cell(Math.max(...xs)); x++)
    for (let z = cell(Math.min(...zs)); z <= cell(Math.max(...zs)); z++) {
      const key = x + "," + z;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(lot);
    }
}
export function spawn() {
  const [x, z, heading] = world.spawn;
  return { x, z, heading, speed: 0, steer: 0, pitch: 0, roll: 0, slip: 0 };
}
export function advance(b, controls, latest, run) {
  const [gas, turn, brake] = controls;
  if (run) run(b, controls);
  else drive(b, gas, turn, brake, 0.05);
  const angle = b.heading - b.slip,
    x = b.x - Math.sin(angle) * b.speed * 0.05,
    z = b.z - Math.cos(angle) * b.speed * 0.05;
  const [left, top, right, bottom] = world.bounds;
  const hit =
    x < left ||
    z < top ||
    x > right ||
    z > bottom ||
    (grid.get(cell(x) + "," + cell(z)) || []).some(({ id, p }) => {
      if (latest.get(id)?.height === 0) return false;
      let inside = false;
      for (let i = 1; i < p.length; i++) {
        const [a, b] = p[i - 1],
          [u, w] = p[i];
        if (b > z !== w > z && x < ((u - a) * (z - b)) / (w - b) + a)
          inside = !inside;
      }
      return inside;
    });
  if (hit) b.speed *= -0.3;
  else Object.assign(b, { x, z });
}
