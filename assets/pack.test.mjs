import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pack, uploadArgs } from "./pack.mjs";
function glb(uri) {
  const text = JSON.stringify({
    asset: { version: "2.0" },
    buffers: [{ byteLength: 36, uri }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
    scene: 0,
  });
  const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4));
  const h = Buffer.alloc(20),
    bin = Buffer.alloc(44);
  [0x46546c67, 2, 64 + json.length, json.length, 0x4e4f534a].forEach((x, i) =>
    h.writeUInt32LE(x, i * 4),
  );
  bin.writeUInt32LE(36);
  bin.writeUInt32LE(0x004e4942, 4);
  bin.writeFloatLE(1, 20);
  bin.writeFloatLE(1, 36);
  return Buffer.concat([h, json, bin]);
}
test("packs triangles deterministically, retains older versions and rejects references", (t) => {
  const base = mkdtempSync(join(tmpdir(), "os-asset-"));
  t.after(() => rmSync(base, { recursive: true }));
  const g = join(base, "triangle.glb"),
    u = join(base, "triangle.usda");
  writeFileSync(g, glb());
  const text =
    '#usda 1.0\ndef Mesh "Triangle" {\n point3f[] points = [(0,0,0),(1,0,0),(0,1,0)]\n int[] faceVertexCounts = [3]\n int[] faceVertexIndices = [0,1,2]\n uniform token subdivisionScheme = "none"\n}\n';
  writeFileSync(u, text);
  const a = pack(base, [u, g]);
  assert.equal(a.manifest.key, pack(base, [g, u]).manifest.key);
  assert.equal(a.objects.length, 3);
  assert.equal(
    JSON.parse(readFileSync(join(base, a.manifest.key))).files.length,
    2,
  );
  const plan = uploadArgs(base, a.manifest, "example-bucket");
  assert.equal(plan[plan.indexOf("--if-none-match") + 1], "*");
  writeFileSync(u, text + "\n");
  assert.notEqual(a.manifest.key, pack(base, [g, u]).manifest.key);
  assert.equal(readFileSync(join(base, a.objects[0].key), "utf8"), text);
  writeFileSync(g, glb("external.bin"));
  assert.throws(() => pack(base, [g]), /embedded/);
  writeFileSync(u, text + "@other.usd@");
  assert.throws(() => pack(base, [u]), /external/);
});
