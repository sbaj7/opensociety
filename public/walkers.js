// Metres along the route drive the gait. Each foot stays at one world
// coordinate through stance and clears the pavement on the return stroke.
const stride = 1.32;
const shirts = [0xc38834, 0x43516a, 0xe7e2d9, 0x202433, 0x954431, 0x287381];
const tones = [0xc68965, 0x78513e, 0xe1af8c, 0xad6944, 0x603928];
const trousers = [0x202330, 0x363a43, 0x31405a, 0x4e453e];

export function pose(distance, side, out) {
  const phase = (distance / stride + (side > 0 ? 0.5 : 0)) % 1;
  // Land a little before the weight transfer and lift a little after.
  // Both feet support the body for 8% of a stride at each handoff.
  const contact = (phase + 1.04) % 1;
  const swing = Math.max(0, (contact - 0.58) / 0.42);
  const progress = swing * swing * (3 - 2 * swing);
  const foot = stride * (0.29 - contact + progress);
  const ankle = 0.105 + 0.125 * Math.sin(Math.PI * swing) ** 2;
  const hip = 0.901 - 0.024 * Math.cos(4 * Math.PI * phase);
  // Two equal 44 cm links. Pick the forward solution for the knee.
  const drop = hip - ankle;
  const d2 = foot * foot + drop * drop;
  const bend = Math.sqrt(Math.max(0, (0.44 * 0.44) / d2 - 0.25));
  out.hip = hip;
  out.foot = foot;
  out.ankle = ankle;
  out.knee = foot * 0.5 + drop * bend;
  out.height = hip - drop * 0.5 + foot * bend;
  out.arm = -0.3 * Math.cos(2 * Math.PI * phase);
  return out;
}
const p = {};
export function walk(body, heads, x, y, z, a, id, distance) {
  const sn = Math.sin(a),
    cs = Math.cos(a),
    shirt = shirts[id % shirts.length],
    skin = tones[id % tones.length],
    pants = trousers[id % trousers.length];
  const hip = pose(distance, -1, p).hip;
  const part = (side, f, h, w, l, d, color, angle = 0) =>
    body.add(
      x + side * cs + f * sn,
      y + h,
      z - side * sn + f * cs,
      w,
      l,
      d,
      a,
      color,
      angle,
    );
  const link = (side, f, h, end, bottom, w, color) => {
    const delta = end - f,
      drop = h - bottom;
    part(
      side,
      (f + end) / 2,
      (h + bottom) / 2,
      w,
      Math.sqrt(delta * delta + drop * drop) + 0.024,
      w * 1.09,
      color,
      Math.atan2(-delta, drop),
    );
  };
  part(0, 0.013, hip + 0.267, 0.421, 0.572, 0.272, shirt, 0.05);
  part(0, 0.028, hip + 0.566, 0.134, 0.123, 0.138, skin);
  heads.add(
    x + 0.044 * sn,
    y + hip + 0.69,
    z + 0.044 * cs,
    0.215,
    0.272,
    0.242,
    a,
    skin,
  );
  heads.add(
    x + 0.027 * sn,
    y + hip + 0.755,
    z + 0.027 * cs,
    0.225,
    0.166,
    0.253,
    a,
    id % 3 ? 0x281e1a : 0x604737,
  );
  for (let side = -1; side <= 1; side += 2) {
    if (side === 1) pose(distance, side, p);
    link(side * 0.098, 0, hip, p.knee, p.height, 0.169, pants);
    link(side * 0.098, p.knee, p.height, p.foot, p.ankle, 0.132, pants);
    part(
      side * 0.098,
      p.foot + 0.054,
      p.ankle - 0.046,
      0.133,
      0.118,
      0.274,
      id % 4 ? 0x202128 : 0xcfd0cd,
    );
    const elbow = 0.03 + 0.294 * Math.sin(p.arm),
      elbowY = hip + 0.476 - 0.294 * Math.cos(p.arm);
    const wrist = elbow + 0.263 * Math.sin(p.arm + 0.33),
      wristY = elbowY - 0.263 * Math.cos(p.arm + 0.33);
    link(side * 0.239, 0.03, hip + 0.476, elbow, elbowY, 0.118, shirt);
    link(side * 0.239, elbow, elbowY, wrist, wristY, 0.096, shirt);
    part(side * 0.239, wrist, wristY - 0.046, 0.082, 0.128, 0.092, skin);
  }
}
