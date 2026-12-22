import * as T from "./three.module.min.js";
import { LANES, route } from "./signals.js?v=react1";

// Build a single-channel wear map in world metres. A car's two wheel paths
// follow the same swept turns used by traffic. Apply only to the asphalt.
export function roadWear([x0, z0, x1, z1], lanes = LANES) {
  const scale = 4,
    width = Math.ceil((x1 - x0) * scale),
    height = Math.ceil((z1 - z0) * scale);
  const pixels = new Uint8Array(width * height).fill(255);
  for (const lane of lanes) {
    const road = route(lane.line),
      stops = [...lane.stops, ...(lane.then ?? [])].map(road.project);
    const track = lane.bus ? 0.97 : 0.82;
    function stamp(u, v, strength) {
      const ix = Math.round(u),
        iy = Math.round(v);
      const endX = Math.min(width - 1, ix + 3),
        endY = Math.min(height - 1, iy + 3);
      for (let j = Math.max(0, iy - 3); j <= endY; j++) {
        const dy2 = (j - v) ** 2;
        for (let i = Math.max(0, ix - 3); i <= endX; i++) {
          const d2 = (i - u) ** 2 + dy2;
          if (d2 >= 7.2) continue;
          const weight = 1 - d2 / 7.2;
          const k = j * width + i;
          pixels[k] = Math.min(
            pixels[k],
            255 - Math.round(strength * weight * weight),
          );
        }
      }
    }
    let next = 0;
    stops.sort((a, b) => a - b);
    for (let s = 0; s < road.length; s += 0.2) {
      const [x, z, a] = road.driveAt(s);
      if (x < x0 - 2 || x > x1 + 2 || z < z0 - 2 || z > z1 + 2) continue;
      while (next < stops.length && s > stops[next] + 2) next++;
      const ahead = (stops[next] ?? Infinity) - s;
      const braking = Math.max(
        0,
        1 - Math.abs(ahead - 3) / (ahead < 3 ? 5 : 15),
      );
      const strength =
        (lane.bus ? 42 : 33) + 34 * braking + 5 * Math.sin(s * 0.39);
      for (let sign = -1; sign <= 1; sign += 2) {
        const u = (x + sign * track * Math.cos(a) - x0) * scale - 0.5;
        const v = (z - sign * track * Math.sin(a) - z0) * scale - 0.5;
        stamp(u, v, strength);
      }
    }
  }
  const map = new T.DataTexture(pixels, width, height, T.RedFormat);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.channel = 1;
  map.offset.set((-x0 * scale) / width, (-z0 * scale) / height);
  map.repeat.set(scale / width, scale / height);
  map.needsUpdate = true;
  return map;
}
