import test from "node:test";
import assert from "node:assert/strict";
import { CYCLE, LANES, oneWay, route, signal, solve } from "../public/signals.js";

test("spawn block traffic queues safely and obeys its signals", () => {
  for (let t = 0; t < CYCLE; t += 0.25)
    assert.ok(
      signal("avenue", t) === "red" || signal("street", t) === "red",
      `conflicting signals at ${t}`,
    );
  LANES.forEach((lane, id) => {
    const { cars, lines } = solve(lane, id);
    assert.equal(cars.length, lane.enter.length, `lane ${id} clears`);
    // Replay two overlapping cycles exactly as the client does.
    const rate = 4;
    for (let n = 0; n < CYCLE * rate; n++) {
      const seen = [];
      for (const car of cars)
        for (let age = (n - Math.round(car.t0 * rate) + CYCLE * rate) % (CYCLE * rate); age < car.path.length; age += CYCLE * rate) {
          seen.push([car.path[age], car.len]);
          const now = car.path[age] + car.len / 2,
            next = (car.path[age + 1] ?? car.path[age]) + car.len / 2;
          for (const [stop, group] of lines)
            if (now < stop - 0.1 && next >= stop + 0.1)
              assert.notEqual(signal(group, n / rate), "red", `lane ${id} ran a red at ${n / rate}`);
        }
      seen.sort((a, b) => b[0] - a[0]);
      for (let i = 1; i < seen.length; i++)
        assert.ok(
          seen[i - 1][0] - seen[i][0] > (seen[i - 1][1] + seen[i][1]) / 2,
          `lane ${id} overlap at ${n / rate}`,
        );
    }
  });
});

test("one-way streets follow the Manhattan grid", () => {
  assert.ok(oneWay("E 22 ST")[0] > 0);
  assert.ok(oneWay("W 21 ST")[0] < 0);
  assert.equal(oneWay("W 23 ST"), null);
  assert.ok(oneWay("5 AVE")[1] > 0);
  assert.ok(oneWay("MADISON AVE")[1] < 0);
});

test("traffic follows the lane through bends without sliding sideways", () => {
  for (const lane of LANES) {
    const road = route(lane.line);
    let [x, z, angle] = road.driveAt(0);
    for (let s = 0.05; s < road.length; s += 0.05) {
      const [u, v, next] = road.driveAt(s);
      const [a, b] = road.point(s);
      assert.ok(Math.hypot(u - a, v - b) <= 0.701);
      const tangent = Math.atan2(u - x, v - z);
      assert.ok(Math.cos(tangent - (angle + next) / 2) > Math.cos(0.1 * Math.PI / 180));
      assert.ok(Math.cos(next - angle) > Math.cos(0.01));
      [x, z, angle] = [u, v, next];
    }
  }
});

test("traffic slows before tight turns and regains speed on the straight", () => {
  let tightTurns = 0;
  for (const [id, lane] of LANES.entries()) {
    const { road, cars } = solve(lane, id);
    if (!road.bends.length) continue;
    for (const { path } of cars) {
      let accelerated = false;
      for (let i = 1; i < path.length; i++) {
        const speed = (path[i] - path[i - 1]) * 4;
        const yaw = road.driveAt(path[i])[2] - road.driveAt(path[i - 1])[2];
        const rate = Math.atan2(Math.sin(yaw), Math.cos(yaw)) * 4;
        assert.ok(Math.abs(rate * speed) < 2.23, "excess lateral acceleration");
        if (path[i] > road.bends.at(-1).end && speed > 8) accelerated = true;
      }
      assert.ok(accelerated);
      tightTurns++;
    }
  }
  assert.ok(tightTurns > 0);
});

test("5 Ave traffic obeys the arrow board and clears the street work", async () => {
  const { drums } = await import("../examples/street-drums.mjs"),
    { parts } = drums({ origin: { x: 0, z: 0 }, state: {}, dt: 0, players: [] });
  const samples = LANES.map(({ line }) => {
    const road = route(line);
    return Array.from({ length: Math.floor(road.length * 2) }, (_, i) => road.driveAt(i / 2));
  });
  const nearest = (lane, x, z) => Math.min(...lane.map(([u, v]) => Math.hypot(u - x, v - z)));
  // Half a car, half a drum and a hand's width.
  for (const { at } of parts)
    samples.forEach((lane, id) =>
      assert.ok(nearest(lane, at[0], at[2]) > 1.45, `lane ${id} hits the drum at ${at[0]}, ${at[2]}`));
  // Cars still fit beside the Broadway lane.
  for (const [x, z] of samples[0])
    if (z > -200 && z < -140) assert.ok(nearest(samples[1], x, z) > 2.5, `squeezed at ${x}, ${z}`);
});
