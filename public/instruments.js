import * as T from "./three.module.min.js";

const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
export function reading(speed, yaw, braking) {
  const mph = Math.round(Math.abs(speed) * 2.237);
  const bearing = Math.round((-yaw * 4) / Math.PI);
  return {
    mph,
    direction: points[((bearing % 8) + 8) % 8],
    reverse: speed < 0,
    braking: !!braking,
  };
}

// A single backlit panel behind the steering rim. Only upload new pixels
// when the displayed speed, compass sector, or a warning actually changes.
export function instruments() {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(0.91, 0.455),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthFunc: T.AlwaysDepth,
      fog: false,
      toneMapped: false,
      alphaTest: 0.01,
    }),
  );
  mesh.position.set(0, -0.766, -1.47);
  const center = 384,
    base = 258;
  const angle = (v) => Math.PI * (1.02 + (0.96 * v) / 140);
  const arc = (radius, start, end, width, color) => {
    ctx.beginPath();
    ctx.arc(center, base, radius, angle(start), angle(end));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const text = (s, x, y, size, color, weight = 600) => {
    ctx.font = weight + " " + size + "px system-ui, sans-serif";
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(s, x, y);
  };
  let last;
  function update(speed, yaw, braking) {
    const r = reading(speed, yaw, braking);
    if (
      last &&
      r.mph === last.mph &&
      r.direction === last.direction &&
      r.reverse === last.reverse &&
      r.braking === last.braking
    )
      return;
    last = r;
    ctx.clearRect(0, 0, 768, 384);
    const bezel = ctx.createLinearGradient(0, 0, 0, 384);
    bezel.addColorStop(0, "#59606a");
    bezel.addColorStop(0.4, "#262932");
    bezel.addColorStop(1, "#101117");
    ctx.beginPath();
    ctx.roundRect(4, 5, 760, 376, 84);
    ctx.fillStyle = bezel;
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(14, 16, 740, 352, 74);
    ctx.fillStyle = "#070c12";
    ctx.fill();
    const white = "#e7f6ff",
      mint = "#73e7d5",
      muted = "#93aaba";
    arc(215, 0, 140, 8, "#314457");
    arc(215, 0, Math.min(140, r.mph), 8, mint);
    for (let v = 0; v <= 140; v += 5) {
      const a = angle(v),
        c = Math.cos(a),
        s = Math.sin(a),
        major = v % 20 === 0;
      ctx.beginPath();
      ctx.moveTo(center + 205 * c, base + 205 * s);
      const inner = major ? 184 : 196;
      ctx.lineTo(center + inner * c, base + inner * s);
      ctx.strokeStyle = major ? white : muted;
      ctx.lineWidth = major ? 4 : 2;
      ctx.stroke();
      if (major) text(v, center + 157 * c, base + 157 * s, 24, muted);
    }
    const needle = angle(Math.min(140, r.mph));
    ctx.save();
    ctx.translate(center, base);
    ctx.rotate(needle);
    ctx.fillStyle = "#ff7040";
    ctx.fillRect(172, -4, 52, 8);
    ctx.restore();
    text(r.mph, center, 211, 102, white, 500);
    text("MPH", center, 282, 23, muted);
    text(r.direction, center, 332, 31, mint);
    if (r.reverse) text("R", 203, 323, 38, "#ffb44b");
    if (r.braking) text("BRAKE", 553, 323, 24, "#ff633f");
    map.needsUpdate = true;
  }
  return { mesh, update };
}
