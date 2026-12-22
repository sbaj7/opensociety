import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "../public/three.module.min.js";

test("the terminal fills its surveyed lot, keeps New York time and clears the street", async () => {
  const brush = new Proxy({}, { get: (_, k) => (k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  globalThis.document = { createElement: () => ({ getContext: () => brush }) };
  const { build, tick, newYork, local, soffit, SPANS, LOT, SURVEY } = await import("../public/grand-central.js");
  const started = performance.now(), model = await build({ capabilities: { getMaxAnisotropy: () => 1 } });
  delete globalThis.document;
  model.updateMatrixWorld(true);
  const tile = JSON.parse(readFileSync(new URL("../public/tiles/3/-5.json", import.meta.url))),
    lot = tile.lots.find((l) => l.id === LOT);
  for (const p of SURVEY) assert.ok(lot.p.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01), "every corner is surveyed");
  // Local metres land back on the survey.
  const [x, z] = local(lot.p[4]), back = new T.Vector3(x, 0, z).applyMatrix4(model.matrixWorld);
  assert.ok(Math.hypot(back.x - lot.p[4][0], back.z - lot.p[4][1]) < 0.01);
  let triangles = 0, calls = 0;
  const list = [];
  model.traverse((m) => {
    if (!m.isMesh) return;
    calls++; list.push([Object.entries(model.children).length, m.material.color?.getHexString(), m.count ?? 1, (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3]);
    const g = m.geometry;
    assert.ok(g.attributes.position.array.every(Number.isFinite), "no broken vertices");
    triangles += ((g.index?.count ?? g.attributes.position.count) / 3) * (m.count ?? 1);
  });
  if (process.env.LIST) console.log(list.map((l) => l.join(" ")).join("\n"));
  console.log({ triangles, calls, ms: Math.round(performance.now() - started) });
  assert.ok(triangles < 150000 && calls <= 25);
  // Trucks pass beneath: 14 ft over every lane of 42nd Street.
  for (let s = 24.4; s <= 41.2; s += 0.4) assert.ok(soffit(SPANS[0], s) > 4.26, `clear at ${s}`);
  assert.equal(Math.floor(newYork(Date.UTC(2026, 0, 5, 17, 30))), 12 * 60 + 30);
  assert.equal(Math.floor(newYork(Date.UTC(2026, 6, 5, 17, 30))), 13 * 60 + 30);
  tick();
});
