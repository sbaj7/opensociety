import test from "node:test";
import assert from "node:assert/strict";
import { drums } from "../examples/street-drums.mjs";
import { sandbox } from "../src/sandbox.js";
test("drums tip from a glancing strike, remain down, and recover when clear", async () => {
  const run = await sandbox(),
    input = { origin: { x: 89, z: -159 }, state: {}, dt: 0.1, players: [] };
  const tick = () => {
    const r = run(drums.toString(), input);
    input.state = { motion: r.motion };
    return r;
  };
  const original = tick();
  const [x, , z] = original.parts[0].at;
  const car = { x: x + 89, z: z - 157, heading: 0, speed: 0 };
  input.players = [car];
  assert.deepEqual(tick(), original);
  car.speed = 15;
  car.x += 2;
  assert.deepEqual(tick(), original);
  car.x -= 1;
  assert.equal(Object.keys(tick().motion).length, 1);
  input.players = [];
  for (let i = 0; i < 25; i++) tick();
  const down = tick();
  assert.ok(down.parts[0].at[2] < z - 2);
  assert.ok(Math.abs(down.parts[2].at[1] - down.parts[0].at[1]) < 0.001);
  assert.deepEqual(down.parts.slice(4), original.parts.slice(4));
  input.state.motion[0][0] = 18;
  assert.deepEqual(tick(), original);
});
