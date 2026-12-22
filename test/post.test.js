import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { post } from "../public/post.js";

function rig(steady) {
  const passes = [];
  let target = null;
  const renderer = {
    getDrawingBufferSize: (v) => v.set(1201, 801),
    setRenderTarget: (t) => (target = t),
    render: (scene) => passes.push({ scene, target }),
  };
  return { picture: post(renderer, steady), passes };
}
const scene = new T.Scene(), camera = new T.PerspectiveCamera(65, 1.5, 0.15, 2400);

test("the city is drawn to a buffer and finished on the screen", () => {
  const { picture, passes } = rig(true);
  picture.render(scene, camera);
  assert.equal(passes[0].scene, scene);
  assert.ok(passes[0].target.depthTexture, "occlusion needs depth");
  assert.deepEqual([passes[0].target.width, passes[0].target.height], [1201, 801]);
  assert.equal(passes.at(-1).target, null, "the last pass must reach the canvas");
  assert.equal(passes.length, 14);
});

test("a slow machine drops the shading but keeps the picture", () => {
  const clock = performance.now;
  let now = 0;
  performance.now = () => now;
  try {
    for (const steady of [false, true]) {
      const { picture, passes } = rig(steady);
      for (let i = 0; i < 400; i++) { now += 45; picture.render(scene, camera); }
      assert.equal(picture.rich, steady);
      passes.length = 0;
      picture.render(scene, camera);
      assert.equal(passes.at(-1).target, null);
      assert.equal(passes.length, steady ? 14 : 2);
    }
  } finally { performance.now = clock; }
});
