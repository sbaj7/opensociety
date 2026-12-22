import { test } from "node:test";
import assert from "node:assert/strict";
import { showLandmark } from "../public/landmarks.js";

const restored = {
  id: 507159,
  h: 92,
  height: 92,
  rev: 2,
  color: "#d9b6a4",
  tiers: [],
};

test("the restored Flatiron and untouched landmarks use their detailed models", () => {
  assert.equal(showLandmark(restored), true);
  assert.equal(showLandmark({ id: 778052, h: 381 }), true);
  assert.equal(showLandmark({ id: 778052, h: 381, height: 381, rev: 0 }), true);
});

test("a new edit supersedes the restored Flatiron even with identical paint", () => {
  for (const edit of [
    { rev: 3 },
    { rev: 1 },
    { color: "#d9b6a5" },
    { height: 0 },
    { height: 91 },
    { tiers: [{ height: 92, scale: 0.8, color: restored.color }] },
  ]) {
    assert.equal(showLandmark({ ...restored, ...edit }), false, JSON.stringify(edit));
  }
});

test("the restoration exception never hides player changes on other lots", () => {
  assert.equal(showLandmark({ ...restored, id: 778052 }), false);
  assert.equal(showLandmark({ id: 778052, h: 381, height: 382 }), false);
  assert.equal(showLandmark({ id: 778052, h: 381, tiers: [{ height: 381 }] }), false);
});
