import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/three.module.min.js";
import { finishRoad } from "../public/road-surface.js";

for (const streamed of [false, true]) {
  test(`asphalt preserves existing shader and uses ${streamed ? "lane" : "block"} coordinates`, () => {
    const m = new T.MeshStandardMaterial();
    m.onBeforeCompile = shader => { shader.fragmentShader += "// markings"; };
    const shader = { ...T.ShaderLib.standard };
    finishRoad(m, streamed).onBeforeCompile(shader);
    const src = shader.fragmentShader;
    assert.match(src, /\/\/ markings/);
    assert.match(src, /roughnessFactor = mix/);
    assert.match(src, /normal = normalize\(normal - vec3\(osSlope/);
    assert.equal(src.includes("float osWidth"), streamed);
    assert.ok(src.includes(streamed ? "osPoint = vWXZ" : "osPoint = vMapUv"));
    assert.ok(src.indexOf("float osBinder") < src.indexOf("float osDetail"));
  });
}
