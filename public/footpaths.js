// Build each sidewalk circuit once. Round corners before measuring distance
// so walkers stay at their own speed around bends and across the loop seam.
export function footpath(ring, offset = 0) {
  const n = ring.length;
  const directions = ring.map(([x, z], i) => {
    const [u, v] = ring[(i + 1) % n],
      len = Math.hypot(u - x, v - z);
    return [(u - x) / len, (v - z) / len, len];
  });
  const vertices = ring.map(([x, z], i) => {
    const [a, b, left] = directions[(i + n - 1) % n],
      [c, d, right] = directions[i];
    const shift =
      (Math.min(Math.abs(offset), 0.22 * Math.min(left, right)) *
        Math.sign(offset)) /
      Math.max(0.65, 1 + a * c + b * d);
    return [x - (b + d) * shift, z + (a + c) * shift];
  });
  const samples = [];
  for (let i = 0; i < n; i++) {
    const [x, z] = vertices[i],
      [u, v] = vertices[(i + n - 1) % n],
      [w, q] = vertices[(i + 1) % n];
    const left = Math.hypot(u - x, v - z),
      right = Math.hypot(w - x, q - z);
    const reach = Math.min(1.8, 0.48 * left, 0.48 * right);
    for (let j = 0; j <= 16; j++) {
      const t = j / 16,
        a = (reach * (1 - t) ** 2) / left,
        b = (reach * t * t) / right;
      samples.push([
        x + (u - x) * a + (w - x) * b,
        z + (v - z) * a + (q - z) * b,
      ]);
    }
  }
  samples.push(samples[0]);
  let length = 0;
  const pieces = [];
  for (let i = 1; i < samples.length; i++) {
    const [x, z] = samples[i - 1],
      dx = samples[i][0] - x,
      dz = samples[i][1] - z;
    const size = Math.hypot(dx, dz);
    if (size < 1e-7) continue;
    pieces.push({ x, z, start: length, dx: dx / size, dz: dz / size });
    length += size;
  }
  function sample(s, out) {
    s = ((s % length) + length) % length;
    let lo = 0,
      hi = pieces.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (pieces[mid].start <= s) lo = mid;
      else hi = mid;
    }
    const p = pieces[lo];
    out[0] = p.x + (s - p.start) * p.dx;
    out[1] = p.z + (s - p.start) * p.dz;
  }
  const before = [],
    after = [],
    point = [];
  return {
    length,
    at(s, way) {
      sample(s, point);
      sample(s - 0.12 * way, before);
      sample(s + 0.12 * way, after);
      point[2] = Math.atan2(after[0] - before[0], after[1] - before[1]);
      return point;
    },
  };
}
