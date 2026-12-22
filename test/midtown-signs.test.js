import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import district from "../src/district.json" with { type:"json" };
import { decorateMidtown, removeMidtown } from "../public/midtown-signs.js";

test("Broadway signs face out from the surveyed walls and disappear on edits", t => {
  const noop = () => {};
  const context = {
    fillRect: noop, beginPath: noop, arc: noop, fill: noop,
    createLinearGradient: () => ({addColorStop: noop}), fillText: noop, createLinearGradient: () => ({ addColorStop: noop }),
  };
  const old = globalThis.document;
  globalThis.document = { createElement: () => ({getContext: () => context}) };
  t.after(() => {
    if (old === undefined) delete globalThis.document;
    else globalThis.document = old;
  });
  const lot = {...district.find(l=>l.id===12945),m:new T.Group()};
  decorateMidtown(lot);
  decorateMidtown(lot);
  assert.equal(lot.m.children.length,1);
  const group = lot.m.children[0];
  const direction=group.getWorldDirection(new T.Vector3());
  assert.ok(direction.x>.4 && direction.z<-.89);
  assert.ok(group.position.distanceTo(new T.Vector3(193.645,0,-1689.635))<.001);
  const blades=group.children.filter(m=>m.scale.y===17.88);
  assert.equal(blades.length,2);
  assert.ok(blades[0].getWorldDirection(new T.Vector3()).dot(
    blades[1].getWorldDirection(new T.Vector3()))<-.999);
  const material=blades[0].material;
  removeMidtown(lot);
  assert.equal(lot.m.children.length,0);
  decorateMidtown(lot);
  assert.ok(lot.m.children[0].children.some(m=>m.material===material));
  lot.rev=1;
  decorateMidtown(lot);
  assert.equal(lot.m.children.length,0);
});
