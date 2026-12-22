import test from "node:test";
import assert from "node:assert/strict";

test("shop panes carry their true size and direction to the interior shader", async () => {
  const brush = new Proxy({}, { get: (_, k) => (k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  const { masonry, straight } = await import("../public/masonry.js");
  const kit = masonry({ capabilities: { getMaxAnisotropy: () => 1 } });
  const f = straight([10, 5], [10, 25]);
  kit.opening(f, 0, 8, 0, 6, { c: 4, w: 3.2, sill: 0.4, head: 4, mat: "base", row: 3 });
  kit.opening(f, 8, 12, 0, 6, { c: 10, w: 1.2, sill: 1, head: 3, mat: "base" });
  const mesh = kit.finish().children.find((m) => m.material === kit.mats.shop);
  delete globalThis.document;
  const { room, along, uv, position } = mesh.geometry.attributes;
  assert.equal(room.count, position.count);
  assert.equal(position.count, 6, "ordinary windows stay out of the shop mesh");
  for (let i = 0; i < room.count; i++) {
    assert.ok(Math.abs(room.getX(i) - 3.2) < 1e-5 && Math.abs(room.getY(i) - 3.6) < 1e-5);
    assert.ok(Math.abs(room.getW(i) - 0.4) < 1e-5);
    assert.deepEqual([along.getX(i), along.getY(i)], [0, 1]);
    assert.ok(Math.abs(position.getZ(i) - (5 + 4 - 1.6 + uv.getX(i))) < 1e-4, "uv is metres along the wall");
  }
});
