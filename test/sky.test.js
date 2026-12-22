import test from "node:test";
import assert from "node:assert/strict";
import { noise } from "../public/sky.js";

test("cloud texture tiles without a seam and covers the full range", () => {
  const n = 64, data = noise(n), at = (x, y, c) => data[(((y + n) % n) * n + ((x + n) % n)) * 4 + c];
  for (const c of [0, 1]) {
    let inside = 0, seam = 0, low = 255, high = 0;
    for (let i = 0; i < n; i++) {
      seam = Math.max(seam, Math.abs(at(0, i, c) - at(-1, i, c)), Math.abs(at(i, 0, c) - at(i, -1, c)));
      for (let j = 1; j < n; j++) inside = Math.max(inside, Math.abs(at(j, i, c) - at(j - 1, i, c)));
      for (let j = 0; j < n; j++) { low = Math.min(low, at(j, i, c)); high = Math.max(high, at(j, i, c)); }
    }
    assert.ok(seam <= inside * 1.2, `seam ${seam}, inside ${inside}`);
    assert.ok(low < 5 && high > 250);
  }
});
