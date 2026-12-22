import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { mountPlazaPart } from "../public/plaza-live.js";
import { rendererUpdater } from "../public/vehicle-live.js?v=4";

test("two connected scenes keep the old kiosk through a failed load and swap it on retry", async () => {
  const manifest = { "plaza-kiosks": "1234567890abcdef" };
  const clients = [1, 2].map(() => {
    const parent = new T.Group(), occupant = new T.Group(), handlers = new Map();
    parent.add(occupant);
    const make = mod => {
      const root = new T.Group();
      if (mod.valid) root.add(new T.Mesh());
      return root;
    };
    mountPlazaPart(parent, "plaza-kiosks", {valid:true}, make, (k,v)=>handlers.set(k,v));
    const old = parent.children[1];
    let disposed = 0;
    old.children[0].geometry.addEventListener("dispose",()=>disposed++);
    const update = rendererUpdater({"plaza-kiosks":{}}, handlers,
      async url => ({valid:url.endsWith("?retry=1")}), ()=>{});
    return async () => {
      await update(manifest);
      assert.equal(parent.children[1],old);
      assert.equal(disposed,0);
      await update(manifest);
      const next = parent.children[1];
      assert.notEqual(next,old);
      assert.equal(disposed,1);
      await update(manifest);
      assert.deepEqual(parent.children,[occupant,next]);
    };
  });
  await Promise.all(clients.map(run=>run()));
});
