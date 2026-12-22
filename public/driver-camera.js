import { instruments } from "./instruments.js";
import * as T from "./three.module.min.js";
// The factory coupe faces -Z. Sit just left of centre and let the near
// plane clear the opaque windshield while retaining the hood and fenders.
export function driverCamera(camera, car, yaw) {
  camera.position
    .set(-0.34, 1.12, 0.09)
    .applyQuaternion(car.quaternion)
    .add(car.position);
  camera.rotation.set(
    -0.055 + car.rotation.x * 0.55,
    yaw,
    car.rotation.z * 0.35,
    "YXZ",
  );
  camera.fov = 69;
  camera.near = 1.25;
  camera.updateProjectionMatrix();
}

// Camera-space trim covers the cut through the cabin. Build it only when
// someone switches views. The wheel rotates independently of the dash.
export function cockpit(camera) {
  const root = new T.Group();
  camera.add(root);
  const leather = new T.MeshStandardMaterial({
    color: 0x181a20,
    roughness: 0.87,
  });
  const seam = new T.MeshStandardMaterial({ color: 0x555861, roughness: 0.51 });
  const dash = new T.Mesh(new T.BoxGeometry(12, 1.55, 0.4), leather);
  dash.position.set(0, -1.18, -1.73);
  root.add(dash);
  const lip = new T.Mesh(
    new T.CylinderGeometry(0.052, 0.052, 12, 12).rotateZ(Math.PI / 2),
    leather,
  );
  lip.position.set(0, -0.455, -1.53);
  root.add(lip);
  const piping = new T.Mesh(new T.BoxGeometry(12, 0.009, 0.012), seam);
  piping.position.set(0, -0.506, -1.49);
  root.add(piping);
  const wheel = new T.Mesh(new T.TorusGeometry(0.48, 0.049, 10, 64), leather);
  wheel.position.set(0, -0.91, -1.37);
  root.add(wheel);
  const stripe = new T.Mesh(
    new T.TorusGeometry(0.48, 0.05, 10, 4, 0.056),
    seam,
  );
  stripe.rotation.z = Math.PI / 2 - 0.028;
  wheel.add(stripe);
  // Render the cabin over the clipped exterior, including front tyres.
  // Keep the car intact for shadows, reflections and the chase camera.
  for (const mat of [leather, seam]) {
    mat.transparent = true;
    mat.depthFunc = T.AlwaysDepth; // covers the car, but still leaves depth
  }
  const panel = instruments();
  root.add(panel.mesh);
  root.renderOrder = 100;
  [dash, lip, piping, panel.mesh, wheel, stripe].forEach((mesh, index) => {
    mesh.renderOrder = 100 + index;
  });
  return { root, wheel, update: panel.update };
}
