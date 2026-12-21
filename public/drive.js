// Bicycle model. Speeds in m/s, distances in meters, steering angle in radians.
export function drive(body, throttle, turn, handbrake, dt) {
  const speed = Math.abs(body.speed),
    braking = body.speed * throttle < 0;
  const steering = (-turn * 0.57) / (1 + 0.068 * speed);
  body.steer += (steering - body.steer) * (1 - Math.exp(-7 * dt));
  const drag = 0.42 + 0.006 * speed * speed + (handbrake ? 6 : 0);
  let impulse =
    throttle * (braking ? 12 : throttle < 0 ? 3.5 : 8 / (1 + 0.026 * speed));
  const v = body.speed + impulse * dt;
  body.speed =
    Math.sign(v) *
    Math.max(0, Math.min(v < 0 ? 9 : 46, Math.abs(v) - drag * dt));
  const limit = (handbrake ? 13 : 9.1) / Math.max(4, speed);
  const omega = Math.max(
    -limit,
    Math.min(limit, (body.speed * Math.tan(body.steer)) / 2.68),
  );
  body.heading += omega * dt;
  body.slip +=
    (omega * (handbrake ? 0.37 : 0.075) - body.slip) * (1 - Math.exp(-dt * 5));
  body.roll +=
    (omega * body.speed * 0.007 - body.roll) * (1 - Math.exp(-dt * 6));
  body.pitch +=
    ((impulse - Math.sign(v) * drag) * 0.003 - body.pitch) *
    (1 - Math.exp(-dt * 5));
}
