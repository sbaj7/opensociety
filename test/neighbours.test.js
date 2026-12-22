import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("modelled buildings stand on their surveyed lots at their surveyed height", async () => {
  const brush = new Proxy({}, { get: (_, k) => (k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  const { MODELS } = await import("../public/neighbours.js"),
    T = await import("../public/three.module.min.js"),
    { lots } = JSON.parse(readFileSync(new URL("../public/city.json", import.meta.url)));
  for (const [id, build] of MODELS) {
    const model = build({ capabilities: { getMaxAnisotropy: () => 1 } }),
      lot = lots.find((l) => l.id === id),
      box = new T.Box3().setFromObject(model);
    for (const v of [...box.min, ...box.max]) assert.ok(Number.isFinite(v), `lot ${id} has broken geometry`);
    const xs = lot.p.map((p) => p[0]), zs = lot.p.map((p) => p[1]);
    // Cornices, poles and awnings may overhang the outline.
    assert.ok(box.min.x > Math.min(...xs) - 5 && box.max.x < Math.max(...xs) + 5, `lot ${id} leaves its plot`);
    assert.ok(box.min.z > Math.min(...zs) - 14 && box.max.z < Math.max(...zs) + 5, `lot ${id} leaves its plot`);
    assert.ok(Math.abs(box.max.y - lot.h) < 6, `lot ${id} is ${box.max.y} m tall, surveyed ${lot.h}`);
  }
  delete globalThis.document;
});
