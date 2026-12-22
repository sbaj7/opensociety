import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { createCurbs } from "../public/midtown-curbs.js";
import tile from "../public/tiles/1/-7.json" with { type: "json" };

test("Midtown crossing furniture follows streamed junctions and releases cell resources", async (t) => {
  const labels = [];
  const ctx = new Proxy(
    {
      fillText(text) {
        labels.push(text);
      },
    },
    { get: (obj, key) => obj[key] ?? (() => {}) },
  );
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  const scene = new T.Scene();
  const curbs = createCurbs(scene);
  const junction = tile.roads
    .filter((r) => r[1].some(([x, z]) => x === 257.6 && z === -1670.71))
    .map(([name, path, w]) => [name, path.slice(0, 2), w]);
  assert.equal(junction.length, 4);
  const avenue = junction.filter(([n]) => n === "7 AVE");
  const cross = junction.filter(([n]) => n === "W 42 ST");
  const meshes = () => scene.children.flatMap((g) => g.children);
  avenue.forEach(curbs.add);
  await Promise.resolve();
  assert.equal(meshes().length, 0);
  cross.forEach(curbs.add);
  cross.forEach(curbs.add);
  await Promise.resolve();
  assert.ok(labels.includes("7 AVE") && labels.includes("W 42 ST"));
  const poles = meshes().filter((m) => m.geometry.type === "CylinderGeometry");
  assert.equal(
    poles.reduce((total, m) => total + m.count, 0),
    4 * 4,
  );
  assert.ok(scene.children.every((g) => g.children.length <= 4));
  let stripes = 0;
  for (const mesh of meshes().filter(
    (m) => m.geometry.type === "BoxGeometry",
  )) {
    for (let i = 0; i < mesh.count; i++) {
      const mat = new T.Matrix4();
      mesh.getMatrixAt(i, mat);
      const scale = new T.Vector3().setFromMatrixScale(mat);
      if (scale.y < 0.015) {
        stripes++;
        assert.equal(mesh.material.polygonOffset, true);
        assert.ok(mesh.material.polygonOffsetFactor <= -4);
        assert.ok(mesh.material.polygonOffsetUnits < -8);
        assert.equal(mesh.castShadow, false);
        assert.ok(
          Math.abs(scale.x - 0.58) < 0.001 && Math.abs(scale.z - 3.25) < 0.001,
        );
        assert.ok(mat.elements[13] > 0.02);
      }
    }
  }
  assert.equal(
    stripes,
    junction.reduce((sum, r) => sum + Math.floor((r[2] - 0.45) / 1.2), 0),
  );
  let disposed = 0;
  const faces = meshes().filter((m) => !m.isInstancedMesh);
  faces.forEach((m) =>
    m.material.map.addEventListener("dispose", () => disposed++),
  );
  cross.forEach(curbs.remove);
  await Promise.resolve();
  assert.equal(meshes().length, 0);
  assert.equal(disposed, faces.length);
  cross.forEach(curbs.add);
  await Promise.resolve();
  assert.ok(meshes().length);
  junction.forEach(curbs.remove);
  await Promise.resolve();
  assert.equal(scene.children.length, 0);
  junction.forEach(curbs.add);
  curbs.dispose();
  await Promise.resolve();
  assert.equal(scene.children.length, 0);
});
