import test from "node:test";
import assert from "node:assert/strict";
import {Scene,ShaderLib} from "../public/three.module.min.js";
import {landscape} from "../public/frontier-land.js";

test("the river has upward normals on every rendered triangle and shades by depth",()=>{
  const scene=new Scene();
  landscape(scene,"dawn");
  const water=scene.children.find(m=>m.geometry?.attributes.depth);
  const {index,attributes:{normal,depth}}=water.geometry;
  assert.ok(index.count>0);
  let deep=false,shallow=false;
  for(const i of index.array){
    assert.equal(normal.getY(i),1);
    if(depth.getX(i)>3)deep=true;
    if(depth.getX(i)<.5)shallow=true;
  }
  assert.ok(deep&&shallow);
  const shader={...ShaderLib.phong,uniforms:{}};
  water.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/stream=vec3/);
  assert.match(shader.fragmentShader,/outgoingLight=mix/);
  assert.match(shader.fragmentShader,/smoothstep\(.0,3.4,d\)/);
  water.onBeforeRender();
  assert.ok(Number.isFinite(shader.uniforms.tide.value));
});
