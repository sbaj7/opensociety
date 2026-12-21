import * as T from "./three.module.min.js";

// One seamless 12 m square shared by every road, including streamed tiles.
export function asphalt(renderer) {
  const canvas = document.createElement("canvas");
  const n = 1024;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d");
  let seed = 343;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const data = ctx.createImageData(n, n);
  const values = new Float32Array(n * n);
  // Low-frequency patches of worn binder, down to individual grains.
  for (const [size, amount] of [
    [8, 30],
    [32, 19],
    [128, 15],
    [512, 30],
    [1024, 55],
  ]) {
    const grid = Float32Array.from(
      { length: size * size },
      () => (rand() - 0.5) * amount,
    );
    const mask = size - 1;
    for (let y = 0; y < n; y++) {
      const v = (y * size) / n,
        j = Math.floor(v),
        f = v - j,
        row = j * size,
        next = ((j + 1) & mask) * size;
      for (let x = 0; x < n; x++) {
        const u = (x * size) / n,
          i = Math.floor(u),
          t = u - i,
          k = (i + 1) & mask;
        values[y * n + x] +=
          (grid[row + i] * (1 - t) + grid[row + k] * t) * (1 - f) +
          (grid[next + i] * (1 - t) + grid[next + k] * t) * f;
      }
    }
  }
  for (let i = 0; i < values.length; i++) {
    const shade = 80 + values[i] + (rand() < 0.035 ? rand() * 78 : 0);
    data.data[i * 4] = shade;
    data.data[i * 4 + 1] = shade;
    data.data[i * 4 + 2] = shade + 3;
    data.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  // Thin branching cracks with a worn edge.
  function crack(x, y, angle, steps, branch) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < steps; i++) {
      angle += (rand() - 0.5) * 0.84;
      x += Math.cos(angle) * 5;
      y += Math.sin(angle) * 5;
      if (x < 6 || x > n - 6 || y < 6 || y > n - 6) break;
      ctx.lineTo(x + rand() * 3, y + rand() * 3);
    }
    ctx.lineWidth = branch ? 2 : 5;
    ctx.strokeStyle = "#17191b42";
    ctx.stroke();
    ctx.lineWidth = branch ? 0.8 : 1.8;
    ctx.strokeStyle = "#161518aa";
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = 100 + rand() * 824,
      y = 100 + rand() * 824,
      a = rand() * 6.28;
    crack(x, y, a, 22 + rand() * 50, false);
    crack(x, y, a + 2, 15, true);
    crack(x, y, a - 2, 10, true);
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const material = new T.MeshLambertMaterial({ map });
  // Anchor the grain in world coordinates to keep intersections continuous.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      "#include <uv_vertex>\n vMapUv = (modelMatrix * vec4(position, 1.0)).xz / 12.0;",
    );
  };
  return material;
}
