// World-space vehicle contacts. Keep every section of the drum on the same axis.
// State contains only numbers, so another client can connect mid-tumble.
export function drums({ players, state, dt, origin }) {
  const parts = [],
    motion = state.motion || {},
    s = Math.sin(2.68),
    c = Math.cos(2.68);
  const positions = [
    [4.3, 2.5],
    [3.4, 5],
    [2.4, 7.3],
    [1.4, 9.5],
    [0.8, 15.5],
    [0.8, 21],
  ];
  const paint = [
    "#f26a1b",
    "#e8611a",
    "#f06818",
    "#e45d18",
    "#ee661a",
    "#dd5a19",
  ];
  for (const [i, [right, ahead]] of positions.entries()) {
    const x = 94 - origin.x - s * ahead + c * right,
      z = -169 - origin.z - c * ahead - s * right;
    let hit = motion[i];
    if (!hit) {
      for (const p of players) {
        const v = Math.abs(p.speed);
        if (v < 1.2) continue;
        const fx = -Math.sin(p.heading) * Math.sign(p.speed),
          fz = -Math.cos(p.heading) * Math.sign(p.speed);
        const dx = x + origin.x - p.x,
          dz = z + origin.z - p.z;
        const along = dx * fx + dz * fz,
          side = dx * fz - dz * fx;
        if (along > 2.55 || along < 1.6 - v * dt || Math.abs(side) > 1.28)
          continue;
        const bias = side * 0.62,
          scale = Math.hypot(1, bias);
        hit = motion[i] = [
          0,
          (fx + bias * fz) / scale,
          (fz - bias * fx) / scale,
          Math.min(7, v * 0.48),
        ];
        break;
      }
    }
    let [age, ux, uz, velocity] = hit || [0, 0, 1, 0];
    if (hit) {
      age = hit[0] = age + dt;
      if (
        age >= 18 &&
        !players.some(
          (p) => Math.hypot(p.x - x - origin.x, p.z - z - origin.z) < 6,
        )
      ) {
        delete motion[i];
        age = velocity = 0;
      }
    }
    const distance = (velocity * (1 - Math.exp(-age * 1.65))) / 1.65;
    const t = Math.min(1, age * (1.6 + velocity * 0.21));
    const bounce = Math.max(0, age - 1 / (1.6 + velocity * 0.21));
    const angle =
      (Math.PI / 2) * t * t -
      0.26 * Math.abs(Math.sin(bounce * 14)) * Math.exp(-bounce * 5);
    const sin = Math.sin(angle),
      cos = Math.cos(angle);
    const rot = [Math.atan2(uz * sin, cos), 0, Math.asin(-ux * sin)];
    const bottom = 0.057 + 0.37 * sin;
    function ring(h, w, height, color) {
      const offset = distance + sin * h;
      parts.push({
        shape: "cylinder",
        at: [x + ux * offset, bottom + cos * h, z + uz * offset],
        size: [w, height, w],
        color,
        rot,
      });
    }
    ring(0.05, 0.74, 0.1, "#1d1d1e");
    ring(0.56, 0.56, 0.92, paint[i]);
    ring(0.78, 0.58, 0.14, "#f6f5ef");
    ring(0.48, 0.58, 0.14, "#f6f5ef");
  }
  return { parts, motion };
}
