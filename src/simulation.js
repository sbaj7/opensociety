import { drive } from "../public/drive.js";
import world from "../public/world.json" with { type: "json" };
import city from "../public/city.json" with { type: "json" };
export const lots = new Map(city.lots.map((l) => [l.id, l]));
const grid = new Map();
const cell = (x) => Math.floor(x / 32);
export function indexLot(lot) {
  lots.set(lot.id, lot);
  const xs = lot.p.map((p) => p[0]),
    zs = lot.p.map((p) => p[1]);
  for (let x = cell(Math.min(...xs)); x <= cell(Math.max(...xs)); x++)
    for (let z = cell(Math.min(...zs)); z <= cell(Math.max(...zs)); z++) {
      const key = x + "," + z;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(lot);
    }
}
for (const lot of lots.values()) indexLot(lot);
export function spawn() {
  const [x, z, heading] = world.spawn;
  return { x, z, heading, speed: 0, steer: 0, pitch: 0, roll: 0, rollRate: 0, pitchRate: 0, slip: 0 };
}
// Car footprint probes, metres forward and right of the centre: a 4.5 m x
// 1.9 m sedan, matching the rendered model.
const PROBES = [
  [2.2, 0],
  [2.05, 0.9],
  [2.05, -0.9],
  [-2.2, 0],
  [-2.05, 0.9],
  [-2.05, -0.9],
  [0, 0.95],
  [0, -0.95],
];
function inside(x, z, p) {
  let hit = false;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = p[i - 1],
      [u, w] = p[i];
    if (b > z !== w > z && x < ((u - a) * (z - b)) / (w - b) + a) hit = !hit;
  }
  return hit;
}
// NYC lot 442932 spans the void under Washington Square Arch. Keep the
// two stone bases solid until a player replaces the landmark with a building.
const angle = -Math.atan2(10.49,16.3);
const archPiers = [-1,1].map(side =>
  [[4.572,-3.55],[8.6614,-3.55],[8.6614,3.55],[4.572,3.55],[4.572,-3.55]]
    .map(([u,v])=>[-599.53 + side*u*Math.cos(angle) + v*Math.sin(angle),
                    1084.055 - side*u*Math.sin(angle) + v*Math.cos(angle)]));
function footprintAt(lot,edit,x,z) {
  if (edit?.height === 0) return;
  if (lot.id === 442932 && !edit?.tiers?.length && (edit?.height ?? lot.h) === lot.h)
    return archPiers.find(p=>inside(x,z,p));
  if (inside(x,z,lot.p)) return lot.p;
}
// Returns the wall direction nearest the first probe inside a standing lot.
function contact(x, z, heading, latest) {
  const fx = -Math.sin(heading),
    fz = -Math.cos(heading);
  for (const [f, r] of PROBES) {
    const px = x + fx * f - fz * r,
      pz = z + fz * f + fx * r;
    // Washington Square fountain rim, measured in park-local metres.
    const dx = px + 629.46, dz = pz - 1131.46;
    if (dx*dx + dz*dz < 11.72 ** 2) {
      const radius = Math.hypot(dx,dz) || 1;
      return [-dz/radius,dx/radius];
    }
    for (const lot of grid.get(cell(px) + "," + cell(pz)) || []) {
      const p = footprintAt(lot, latest.get(lot.id), px, pz);
      if (!p) continue;
      let best = Infinity,
        wall = [1, 0];
      for (let i = 1; i < p.length; i++) {
        const [a, b] = p[i - 1],
          dx = p[i][0] - a,
          dz = p[i][1] - b,
          len = Math.hypot(dx, dz) || 1,
          t = Math.max(0, Math.min(1, ((px - a) * dx + (pz - b) * dz) / len ** 2)),
          d = Math.hypot(px - a - dx * t, pz - b - dz * t);
        if (d < best) {
          best = d;
          wall = [dx / len, dz / len];
        }
      }
      return wall;
    }
  }
  return null;
}
export function advance(b, controls, latest, run) {
  const [gas, turn, brake] = controls;
  if (run) {
    // The custom controller owns the pose. Retire the stock spring velocity.
    b.rollRate = b.pitchRate = 0;
    run(b, controls);
  } else drive(b, gas, turn, brake, 0.05);
  const angle = b.heading - b.slip,
    mx = -Math.sin(angle) * b.speed * 0.05,
    mz = -Math.cos(angle) * b.speed * 0.05;
  // A car already overlapping (a lot rebuilt around it) may always drive out.
  if (contact(b.x, b.z, b.heading, latest)) {
    b.x += mx;
    b.z += mz;
    return;
  }
  const wall = contact(b.x + mx, b.z + mz, b.heading, latest);
  if (!wall) {
    b.x += mx;
    b.z += mz;
    return;
  }
  // Glancing contact slides along the facade; head-on impacts stop the car.
  const along = mx * wall[0] + mz * wall[1],
    step = Math.hypot(mx, mz) || 1,
    graze = Math.abs(along) / step;
  if (graze > 0.4) {
    const sx = wall[0] * along,
      sz = wall[1] * along;
    if (!contact(b.x + sx, b.z + sz, b.heading, latest)) {
      b.x += sx;
      b.z += sz;
    }
    // Lose the normal component plus scraping friction (~0.4 g), and yaw
    // the body toward the wall so a sustained scrape does not grind to a halt.
    b.speed = Math.sign(b.speed) * Math.max(0, Math.abs(b.speed) * graze - 0.2);
    const dir = Math.sign(along) * Math.sign(b.speed || 1),
      target = Math.atan2(-wall[0] * dir, -wall[1] * dir);
    let turn = target - (b.heading - b.slip);
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(turn) < Math.PI / 2) b.heading += turn * 0.5;
  } else b.speed *= -0.12;
}
