import * as T from "./three.module.min.js";

// Stabilize the directional shadow map as the chase camera moves. Its
// orthographic axes are oblique to the roads, so round in light space.
export function shadowTracker(sun, offset) {
  const { camera, mapSize } = sun.shadow;
  const right = new T.Vector3().crossVectors(camera.up, offset).normalize();
  const up = new T.Vector3().crossVectors(offset, right).normalize();
  const dx = (camera.right - camera.left) / (mapSize.x * camera.zoom);
  const dy = (camera.top - camera.bottom) / (mapSize.y * camera.zoom);
  return (focus) => {
    const x = focus.dot(right),
      y = focus.dot(up);
    // Shift the source and target together, preserving the sun direction.
    const center = sun.target.position.copy(focus);
    center.addScaledVector(right, Math.round(x / dx) * dx - x);
    center.addScaledVector(up, Math.round(y / dy) * dy - y);
    sun.position.addVectors(center, offset);
  };
}
