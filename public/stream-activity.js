import { oneWay } from "./signals.js?v=exit1";

// The loader appends a two-point road once and splices it on last release.
// Cache by that object's lifetime, with phases derived from map coordinates
// so two players approaching from different blocks see the same traffic.
export function streamedActivity(roads, home) {
  const start = roads.length;
  const cache = new WeakMap();
  return function* nearby(pos) {
    for (let i = start; i < roads.length; i++) {
      const road = roads[i];
      const [name, [[x,z],[u,v]], width] = road;
      if (Math.min(x,u) > pos.x+150 || Math.max(x,u) < pos.x-150 ||
          Math.min(z,v) > pos.z+150 || Math.max(z,v) < pos.z-150) continue;
      if (!cache.has(road)) {
        const len = Math.hypot(u-x,v-z);
        if (len < 32 || home.contains(x,z) || home.contains(u,v)) {
          cache.set(road,null);
          continue;
        }
        const a = (u-x)/len, b = (v-z)/len, one = oneWay(name);
        const id = (Math.imul(Math.round(x*100),73856093) ^
          Math.imul(Math.round(z*100),19349663) ^ Math.round((u+v)*100)) & 65535;
        cache.set(road, {
          id,x,z,u,v,len,h:Math.atan2(a,b),
          w:(width || (/AVE|BROADWAY|23 ST/.test(name) ? 17 : 9.1))/2,
          way:one ? Math.sign(one[0]*a + one[1]*b) : 0,
          point:(s,l)=>[x+a*s+b*l,z+b*s-a*l],
        });
      }
      const path = cache.get(road);
      if (path) yield path;
    }
  };
}
