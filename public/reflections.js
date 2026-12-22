import * as T from "./three.module.min.js";
export function capture(renderer, sky) {
  const reflection = new T.Scene();
  reflection.add(new T.Mesh(sky.geometry, sky.material));
  const generator = new T.PMREMGenerator(renderer);
  try {
    return generator.fromScene(reflection);
  } finally {
    generator.dispose();
  }
}
