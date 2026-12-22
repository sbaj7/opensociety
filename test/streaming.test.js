import test from "node:test";
import assert from "node:assert/strict";
import { streamTiles } from "../public/tiles.js";

function loader(t) {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, { signal }) => {
    requests.push({ url, signal });
    return { ok: true, json: async () => ({ lots: [], roads: [] }) };
  });
  const update = streamTiles({
    world: { tileSize: 256, tiles: "{ix}:{iz}" },
    lots: [],
    roads: [],
    byId: new Map(),
  });
  return { update, requests };
}

test("approaching a boundary prioritizes the next block in every direction", async (t) => {
  const { update, requests } = loader(t);
  for (const [dx, dz] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    const before = requests.length,
      base = before * 10;
    update(base * 256 + 128 + dx * 120, 128 + dz * 120, dx * 25, dz * 25);
    assert.deepEqual(
      requests.slice(-3, -1).map((r) => r.url),
      [base + ":0", base + dx + ":" + dz],
    );
    assert.equal(requests.length - before, 3);
    await new Promise((resolve) => setImmediate(resolve));
  }
});

test("turning within a block reprioritizes pending work without reloading any tile", async (t) => {
  const { update, requests } = loader(t);
  update(128, 128, 40, 0);
  assert.equal(requests[1].url, "1:0");
  for (let i = 0; i < 24; i++) {
    await new Promise((resolve) => setImmediate(resolve));
    update(128, 128, -40, 0);
  }
  assert.equal(requests[3].url, "-1:0");
  assert.equal(requests.length, 25);
  assert.equal(new Set(requests.map((r) => r.url)).size, 25);
  assert.ok(requests.every((r) => !r.signal.aborted));
});

test("a reversal preserves all three unfinished requests and prioritizes the new route next", async (t) => {
  const { update, requests } = loader(t);
  update(128, 128, 30, 0);
  update(128, 128, -30, 0);
  assert.equal(requests.length, 3);
  assert.ok(requests.every((r) => !r.signal.aborted));
  await new Promise((resolve) => setImmediate(resolve));
  update(128, 128, -30, 0);
  assert.equal(requests[3].url, "-1:0");
});
