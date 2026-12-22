import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { rearMirror } from "../public/rear-mirror.js";

test("mirror faces backwards, flips the street and restores the main pass", () => {
  const scene = new T.Scene(), driver = new T.PerspectiveCamera();
  driver.position.set(5, 1, 6);
  const root = new T.Group(), car = new T.Group();
  driver.add(root);
  scene.add(driver, car);
  const reflect = rearMirror(root);
  const {position, uv} = root.children[0].children.at(-1).geometry.attributes;
  assert.ok(position.getX(0) * (uv.getX(0) - .5) < 0);
  const main = {};
  let target = main, passes = 0;
  const renderer = {
    shadowMap: {autoUpdate:true},
    getRenderTarget: () => target,
    setRenderTarget: t => target = t,
    render(world, camera) {
      passes++;
      assert.equal(world, scene);
      assert.equal(root.visible || car.visible || this.shadowMap.autoUpdate, false);
      assert.equal(target.width, 448);
      assert.ok(camera.far <= 160);
      assert.ok(camera.position.equals(driver.position));
      assert.ok(camera.getWorldDirection(new T.Vector3()).x > .99);
      if (passes === 2) throw Error("lost");
    }
  };
  const draw = now => reflect(renderer, scene, car, driver, Math.PI/2, now);
  draw(0);
  draw(50);
  assert.equal(passes,1);
  assert.throws(() => draw(82), /lost/);
  assert.equal(target,main);
  assert.ok(root.visible && car.visible && renderer.shadowMap.autoUpdate);
});

test("slow clients can draw the road between reflections", () => {
  const reflect = rearMirror(new T.Group());
  const scene = new T.Scene(), driver = new T.PerspectiveCamera(), car = new T.Group();
  let passes = 0;
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => null,
    setRenderTarget() {},
    render() { passes++; },
  };
  for (let ms = 0; ms < 600; ms += 60) reflect(renderer, scene, car, driver, 0, ms);
  assert.equal(passes, 4);
});
