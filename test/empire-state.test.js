import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the Empire State Building fills its surveyed lot, steps in as it rises and stays cheap", async () => {
  const brush = new Proxy({}, { get: (_, k) => (k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  const { build, tick, LEVEL, LOT } = await import("../public/empire-state.js");
  const root = build({ capabilities: { getMaxAnisotropy: () => 1 } });
  delete globalThis.document;
  const lot = JSON.parse(readFileSync(new URL("../public/tiles/1/-4.json", import.meta.url))).lots.find((l) => l.id === LOT);
  const inside = (x, z) => lot.p.reduce((odd, [a, b], i) => {
    const [c, d] = lot.p[(i + 1) % lot.p.length];
    return b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a ? !odd : odd;
  }, false);
  let triangles = 0, draws = 0, top = 0, reach = lot.p.map(() => Infinity);
  const spread = [0, 0, 0];
  root.traverse((m) => {
    if (!m.isMesh) return;
    draws++;
    const { position, normal } = m.geometry.attributes;
    triangles += position.count / 3;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      assert.ok(Number.isFinite(x + y + z + normal.getX(i)));
      top = Math.max(top, y);
      if (y < 25) lot.p.forEach(([a, b], k) => (reach[k] = Math.min(reach[k], Math.hypot(x - a, z - b))));
      if (y > LEVEL.base + 4 && y < LEVEL.f85) assert.ok(inside(x, z), "nothing above the base leaves the lot");
      [40, 200, 290].forEach((h, k) => { if (y > h) spread[k] = Math.max(spread[k], Math.hypot(x - 367, z + 826)); });
    }
  });
  assert.ok(Math.abs(top - 443.2) < 0.1, "published height to the tip");
  // Every surveyed corner on a street or the rear wing carries a wall; small jogs in the party wall do not.
  for (const k of [1, 4, 5, 7, 8, 13]) assert.ok(reach[k] < 0.8, `corner ${k} is ${reach[k]}`);
  assert.ok(spread[0] > spread[1] && spread[1] > spread[2]);
  assert.ok(triangles < 150000 && draws <= 14, `${triangles} triangles, ${draws} draws`);
  const near = root.children.find((c) => c.isGroup);
  tick(0, { x: 367, z: 1100 });
  assert.equal(near.visible, false);
  tick(0, { x: 440, z: -790 });
  assert.equal(near.visible, true);
  console.log("empire-state", triangles, "triangles", draws, "draws");
});
