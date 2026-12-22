import { test } from "node:test";
import assert from "node:assert/strict";
import { clockAngles } from "../public/madison-towers.js";

const degrees = (iso) => clockAngles(Date.parse(iso)).map((a) => Math.round((a * 180) / Math.PI));
test("the Metropolitan Life clock shows New York time through both clock changes", () => {
  assert.deepEqual(degrees("2026-12-21T20:30:00Z"), [105, 180], "3:30 pm in winter");
  assert.deepEqual(degrees("2026-07-04T16:20:00Z"), [10, 120], "12:20 pm in summer");
  // Clocks go back at 2 am on 1 November 2026: 1:45 comes round twice.
  assert.deepEqual(degrees("2026-11-01T05:45:00Z"), degrees("2026-11-01T06:45:00Z"));
  // They go forward on 8 March 2026: 1:59 is followed by 3:00.
  assert.deepEqual(degrees("2026-03-08T07:00:00Z"), [90, 0]);
});
