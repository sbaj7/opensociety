import * as T from "./three.module.min.js";
// Pieces that several street fronts share, built with a masonry kit.
const UNIT = [[0, 0], [0, 1], [1, 1], [1, 0]];
// A thin panel visible from either side.
export const panel = ({ put }, mat, a, b, c, d) => {
  put(mat, [a, b, c, d], UNIT);
  put(mat, [d, c, b, a], UNIT);
};
// Balconies at `decks` joined by steep stairs that alternate direction.
export function fireEscape(kit, f, { from, to, out = 1.05, decks, mat = "metal" }) {
  const { P, stamp } = kit,
    mid = (from + to) / 2;
  decks.forEach((y, i) => {
    stamp("block", f, mid, out / 2, y, to - from, 0.05, out, mat);
    for (const h of [0.5, 0.98]) {
      stamp("block", f, mid, out, y + h, to - from, 0.04, 0.04, mat);
      for (const u of [from, to]) stamp("block", f, u, out / 2, y + h, 0.04, 0.04, out, mat);
    }
    for (let k = 0; k <= 14; k++)
      stamp("block", f, from + ((to - from) * k) / 14, out, y + 0.5, 0.025, 1, 0.025, mat);
    if (i === decks.length - 1) return;
    const up = decks[i + 1],
      // Stairs stay steep however long the balcony is.
      run = Math.min(to - from - 1.2, (up - y) * 0.85) * (i % 2 ? -1 : 1),
      a = mid - run / 2,
      b = mid + run / 2;
    for (const o of [0.45, 0.92]) {
      panel(kit, mat, P(f, a, o, y), P(f, a, o, y + 0.2), P(f, b, o, up + 0.1), P(f, b, o, up - 0.1));
      panel(kit, mat, P(f, a, o, y + 0.86), P(f, a, o, y + 0.9), P(f, b, o, up + 0.8), P(f, b, o, up + 0.76));
    }
    const steps = Math.round((up - y) / 0.24);
    for (let k = 1; k < steps; k++)
      stamp("block", f, a + ((b - a) * k) / steps, 0.685, y + ((up - y) * k) / steps, 0.2, 0.025, 0.47, mat);
  });
}
// A sloping canvas awning with closed sides and a valance.
export function awning(kit, f, u0, u1, y, { out = 1.2, drop = 0.85, mat = "granite" } = {}) {
  const { P } = kit, low = y - drop;
  panel(kit, mat, P(f, u0, 0.05, y), P(f, u1, 0.05, y), P(f, u1, out, low), P(f, u0, out, low));
  panel(kit, mat, P(f, u0, out, low - 0.24), P(f, u0, out, low), P(f, u1, out, low), P(f, u1, out, low - 0.24));
  for (const u of [u0, u1])
    panel(kit, mat, P(f, u, 0.05, y), P(f, u, 0.05, y), P(f, u, out, low), P(f, u, 0.05, low));
}
// Painted lettering on a fascia.
export function sign({ group, P }, renderer, f, u, off, y, width, height, text, { ground = "#15171a", ink = "#ddd6c6" } = {}) {
  const c = document.createElement("canvas"),
    g = c.getContext("2d");
  c.height = 96;
  c.width = Math.round((96 * width) / height);
  g.fillStyle = ground;
  g.fillRect(0, 0, c.width, 96);
  g.fillStyle = ink;
  g.font = "600 62px Helvetica Neue, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, c.width / 2, 50);
  const map = new T.CanvasTexture(c),
    n = f.normal();
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const m = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshStandardMaterial({ map, roughness: 0.6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.25 }),
  );
  m.position.set(...P(f, u, off, y));
  m.rotation.y = Math.atan2(n[0], n[1]);
  group.add(m);
}
