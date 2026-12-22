// Mid-size sedan at real scale. SI units: m, s, kg, rad.
// Body state: speed (m/s along heading), heading, steer (front wheel angle),
// slip (body sideslip), pitch and roll (visual, radians).
const G = 9.81,
  MASS = 1500,
  WHEELBASE = 2.7,
  MU = 0.95, // dry asphalt, road tyres
  POWER = 140000, // W at the wheels
  TRACTION = 4.3, // launch limit, m/s^2 (front-drive, ~0.44 g)
  BRAKE = 0.9 * MU * G, // ABS stop, ~8.4 m/s^2
  DRAG = (0.5 * 1.2 * 0.3 * 2.25) / MASS, // 0.5 rho Cd A / m
  ROLLING = 0.013 * G,
  ENGINE_BRAKE = 0.7,
  REVERSE_MAX = 8,
  TOP = 50,
  STEER_LOCK = 0.6,
  STEER_RATE = 2.4; // wheel angle rad/s for a keyboard driver

const clamp = (x, a) => Math.max(-a, Math.min(a, x));
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export function drive(body, throttle, turn, handbrake, dt) {
  const v = body.speed,
    speed = Math.abs(v),
    dir = Math.sign(v);

  // Speed-sensitive lock: a digital input asks for slightly more lateral grip
  // than the tyres have, so the car settles into mild understeer at the limit.
  const lock = Math.min(
    STEER_LOCK,
    Math.atan((WHEELBASE * MU * G * 1.1) / Math.max(speed * speed, 1e-3)),
  );
  body.steer += clamp(-turn * lock - body.steer, STEER_RATE * dt);

  // Longitudinal forces.
  let accel = 0;
  const braking = throttle !== 0 && dir !== 0 && Math.sign(throttle) !== dir;
  if (braking) accel = -dir * BRAKE;
  else if (throttle > 0)
    accel = Math.min(TRACTION, POWER / (MASS * Math.max(speed, 1)));
  else if (throttle < 0) accel = speed < REVERSE_MAX ? -3 : 0;
  let resist = DRAG * v * v + ROLLING;
  if (throttle === 0 && speed) accel = -dir * Math.min(ENGINE_BRAKE, speed / dt);
  if (handbrake) resist += 0.5 * MU * G; // rear axle locked

  // Lateral: kinematic yaw from the bicycle model, capped by front grip.
  const kinematic = (v * Math.tan(body.steer)) / WHEELBASE;
  const grip = (MU * G) / Math.max(speed, 2);
  let omega = clamp(kinematic, grip);
  if (handbrake && speed > 4)
    // Locked rears lose lateral grip: the tail steps out and the car rotates.
    omega = clamp(kinematic * 1.6, grip * 2.2);
  // The tyre contact patch shares one force budget between acceleration,
  // braking and cornering. Aerodynamic drag is external to that budget.
  // A locked rear axle can rotate the body faster than the travel direction.
  const scrub = Math.max(0, Math.abs(kinematic) - grip) * speed * 0.35;
  accel -= dir * Math.min(scrub, speed / dt);
  if (!handbrake) {
    const demand = Math.hypot(accel, omega * v);
    if (demand > MU * G) accel *= MU * G / demand;
  }
  let next = v + accel * dt;
  const drop = resist * dt;
  if (Math.abs(next) <= drop || (braking && Math.sign(next) !== dir))
    next = 0;
  else next -= Math.sign(next) * drop;
  body.speed = Math.max(-REVERSE_MAX, Math.min(TOP, next));

  if (!handbrake) {
    const lateralLimit = Math.sqrt(Math.max(0, (MU*G)**2 - accel**2));
    omega = clamp(omega, lateralLimit / Math.max(Math.abs(body.speed), 2));
  }
  body.heading += omega * dt;
  const lateral = omega * body.speed;
  const slipTarget = handbrake
    ? clamp(omega * 0.42, 0.65)
    : clamp((lateral / (MU * G)) * 0.06, 0.08);
  body.slip += (slipTarget - body.slip) * ease(handbrake ? 2.2 : 5, dt);
  // Damped suspension response, integrated in small steps at the 20 Hz
  // server rate. The body settles after a steering or brake release.
  const roll = clamp(lateral / G, 1.2) * .055;
  const pitch = clamp((body.speed - v) / (dt * G), 1) * .035;
  const steps = Math.ceil(dt / .01), h = dt / steps;
  body.rollRate ??= 0;
  body.pitchRate ??= 0;
  for (let i = 0; i < steps; i++) {
    body.rollRate += (100 * (roll - body.roll) - 13 * body.rollRate) * h;
    body.pitchRate += (144 * (pitch - body.pitch) - 16 * body.pitchRate) * h;
    body.roll += body.rollRate * h;
    body.pitch += body.pitchRate * h;
  }
}
