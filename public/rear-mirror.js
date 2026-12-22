import * as T from "./three.module.min.js";

function panel(width, height, radius, material) {
  const x = width / 2, y = height / 2, r = radius;
  const outline = new T.Shape();
  outline.moveTo(-x+r,-y);
  outline.lineTo(x-r,-y).quadraticCurveTo(x,-y,x,-y+r);
  outline.lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y);
  outline.lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r);
  outline.lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y);
  const geometry = new T.ShapeGeometry(outline);
  // Looking back reverses the camera's right vector. Flip it back for glass.
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, .5 - position.getX(i)/width, .5 + position.getY(i)/height);
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ ...material, fog: false }));
}

export function rearMirror(root) {
  const target = new T.WebGLRenderTarget(448,112,{ type:T.HalfFloatType });
  const rear = new T.PerspectiveCamera(21,4,.25,155);
  const housing = new T.Group();
  const stem = panel(.068,.36,.02,{color:0x17181a});
  stem.position.set(0,.26,-.02);
  const rim = panel(1.04,.30,.062,{color:0x141518});
  const edge = panel(1.015,.275,.052,{color:0x494a4c});
  edge.position.z = .002;
  const glass = panel(1,.25,.045,{map:target.texture,color:0xe3eff6});
  glass.position.z = .004;
  housing.add(stem,rim,edge,glass);
  root.add(housing);
  let next = 0, lastFrame;
  return function reflect(renderer,scene,car,driver,yaw,now) {
    housing.scale.setScalar(Math.min(1,driver.aspect));
    housing.position.set(Math.min(.9,.51*driver.aspect),.77,-1.55);
    // Leave at least two main frames between passes on slower devices.
    const frameMs = lastFrame == null ? 0 : now - lastFrame;
    lastFrame = now;
    if (now < next) return;
    rear.position.copy(driver.position);
    rear.rotation.set(-.045, yaw + Math.PI, 0, "YXZ");
    const previous = renderer.getRenderTarget();
    const visible = car.visible, cabin = root.visible;
    const shadows = renderer.shadowMap.autoUpdate;
    try {
      root.visible = car.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene,rear);
      next = now + Math.max(80, Math.min(200, 3 * frameMs));
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadows;
      car.visible = visible;
      root.visible = cabin;
    }
  };
}
