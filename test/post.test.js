import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { post } from "../public/post.js";

function rig(steady, mobile = false) {
  const passes = [];
  let target = null;
  let ratio = 1;
  const renderer = {
    getSize: (v) => v.set(1201, 801),
    setPixelRatio: (r) => (ratio = r),
    getDrawingBufferSize: (v) => v.set(Math.floor(1201 * ratio), Math.floor(801 * ratio)),
    setRenderTarget: (t) => (target = t),
    render: (scene) => passes.push({ scene, target }),
  };
  return { picture: post(renderer, steady, mobile), passes };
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

// Runs frames of a fixed length against a fake clock.
function run(picture, frames, length, clock) {
  for (let i = 0; i < frames; i++) { clock.now += length; picture.render(scene, camera); }
}
function withClock(density, body) {
  const real = performance.now, clock = { now: 1000 };
  performance.now = () => clock.now;
  globalThis.devicePixelRatio = density;
  try { body(clock); } finally { performance.now = real; delete globalThis.devicePixelRatio; }
}

test("a slow machine gives up sharpness first, then shading, and keeps the picture", () =>
  withClock(2, (clock) => {
    const { picture, passes } = rig(false);
    run(picture, 50, 45, clock);
    assert.equal(picture.ratio, 1.5);
    run(picture, 150, 45, clock);
    assert.ok(picture.ratio < 1.5 && picture.rich);
    run(picture, 500, 45, clock);
    assert.equal(picture.ratio, 1);
    assert.equal(picture.rich, false);
    passes.length = 0;
    picture.render(scene, camera);
    assert.equal(passes.length, 2);
    assert.equal(passes.at(-1).target, null);
  }));

test("smooth machines, stalls and pinned cameras keep full quality", () =>
  withClock(2, (clock) => {
    const smooth = rig(false).picture;
    for (let i = 0; i < 20; i++) { run(smooth, 60, 16.7, clock); clock.now += 900; }
    assert.equal(smooth.ratio, 1.5);
    const film = rig(true).picture;
    run(film, 600, 45, clock);
    assert.ok(film.ratio === 2 && film.rich);
  }));

test("very large screens stay inside the pixel budget", () =>
  withClock(3, () => {
    const { picture, passes } = rig(true);
    picture.render(scene, camera);
    const { width, height } = passes[0].target;
    assert.ok(picture.ratio <= 2 && width * height < 5.7e6);
  }));

test("wet streets reuse scene depth, follow the camera and skip phones and explore mode", () => {
  const view = new T.PerspectiveCamera(65, 1.5, .15, 2400);
  view.position.set(94,3.4,-169);
  view.updateMatrixWorld();
  for (const mobile of [false,true]) {
    const { picture, passes } = rig(false, mobile);
    picture.render(scene,view);
    const uniforms = passes.at(-1).scene.children[0].material.uniforms;
    assert.equal(uniforms.wetStreet.value,mobile ? 0 : 1);
    assert.deepEqual(uniforms.cameraWorld.value.elements,view.matrixWorld.elements);
    assert.equal(uniforms.depth.value,passes[0].target.depthTexture);
    assert.equal(passes.filter(p=>p.scene===scene).length,1);
    view.position.y=300;
    view.updateMatrixWorld();
    picture.render(scene,view);
    assert.equal(uniforms.wetStreet.value,0);
    view.position.y=3.4;
    view.updateMatrixWorld();
  }
});
