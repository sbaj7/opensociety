// Finite arithmetic trees. No loops, property access, user functions or external effects.
const ops = new Map(
  Object.entries({
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => (b ? a / b : 0),
    min: (a, b) => Math.min(a, b),
    max: (a, b) => Math.max(a, b),
    abs: (a) => Math.abs(a),
    sign: (a) => Math.sign(a),
    if: (c, a, b) => (c ? a : b),
  }),
);
const outputs = ["speed", "heading", "pitch", "roll", "slip"];
const inputs = new Set([...outputs, "gas", "turn", "brake", "dt"]);
const clamp = (x, limit) =>
  Number.isFinite(x) ? Math.max(-limit, Math.min(limit, x)) : 0;
function check(ok) {
  if (!ok) throw new Error("Invalid extension");
}
export function compile(d) {
  check(typeof d.id === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(d.id));
  check(typeof d.name === "string" && /^[A-Za-z0-9 _.-]{1,32}$/.test(d.name));
  check(Array.isArray(d.parts) && d.parts.length > 0 && d.parts.length <= 96);
  const vector = (a, min, max) =>
    Array.isArray(a) &&
    a.length === 3 &&
    a.every((x) => Number.isFinite(x) && x >= min && x <= max);
  for (const p of d.parts) {
    check(
      ["box", "sphere", "cylinder"].includes(p.shape) &&
        vector(p.size, 0.001, 12) &&
        vector(p.at, -8, 8) &&
        vector(p.rot ?? [0, 0, 0], -10, 10) &&
        typeof p.color === "string" &&
        /^#[0-9a-f]{6}$/i.test(p.color),
    );
  }
  let budget = 512;
  function expr(e, depth = 0) {
    check(depth <= 24 && --budget >= 0);
    if (Number.isFinite(e) && Math.abs(e) <= 10000) return () => e;
    if (inputs.has(e)) return (state) => state[e];
    check(Array.isArray(e) && ops.has(e[0]));
    const fn = ops.get(e[0]);
    check(e.length === fn.length + 1);
    const args = e.slice(1).map((x) => expr(x, depth + 1));
    return (state) => clamp(fn(...args.map((f) => f(state))), 1e6);
  }
  check(d.step && Object.keys(d.step).every((k) => outputs.includes(k)));
  const functions = outputs.map((k) => expr(d.step[k] ?? k));
  return (body, [gas, turn, brake]) => {
    const state = { ...body, gas, turn, brake: +brake, dt: 0.05 };
    const [speed, heading, pitch, roll, slip] = functions.map((f) => f(state));
    body.speed = clamp(speed, 55);
    const yaw = clamp(heading - body.heading, 0.2);
    body.heading += yaw;
    // Extensions specify heading directly. Derive a visual steering angle
    // from their signed turn radius without changing the authored path.
    const target =
      Math.abs(state.speed) > 0.1
        ? clamp(Math.atan((yaw * 2.82) / (state.speed * state.dt)), 0.6)
        : clamp(-turn * 0.6, 0.6);
    const previous = body.steer ?? 0;
    body.steer = previous + clamp(target - previous, 2.4 * state.dt);
    body.pitch = clamp(pitch, 0.45);
    body.roll = clamp(roll, 0.65);
    body.slip = clamp(slip, 0.8);
  };
}
