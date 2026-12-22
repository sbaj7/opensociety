import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { SITES, landmarks } from "../public/landmarks.js";

test("a landmark replaces its lot only once it has loaded, and a missing one leaves no hole", async () => {
  const models = new Map(), refreshed = [], scene = new T.Scene(), model = new T.Group();
  const update = landmarks({
    scene, renderer: {}, models, refresh: (id) => refreshed.push(id),
    sites: [["good", [7, 8], [0, 0], 100], ["gone", [9], [0, 50], 100]],
    load: async (url) => { if (url.includes("gone")) throw Error("404"); return { build: () => model }; },
  });
  update({ x: 500, z: 0 }, 0);
  assert.equal(models.size, 0, "far away nothing is fetched");
  for (let i = 0; i < 4; i++) { update({ x: 0, z: 0 }, 0); await new Promise((r) => setTimeout(r)); }
  assert.deepEqual([...models.keys()], [7, 8]);
  assert.deepEqual(refreshed, [7, 8]);
  assert.equal(scene.children.length, 1);
  update({ x: 500, z: 0 }, 0);
  assert.equal(scene.children[0].visible, false);
});
test("each site is listed once", () => {
  assert.equal(new Set(SITES.map((s) => s[0])).size, SITES.length);
});

test("a shared module keeps edited houses independent of their neighbours", async () => {
  const models = new Map(), group = new T.Group();
  for (const id of [1, 2]) {
    const house = new T.Group();
    house.name = "lot-" + id;
    group.add(house);
  }
  const update = landmarks({
    scene: new T.Scene(), models, sites: [["row", [1, 2], [0, 0], 300]],
    load: async () => ({ build: () => group }),
    refresh: id => { models.get(id).visible = id !== 1; },
  });
  update({ x: 0, z: 0 }, 0);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(group.children[0].visible, false);
  assert.equal(group.children[1].visible, true);
  assert.equal(group.visible, true);
});
