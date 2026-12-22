import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, spawn } from "../src/simulation.js";
import { leaveRule } from "../src/rules.js";
import { compile } from "../src/program.js";

const edits = new Map();
const neutral = [0, 0, false];
function corner() {
  const body = { ...spawn(), speed: 20 };
  advance(body, [-1, 1, false], edits);
  assert.ok(body.rollRate && body.pitchRate);
  return body;
}

function assertSettled(body) {
  advance(body, neutral, edits);
  assert.equal(body.speed, 0);
  assert.equal(body.roll, 0);
  assert.equal(body.pitch, 0);
}

test("a parked custom car does not replay the factory suspension on handoff", () => {
  const body = corner();
  const park = compile({
    id: "park",
    name: "Park",
    parts: [{ shape: "box", size: [1, 1, 1], at: [0, 0, 0], color: "#112233" }],
    step: { speed: 0, pitch: 0, roll: 0, slip: 0 },
  });
  advance(body, neutral, edits, park);
  assertSettled(body);
});

test("leaving a manual rule clears stored suspension motion", () => {
  const player = corner();
  leaveRule({ player, rule: "manual", manual: true });
  assertSettled(player);
});
