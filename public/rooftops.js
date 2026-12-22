import { measure } from "./street-level.js?v=town1";
import { weathered } from "./weather.js?v=age1";
import * as T from "./three.module.min.js";
// Roofs for every ordinary building: parapets, cornices, setbacks, stair and
// lift bulkheads, water tanks, cooling towers, plant, chimneys, skylights and
// fire escapes. roofs.json (runtime/roofs.mjs) holds what the city records say
// about each lot; everything else follows from the lot id, so all players see
// the same roof. Lots are planned one at a time and drawn per map square.
export const CELL = 128, OVERHANG = 1.05; // cornices and fire escapes, street side only
const SHOP = 4.6, TAU = Math.PI * 2;

const random = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// Polygons ------------------------------------------------------------------
export function inside(ring, x, z) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const p = ring[i], q = ring[j];
    if (p[1] > z !== q[1] > z && x < ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]) + p[0]) odd = !odd;
  }
  return odd;
}
export function clearance(ring, x, z) {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j][0], b = ring[j][1], u = ring[i][0] - a, v = ring[i][1] - b,
      t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
    best = Math.min(best, (a + u * t - x) ** 2 + (b + v * t - z) ** 2);
  }
  return Math.sqrt(best);
}
const area = (p) => {
  let s = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  return s / 2;
};
function middle(p) {
  let x = 0, z = 0;
  const [ox, oz] = p[0], a = area(p) || 1;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const k = (p[j][0] - ox) * (p[i][1] - oz) - (p[i][0] - ox) * (p[j][1] - oz);
    x += (p[j][0] + p[i][0] - 2 * ox) * k;
    z += (p[j][1] + p[i][1] - 2 * oz) * k;
  }
  return [ox + x / 6 / a, oz + z / 6 / a];
}
const bounds = (p) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, z] of p) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); }
  return [a, b, c, d];
};
const shrink = (p, [x, z], s) => (s === 1 ? p : p.map(([a, b]) => [x + (a - x) * s, z + (b - z) * s]));
const corners = (x, z, w, d, angle) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + (i * w * c + j * d * s) / 2, z + (-i * w * s + j * d * c) / 2]);
};
// Whether a turned rectangle stands wholly inside, `clear` metres off the edge.
export function fits(ring, box, clear = 0) {
  const quad = corners(...box);
  for (const [x, z] of quad) if (!inside(ring, x, z)) return false;
  if (clear) for (const [x, z] of quad) if (clearance(ring, x, z) < clear) return false;
  for (const [x, z] of ring) if (inside(quad, x, z)) return false;
  return true;
}

// Masses ----------------------------------------------------------------------
// Tax records give each building's floor area. Where that falls well short of
// footprint times storeys the building steps back, so step it to match.
export function steps(l, fact) {
  const fill = (fact?.[3] || 0) / 100, h = l.h;
  if (l.rev || h <= 45 || fill < 0.2 || fill > 0.88) return null;
  const old = fact[0] >= 1916 && fact[0] < 1962;
  // Zoning set the first setback by the width of the street.
  let full = Math.min(0.85, (old ? 26 + h * 0.2 : 22) / h), left = (fill - full) / (1 - full);
  if (left < 0.3) full = Math.max(12 / h, (fill - 0.3) / 0.7);
  if (left > 0.8) full = (fill - 0.8) / 0.2;
  left = Math.max(0.3, Math.min(0.8, (fill - full) / (1 - full)));
  if (full * h < 12) full = 12 / h;
  const b = bounds(l.p), twice = old && h > 70,
    scales = twice ? [Math.min(0.93, Math.sqrt(left + 0.12)), Math.sqrt(left - 0.12)] : [Math.sqrt(left)];
  for (const at of [middle(l.p), [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]]) {
    const rings = scales.map((s) => shrink(l.p, at, s));
    if (!rings.every((r) => r.every(([x, z], i) => {
      const q = r[(i + 1) % r.length];
      return inside(l.p, x, z) && inside(l.p, (x + q[0]) / 2, (z + q[1]) / 2);
    }))) continue;
    const y = Math.round(full * h * 2) / 2, tops = twice ? [y, Math.round(y + h) / 2, h] : [y, h];
    return [l.p, ...rings].map((ring, i) => ({ ring, from: tops[i - 1] ?? 0, to: tops[i] }));
  }
  return null;
}
// Every flat roof a lot has: its own steps, or the tiers a player gave it.
export function levels(l, fact) {
  if (!l.rev) return (steps(l, fact) ?? [{ ring: l.p, from: 0, to: l.h }]).map((v) => ({ ...v, color: l.base }));
  const b = bounds(l.p), at = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  let y = 0;
  return (l.tiers?.length ? l.tiers : [{ height: l.height, scale: 1, color: l.color }])
    .map((t) => ({ ring: shrink(l.p, at, t.scale), from: y, to: (y += t.height), color: t.color, scale: t.scale }));
}
export function mass(l, fact) {
  const stepped = steps(l, fact), old = l.m?.geometry;
  if (old && !stepped && !l.stepped) return old;
  l.stepped = !!stepped;
  old?.dispose();
  const parts = (stepped ?? [{ ring: l.p, from: 0, to: l.h }]).map(({ ring, from, to }) => {
    const g = new T.ExtrudeGeometry(new T.Shape(ring.map(([x, z]) => new T.Vector2(x, -z))), { depth: to - from, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.translate(0, from, 0);
    return measure(g, l.id, to);
  });
  let g = parts[0];
  if (parts.length > 1) {
    // Roofs first, then walls, so the whole building stays two draws.
    g = new T.BufferGeometry();
    const n = [0, 1].map((k) => parts.reduce((s, p) => s + p.groups[k].count, 0));
    for (const name of ["position", "normal", "uv", "edge"]) {
      const size = parts[0].attributes[name].itemSize, all = new Float32Array((n[0] + n[1]) * size);
      let o = 0;
      for (const k of [0, 1]) for (const p of parts) {
        const { start, count } = p.groups[k];
        all.set(p.attributes[name].array.subarray(start * size, (start + count) * size), o);
        o += count * size;
      }
      g.setAttribute(name, new T.BufferAttribute(all, size));
    }
    g.addGroup(0, n[0], 0);
    g.addGroup(n[0], n[1], 1);
    parts.forEach((p) => p.dispose());
  }
  g.computeBoundingBox();
  return g;
}

// Plans -----------------------------------------------------------------------
export const KINDS = ["box", "tank", "fine", "pipe", "landing", "flight"];
// Cornice sections: metres out from the wall and up from the roof line.
const TIN = [[0, -1], [0.1, -1], [0.1, -0.56], [0.2, -0.5], [0.2, -0.36], [0.56, -0.26], [0.56, -0.06], [0.68, 0.04], [0.68, 0.13], [0, 0.24]],
  STONE = [[0, -1.35], [0.12, -1.3], [0.12, -0.84], [0.28, -0.7], [0.28, -0.48], [0.74, -0.38], [0.74, -0.12], [0.88, 0.02], [0.88, 0.14], [0, 0.28]],
  BAND = [[0, -0.42], [0.14, -0.38], [0.2, -0.1], [0.2, 0.02], [0, 0.08]],
  CAP = [[0, -0.02], [0.05, -0.02], [0.05, 0.1], [0, 0.12]];
const paint = new T.Color(), PAINTS = ["#5f8071", "#4b4a3f", "#3c4a40", "#5b4336", "#8b8270", "#b3a891", "#4a3430"];
const tone = (hex, k = 1) => { paint.set(hex); return [paint.r * k, paint.g * k, paint.b * k]; };
const GALV = [0.42, 0.43, 0.44], DARK = [0.05, 0.052, 0.056], IRON = [0.022, 0.022, 0.025], TIN_WHITE = [0.6, 0.6, 0.58];

export function plan(l, fact = null) {
  const items = Object.fromEntries(KINDS.map((k) => [k, []])), pos = [], normal = [], color = [],
    rand = random(l.id), stack = levels(l, fact), out = { items, pos, normal, color };
  const last = stack.at(-1);
  if (!last || last.to < 2.5) return out;
  const year = fact?.[0] || (l.style === 2 ? 1975 : 1912), old = year < 1942,
    n = l.p.length - (l.p[0][0] === l.p.at(-1)[0] && l.p[0][1] === l.p.at(-1)[1] ? 1 : 0),
    turn = Math.sign(area(l.p)) || 1, front = new Array(n).fill(false);
  for (const i of fact?.slice(4) ?? []) if (i < n) front[i] = true;
  const add = (kind, x, y, z, w, h, d, angle, [r, g, b]) => items[kind].push(x, y, z, w, h, d, angle, r, g, b);
  const quad = (a, b, c, d, shade) => {
    // Corners run anticlockwise seen from the lit side.
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const k = Math.hypot(x, y, z);
    if (k < 1e-6) return;
    x /= k; y /= k; z /= k;
    for (const p of [a, b, c, a, c, d]) {
      pos.push(p[0], p[1], p[2]);
      normal.push(x, y, z);
      color.push(shade[0], shade[1], shade[2]);
    }
  };
  const edgesOf = (ring) => Array.from({ length: n }, (_, i) => {
    const a = ring[i], b = ring[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    return { a, b, len, nx: ((b[1] - a[1]) / len) * turn, nz: (-(b[0] - a[0]) / len) * turn };
  });
  const lotEdges = edgesOf(l.p);
  // Slivers between two street walls belong to the street wall.
  lotEdges.forEach((e, i) => { if (e.len < 1.2 && front[(i + n - 1) % n] && front[(i + 1) % n]) front[i] = true; });
  // Direction in which a point at this corner moves out by one metre.
  const mitre = (p, q) => {
    const k = 1 + p.nx * q.nx + p.nz * q.nz;
    return k < 0.45 ? null : [(p.nx + q.nx) / k, (p.nz + q.nz) / k];
  };

  stack.forEach((v, s) => {
    const next = stack[s + 1], top = !next, wall = tone(v.color ?? "#aaa49a", 0.64);
    // Nothing stands on a roof the next tier covers.
    if (next && (next.scale ?? 0) >= (v.scale ?? 1) - 0.01) return;
    const edges = edgesOf(v.ring), y = v.to, high = (top ? 0.75 + rand() * 0.45 : 0.9) * (l.style === 2 ? 0.7 : 1),
      thick = 0.3, cap = l.style === 2 ? [0.3, 0.31, 0.33] : wall.map((c) => Math.min(0.75, c * 1.25 + 0.06));
    // Parapet: flush outside, a coping on top, the inner face seen from above.
    edges.forEach((e, i) => {
      if (e.len < 0.02) return;
      const p = edges[(i + n - 1) % n], q = edges[(i + 1) % n], reach = Math.min(thick, e.len / 2),
        inner = ([x, z], other) => {
          const m = mitre(e, other) ?? [e.nx, e.nz], at = [x - m[0] * reach, z - m[1] * reach];
          return inside(v.ring, ...at) ? at : [x, z];
        },
        a = inner(e.a, p), b = inner(e.b, q), up = y + high,
        A = [e.a[0], y, e.a[1]], B = [e.b[0], y, e.b[1]], C = [e.b[0], up, e.b[1]], D = [e.a[0], up, e.a[1]],
        c = [b[0], up, b[1]], d = [a[0], up, a[1]], g = [b[0], y, b[1]], f = [a[0], y, a[1]];
      if (turn > 0) { quad(B, A, D, C, wall); quad(C, D, d, c, cap); quad(f, g, c, d, wall); }
      else { quad(A, B, C, D, wall); quad(D, C, c, d, cap); quad(g, f, d, c, wall); }
    });
    // Cornice along the street walls.
    const kept = rand(), tall = Math.min(1.25, 0.72 + y / 90),
      section = l.style === 2 || !old ? CAP : !top ? BAND : kept < 0.16 ? BAND : l.style === 1 || l.style === 3 ? STONE : l.style === 4 && kept < 0.5 ? BAND : TIN,
      metal = section === TIN, big = metal || section === STONE, size = big ? Math.min(1.12, tall) : 1,
      lift = section === CAP ? high : big ? 0.16 : 0,
      shade = metal ? tone(PAINTS[Math.floor(rand() * PAINTS.length)]) : section === CAP ? cap : wall.map((c) => Math.min(0.8, c * 1.32 + 0.02));
    if (y > 6) edges.forEach((e, i) => {
      if (!front[i] || e.len < 0.05) return;
      const p = (i + n - 1) % n, q = (i + 1) % n, plain = [e.nx, e.nz],
        ma = front[p] && mitre(e, edges[p]), mb = front[q] && mitre(e, edges[q]),
        at = ([x, z], m, [o, u]) => [x + (m || plain)[0] * o * size, y + lift + u * size, z + (m || plain)[1] * o * size];
      for (let k = 0; k + 1 < section.length; k++) {
        const a = at(e.a, ma, section[k]), b = at(e.b, mb, section[k]), c = at(e.b, mb, section[k + 1]), d = at(e.a, ma, section[k + 1]);
        turn > 0 ? quad(b, a, d, c, shade) : quad(a, b, c, d, shade);
      }
      for (const [corner, m, flip] of [[e.a, ma, turn < 0], [e.b, mb, turn > 0]]) {
        if (m) continue;
        const o = at(corner, null, section[0]);
        for (let k = 1; k + 1 < section.length; k++) {
          const a = at(corner, null, section[k]), b = at(corner, null, section[k + 1]);
          flip ? quad(o, a, b, b, shade) : quad(o, b, a, a, shade);
        }
      }
      // Brackets under a tin cornice, closer blocks under a stone one.
      if (big && e.len > 1.5) {
        const gap = metal ? 1.05 : 0.62, count = Math.min(90, Math.floor((e.len - 0.5) / gap)), angle = Math.atan2(e.nx, e.nz),
          [w, h, d, low] = metal ? [0.17, 0.62, 0.4, -0.88] : [0.24, 0.2, 0.36, -0.58];
        for (let k = 0; k <= count; k++) {
          const t = count ? 0.25 + ((e.len - 0.5) * k) / count : e.len / 2, o = (0.1 + d / 2) * size;
          add("fine", e.a[0] + ((e.b[0] - e.a[0]) * t) / e.len + e.nx * o, y + lift + low * size, e.a[1] + ((e.b[1] - e.a[1]) * t) / e.len + e.nz * o,
            w * size, h * size, d * size, angle, shade);
        }
      }
    });
    if (top) equip(v, edges, wall);
  });

  function equip({ ring, to: y }, edges, wall) {
    const room = Math.abs(area(ring)), b = bounds(ring), taken = [],
      long = edges.reduce((m, e) => (e.len > m.len ? e : m)), angle = Math.atan2(long.nx, long.nz),
      deck = { y, clear: 0.55 };
    // Try spots; keep the first that fits, or the one deepest in the roof.
    function spot(w, d, { deep = false, tries = 14, clear = deck.clear, gap = 0.5 } = {}) {
      let best = null, most = -1;
      for (let i = 0; i < tries; i++) {
        const x = b[0] + rand() * (b[2] - b[0]), z = b[1] + rand() * (b[3] - b[1]), box = [x, z, w, d, angle];
        if (!inside(ring, x, z)) continue;
        const r = Math.hypot(w, d) / 2;
        if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < r + t[2] + gap)) continue;
        if (!fits(ring, box, clear) || (ring !== l.p && !fits(l.p, box))) continue;
        if (!deep) { best = [x, z]; break; }
        const c = clearance(ring, x, z);
        if (c > most) [best, most] = [[x, z], c];
      }
      if (best) taken.push([...best, Math.hypot(w, d) / 2]);
      return best;
    }
    const side = (x, z, u, v) => [x + u * Math.cos(angle) + v * Math.sin(angle), z - u * Math.sin(angle) + v * Math.cos(angle)];
    const pale = 0.75 + rand() * 0.3, skin = old ? wall.map((c) => c * pale) : rand() < 0.5 ? GALV.map((c) => c * 0.8) : wall;
    // A small building on its roof: walls, an overhanging lid and a door.
    function hut(w, d, h, louvre) {
      const at = spot(w, d, { deep: true, tries: 22 });
      if (!at) return null;
      add("box", at[0], y, at[1], w, h, d, angle, skin);
      add("box", at[0], y + h, at[1], w + 0.2, 0.16, d + 0.2, angle, skin.map((c) => Math.min(0.7, c * 1.2 + 0.05)));
      const door = side(...at, (rand() - 0.5) * (w - 1.4), d / 2 + 0.02);
      add("fine", door[0], y + 0.12, door[1], 0.95, 2.05, 0.08, angle, rand() < 0.5 ? [0.09, 0.1, 0.1] : [0.16, 0.05, 0.035]);
      if (louvre) for (const s of [-1, 1]) {
        const v = side(...at, s * (w / 2 + 0.02), 0);
        add("fine", v[0], y + h * 0.4, v[1], 0.08, h * 0.4, d * 0.6, angle, [0.1, 0.105, 0.11]);
      }
      return { at, w, d, top: y + h + 0.16 };
    }
    const huts = [];
    if (room > 45) {
      if (y > 55 || room > 1100) {
        const k = Math.sqrt(room), h = 4 + rand() * 2.5;
        for (const s of [0.42, 0.3, 0.2]) {
          const made = hut(Math.min(24, k * s * (1 + rand() * 0.3)), Math.min(16, k * s * 0.8), h, true);
          if (made) { huts.push(made); break; }
        }
      }
      if (y > 20) { const made = hut(4 + rand() * 1.6, 4.4 + rand() * 1.6, 3.8 + rand() * 1.5, true); if (made) huts.push(made); }
      if (y > 10) hut(2.3 + rand() * 0.5, 3.6 + rand() * 1.4, 2.5 + rand() * 0.4);
    }
    // Tanks stand where the health department has inspected them.
    const floors = y / 3.6, guess = old && floors >= 6 && floors <= 20 && rand() < 0.4 ? 1 : 0;
    let tanks = Math.min(3, fact ? fact[1] : guess);
    // Newer buildings mostly hide theirs in the plant room.
    if (year > 1965 && rand() < 0.65) tanks = 0;
    for (let i = 0; i < tanks; i++) {
      const k = 0.82 + Math.min(0.3, y / 260) + rand() * 0.1, wide = 3.8 * k, shade = 0.75 + rand() * 0.5, tint = [shade, shade * (0.94 + rand() * 0.08), shade * (0.88 + rand() * 0.12)],
        host = huts.find((h) => !h.used && Math.min(h.w, h.d) > wide);
      const at = host ? host.at : spot(wide, wide, { deep: true, tries: 26, clear: 0.35 });
      if (!at) continue;
      if (host) host.used = true;
      const base = host ? host.top : y;
      add("tank", at[0], base, at[1], k, k, k, angle, tint);
      add("pipe", at[0], y, at[1], 0.16, base - y + 3.9 * k, 0.16, 0, DARK);
    }
    const cool = Math.min(4, fact ? fact[2] : 0);
    for (let i = 0; i < cool; i++) {
      const w = 2.6 + rand() * 1.2, h = 2.8 + rand(), at = spot(w, w, { tries: 20 });
      if (!at) continue;
      add("box", at[0], y + 0.5, at[1], w, h, w, angle, GALV);
      add("box", at[0], y, at[1], w * 0.8, 0.5, w * 0.8, angle, DARK);
      add("pipe", at[0], y + h + 0.5, at[1], w * 0.78, 0.55, w * 0.78, 0, GALV);
      add("pipe", at[0], y + h + 1.052, at[1], w * 0.68, 0.01, w * 0.68, 0, DARK);
      for (const s of [-1, 1]) {
        const v = side(...at, 0, s * (w / 2 + 0.01));
        add("fine", v[0], y + 0.8, v[1], w * 0.86, h * 0.45, 0.06, angle, DARK);
      }
    }
    const low = old && y < 30;
    if (low) {
      // Chimneys climb the party walls.
      const party = edges.filter((e, i) => !front[i] && e.len > 5);
      for (let i = 0; i < Math.min(2, party.length); i++) {
        const e = party[Math.floor(rand() * party.length)], t = 0.2 + rand() * 0.6, h = 1.7 + rand() * 1.3, turnTo = Math.atan2(e.nx, e.nz),
          x = e.a[0] + (e.b[0] - e.a[0]) * t - e.nx * 0.62, z = e.a[1] + (e.b[1] - e.a[1]) * t - e.nz * 0.62;
        if (!fits(ring, [x, z, 1.3, 0.6, turnTo], 0.05) || !fits(l.p, [x, z, 1.3, 0.6, turnTo]) || taken.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + 0.8)) continue;
        taken.push([x, z, 0.75]);
        const brick = tone(["#7d4636", "#6e4a3c", "#8a5a45"][Math.floor(rand() * 3)], 0.8);
        add("box", x, y, z, 1.2, h, 0.58, turnTo, brick);
        add("fine", x, y + h, z, 1.3, 0.12, 0.6, turnTo, [0.4, 0.37, 0.33]);
        for (const s of [-0.3, 0.3])
          add("pipe", x + s * Math.cos(turnTo), y + h + 0.1, z - s * Math.sin(turnTo), 0.24, 0.42, 0.24, 0, [0.33, 0.13, 0.07]);
      }
    }
    if (low || (old && rand() < 0.4)) for (let i = 0; i < Math.min(4, 1 + room / 160); i++) {
      const w = 1.1 + rand() * 0.8, d = 1.6 + rand() * 1.6, at = spot(w, d);
      if (!at) continue;
      add("box", at[0], y, at[1], w, 0.42, d, angle, GALV.map((c) => c * 0.6));
      add("box", at[0], y + 0.42, at[1], w * 0.88, 0.16, d * 0.92, angle, [0.35, 0.43, 0.48]);
      add("fine", at[0], y + 0.44, at[1], 0.06, 0.18, d * 0.94, angle, DARK);
    }
    const units = Math.min(12, Math.floor(room / (low ? 190 : 85) + rand() * 1.6));
    for (let i = 0; i < units; i++) {
      const w = 1 + rand() * 1.7, d = 0.9 + rand() * 1, h = 0.8 + rand() * 0.8, at = spot(w, d, { gap: 0.3 });
      if (!at) continue;
      const worn = 0.6 + rand() * 0.35, shell = rand() < 0.6 ? TIN_WHITE.map((c) => c * worn) : GALV.map((c) => c * 0.8);
      add("box", at[0], y + 0.25, at[1], w, h, d, angle, shell);
      add("fine", at[0], y, at[1], w * 0.9, 0.25, d * 0.8, angle, DARK);
      add("pipe", at[0], y + h + 0.24, at[1], Math.min(w, d) * 0.78, 0.06, Math.min(w, d) * 0.78, 0, DARK);
      const v = side(...at, 0, d / 2 + 0.005);
      add("fine", v[0], y + 0.35, v[1], w * 0.8, h * 0.72, 0.03, angle, [0.13, 0.135, 0.14]);
    }
    if (room > 260 && !low) for (let i = 0; i < Math.min(4, room / 350); i++) {
      const along = rand() < 0.5, far = 4 + rand() * 6, w = along ? far : 0.7, d = along ? 0.7 : far, at = spot(w, d, { gap: -d / 3 });
      if (at) add("box", at[0], y + 0.35, at[1], w, 0.6, d, angle, GALV);
    }
    for (let i = 0; i < Math.min(12, 2 + room / 70); i++) {
      const wide = 0.12 + rand() ** 3 * 0.5, h = 0.5 + rand() * 0.8, at = spot(0.5, 0.5, { gap: 0.1, tries: 6 });
      if (!at) continue;
      add("pipe", at[0], y, at[1], wide, h, wide, 0, rand() < 0.5 ? GALV : IRON);
      if (wide > 0.2) add("pipe", at[0], y + h + 0.06, at[1], wide * 1.7, 0.09, wide * 1.7, 0, GALV);
    }
  }

  // Fire escapes: old walk-ups of four to seven storeys. They hang on the same
  // window bays and storeys the wall shader draws.
  const h = stack[0].to;
  if (stack.length === 1 && l.style === 0 && old && h >= 11 && h < 27) {
    const from = SHOP, crown = Math.min(1.1, (h - from) * 0.3), span = h - from - crown,
      rows = Math.max(1, Math.floor(span / 3.5 + 0.5)), storey = span / rows, shift = ((l.id % 997) + 1) % 4;
    let left = 3;
    for (const [i, e] of [...lotEdges.entries()].filter(([i, e]) => front[i] && e.len > 5.4).sort((a, b) => b[1].len - a[1].len)) {
      const bays = Math.max(1, Math.floor(e.len / 3 + 0.5)), bay = e.len / bays, spots = [];
      for (let k = 0; k + 2 <= bays; k++) if ((k + shift) % 4 === 1) spots.push(k);
      if (!spots.length && bays > 1) spots.push(Math.floor((bays - 2) / 2));
      // The shader measures a wall along (nz, -nx).
      const ax = e.nz, az = -e.nx, start = e.a[0] * ax + e.a[1] * az < e.b[0] * ax + e.b[1] * az ? e.a : e.b, angle = Math.atan2(e.nx, e.nz);
      for (const k of spots) {
        if (!left--) return out;
        const u = (k + 1) * bay, x = start[0] + ax * u, z = start[1] + az * u, w = bay * 1.62;
        for (let r = 0; r < rows; r++) {
          const y = from + (r + 0.17) * storey;
          add("landing", x, y, z, w, 1, 1, angle, [1, 1, 1]);
          if (r + 1 < rows) add("flight", x, y, z, w * (r % 2 ? -1 : 1), storey, 1, angle, [1, 1, 1]);
        }
        // Drop ladder, hung clear of the pavement, and a ladder to the roof.
        const rail = (along, off, y0, y1) => {
          for (const s of [-0.21, 0.21]) add("fine", x + ax * (along + s) + e.nx * off, y0, z + az * (along + s) + e.nz * off, 0.045, y1 - y0, 0.045, angle, IRON);
          for (let y = y0 + 0.2; y < y1; y += 0.34) add("fine", x + ax * along + e.nx * off, y, z + az * along + e.nz * off, 0.42, 0.03, 0.03, angle, IRON);
        };
        rail(-w * 0.32, 0.9, 2.9, from + 0.17 * storey + 0.9);
        rail(w * 0.4, 0.94, from + (rows - 0.83) * storey, h + 1.2);
      }
    }
  }
  return out;
}

// Shapes ----------------------------------------------------------------------
function shape(make) {
  const pos = [], normal = [], color = [], index = [];
  const face = (points, n, c) => {
    const k = pos.length / 3;
    points.forEach((p, i) => { pos.push(...p); normal.push(...(n[i] ?? n[0])); color.push(...c); });
    for (let i = 2; i < points.length; i++) index.push(k, k + i - 1, k + i);
  };
  const flat = (a, b, c, d, shade) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
      m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = Math.hypot(...m) || 1;
    face([a, b, c, d], [m.map((q) => q / k)], shade);
  };
  // A bar between two points; its ends are left open unless asked for.
  const bar = (a, b, w, h, shade, ends = false) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
      s = new T.Vector3(0, 1, 0).cross(d); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize();
    const u = new T.Vector3().crossVectors(d, s), at = (p, i, j) => [0, 1, 2].map((q) => p[q] + s.getComponent(q) * w * 0.5 * i + u.getComponent(q) * h * 0.5 * j),
      round = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    round.forEach(([i, j], k) => { const [m, n] = round[(k + 1) % 4]; flat(at(a, i, j), at(a, m, n), at(b, m, n), at(b, i, j), shade); });
    if (ends) { flat(...round.map(([i, j]) => at(b, i, j)), shade); flat(...round.map(([i, j]) => at(a, -i, j)), shade); }
  };
  const drum = (r0, y0, r1, y1, sides, shade) => {
    const slope = (r0 - r1) / (y1 - y0 || 1), k = Math.hypot(1, slope);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU, b = ((i + 1) / sides) * TAU, p = (t, r, y) => [Math.sin(t) * r, y, Math.cos(t) * r],
        m = (t) => [Math.sin(t) / k, slope / k, Math.cos(t) / k];
      face([p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1)], [m(a), m(b), m(b), m(a)], typeof shade === "function" ? shade(i) : shade);
    }
  };
  const disc = (r, y, sides, shade, up = 1) =>
    face(Array.from({ length: sides }, (_, i) => { const a = (i / sides) * TAU * up; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), [[0, up, 0]], shade);
  make({ bar, drum, disc, flat });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  return g;
}
const WHITE = [1, 1, 1];
export const shapes = () => ({
  box: shape(({ bar, flat }) => {
    bar([0, 0, 0], [0, 1, 0], 1, 1, WHITE);
    flat([-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5], WHITE);
  }),
  // A cedar tank of about 10,000 US gallons, twelve feet across, in metres.
  tank: shape(({ bar, drum, disc }) => {
    const steel = [0.07, 0.066, 0.064], rand = random(9), staves = Array.from({ length: 20 }, () => 0.8 + rand() * 0.45),
      wood = (i) => [0.128 * staves[i], 0.1 * staves[i], 0.078 * staves[i]], f = 1.22;
    const foot = [[-f, -f], [f, -f], [f, f], [-f, f]];
    foot.forEach(([x, z], i) => {
      const [u, v] = foot[(i + 1) % 4];
      bar([x, 0, z], [x, 3.4, z], 0.17, 0.17, steel);
      bar([x, 3.36, z], [u, 3.36, v], 0.13, 0.24, steel);
      bar([x, 1.65, z], [u, 1.65, v], 0.09, 0.09, steel);
      bar([x, 0.1, z], [u, 1.65, v], 0.045, 0.045, steel);
      bar([u, 0.1, v], [x, 1.65, z], 0.045, 0.045, steel);
      bar([x, 1.65, z], [u, 3.3, v], 0.045, 0.045, steel);
      bar([u, 1.65, v], [x, 3.3, z], 0.045, 0.045, steel);
    });
    for (let i = -3; i <= 3; i++) bar([i * 0.46, 3.56, -Math.sqrt(3.4 - (i * 0.46) ** 2)], [i * 0.46, 3.56, Math.sqrt(3.4 - (i * 0.46) ** 2)], 0.12, 0.18, [0.1, 0.075, 0.055], true);
    disc(1.78, 3.66, 20, [0.06, 0.045, 0.035], -1);
    drum(1.78, 3.66, 1.72, 7.2, 20, wood);
    // Hoops crowd together toward the foot, where the water pushes hardest.
    for (const y of [3.84, 4.06, 4.32, 4.62, 4.98, 5.42, 5.96, 6.6]) drum(1.805, y, 1.803, y + 0.045, 20, [0.045, 0.04, 0.038]);
    disc(1.9, 7.18, 20, [0.05, 0.04, 0.035], -1);
    drum(1.9, 7.18, 1.9, 7.27, 20, [0.13, 0.11, 0.095]);
    drum(1.9, 7.27, 0.16, 8.3, 20, (i) => [0.15 + (i % 3) * 0.012, 0.13 + (i % 3) * 0.01, 0.115 + (i % 3) * 0.01]);
    drum(0.16, 8.3, 0.02, 8.46, 6, steel);
    for (const x of [-0.2, 0.2]) bar([x, 0, 1.93], [x, 7.3, 1.93], 0.04, 0.04, steel);
    for (let y = 0.3; y < 7.2; y += 0.6) bar([-0.2, y, 1.93], [0.2, y, 1.93], 0.03, 0.03, steel);
  }),
  pipe: shape(({ drum, disc }) => { drum(0.5, 0, 0.5, 1, 10, WHITE); disc(0.5, 1, 10, WHITE); }),
  // One balcony: slatted floor, brackets and rail, a metre deep, unit width.
  landing: shape(({ bar }) => {
    for (const z of [0.06, 0.98]) bar([-0.5, 0, z], [0.5, 0, z], 0.05, 0.09, IRON, true);
    for (let z = 0.16; z < 0.95; z += 0.115) bar([-0.5, 0.02, z], [0.5, 0.02, z], 0.045, 0.02, IRON);
    for (const y of [0.45, 0.88]) {
      bar([-0.5, y, 0.98], [0.5, y, 0.98], 0.035, 0.035, IRON);
      for (const x of [-0.5, 0.5]) bar([x, y, 0], [x, y, 0.98], 0.007, 0.035, IRON);
    }
    for (let i = 0; i <= 14; i++) bar([-0.5 + i / 14, 0, 0.98], [-0.5 + i / 14, 0.88, 0.98], i % 7 ? 0.0035 : 0.008, i % 7 ? 0.016 : 0.035, IRON);
    for (const x of [-0.5, 0.5]) {
      bar([x, 0, 0], [x, 0, 0.98], 0.01, 0.09, IRON);
      for (const z of [0.25, 0.5, 0.75]) bar([x, 0, z], [x, 0.88, z], 0.0035, 0.016, IRON);
      bar([x * 0.92, -0.55, 0.02], [x * 0.92, -0.02, 0.9], 0.008, 0.04, IRON);
    }
  }),
  // The steep stair to the balcony above; a storey high, unit width.
  flight: shape(({ bar }) => {
    for (const z of [0.42, 0.86]) {
      bar([-0.3, 0, z], [0.22, 1, z], 0.03, 0.04, IRON);
      bar([-0.3, 0.24, z], [0.16, 1.12, z], 0.022, 0.01, IRON);
    }
    for (let i = 1; i < 12; i++) bar([-0.3 + (0.52 * i) / 12, i / 12, 0.42], [-0.3 + (0.52 * i) / 12, i / 12, 0.86], 0.035, 0.006, IRON);
  }),
});

// Drawing -----------------------------------------------------------------------
// How far each kind is worth drawing, and which of them throw shadows.
const RANGE = { trim: 1100, box: 1100, tank: 900, fine: 190, pipe: 220, landing: 200, flight: 200 },
  SHADOW = new Set(["trim", "box", "tank", "landing", "flight"]);

// Lightly weathered, with brick courses on whatever is painted brick red.
function masonry(material) {
  weathered(material, 0.45);
  const age = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    age(shader);
    shader.fragmentShader = shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      if(vColor.r>vColor.b*2.4&&vColor.r>.12){
        vec3 up=normalize(cross(dFdx(vAge),dFdy(vAge)));
        float row=vAge.y/.076,along=dot(vAge.xz,normalize(vec2(-up.z,up.x)+1e-4))/.21+.5*mod(floor(row),2.);
        float seen=(1.-smoothstep(.15,.6,fwidth(row)))*(1.-smoothstep(.4,.7,abs(up.y)));
        float joint=max(step(.86,fract(row)),step(.95,fract(along)));
        diffuseColor.rgb*=1.+seen*(mix(.3*ageHash(vec2(floor(row),floor(along)))-.15,.35,joint));
      }`);
  };
  material.customProgramCacheKey = () => "rooftops";
  return material;
}

export function rooftops(scene, facts = {}) {
  const root = new T.Group(), cells = new Map(), home = new Map(), plans = new Map(), geometry = shapes(),
    material = masonry(new T.MeshLambertMaterial({ vertexColors: true })), iron = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    o = new T.Object3D(), tint = new T.Color();
  geometry.fine = geometry.box;
  scene.add(root);
  const wash = (cell, wait) => { cell.dirty = true; cell.after = Math.max(cell.after, performance.now() + wait); };

  function clear(cell) {
    for (const m of cell.meshes) {
      root.remove(m);
      m.isInstancedMesh ? m.dispose() : m.geometry.dispose();
    }
    cell.meshes = [];
  }
  function fill(cell) {
    clear(cell);
    const mine = [...cell.lots.keys()].map((id) => plans.get(id)).filter(Boolean), show = (m, kind) => {
      m.userData.range = RANGE[kind];
      m.castShadow = SHADOW.has(kind);
      m.receiveShadow = kind !== "fine";
      m.matrixAutoUpdate = false;
      root.add(m);
      cell.meshes.push(m);
    };
    const count = mine.reduce((s, p) => s + p.pos.length / 3, 0);
    if (count) {
      const g = new T.BufferGeometry(), at = new Float32Array(count * 3), out = new Int8Array(count * 4), paint = new Uint8Array(count * 4);
      let k = 0;
      for (const p of mine) { at.set(p.pos, k * 3); out.set(p.normal, k * 4); paint.set(p.color, k * 4); k += p.pos.length / 3; }
      g.setAttribute("position", new T.BufferAttribute(at, 3));
      g.setAttribute("normal", new T.BufferAttribute(out, 4, true));
      g.setAttribute("color", new T.BufferAttribute(paint, 4, true));
      g.computeBoundingSphere();
      show(new T.Mesh(g, material), "trim");
    }
    for (const kind of KINDS) {
      const total = mine.reduce((s, p) => s + p.items[kind].length / 10, 0);
      if (!total) continue;
      const m = new T.InstancedMesh(geometry[kind], kind === "landing" || kind === "flight" ? iron : material, total);
      let k = 0;
      for (const { items: { [kind]: a } } of mine) for (let i = 0; i < a.length; i += 10) {
        o.position.set(a[i], a[i + 1], a[i + 2]);
        o.scale.set(a[i + 3], a[i + 4], a[i + 5]);
        o.rotation.y = a[i + 6];
        o.updateMatrix();
        m.setMatrixAt(k, o.matrix);
        m.setColorAt(k++, tint.setRGB(a[i + 7], a[i + 8], a[i + 9]));
      }
      m.computeBoundingSphere();
      show(m, kind);
    }
    cell.dirty = false;
  }
  function pack(p) {
    const count = p.pos.length / 3, normal = new Int8Array(count * 4), color = new Uint8Array(count * 4).fill(255);
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) {
      normal[i * 4 + k] = Math.round(p.normal[i * 3 + k] * 127);
      color[i * 4 + k] = Math.round(Math.min(1, p.color[i * 3 + k]) * 255);
    }
    return { pos: new Float32Array(p.pos), normal, color, items: Object.fromEntries(KINDS.map((k) => [k, new Float32Array(p.items[k])])) };
  }
  return {
    root, cells,
    mass: (l) => mass(l, facts[l.id]),
    // Call after anything about a lot changes: it is planned again soon.
    set(l) {
      let cell = home.get(l.id);
      const known = !!cell;
      if (!cell) {
        const b = bounds(l.p), ix = Math.floor((b[0] + b[2]) / 2 / CELL), iz = Math.floor((b[1] + b[3]) / 2 / CELL), key = ix + ":" + iz;
        cell = cells.get(key);
        if (!cell) cells.set(key, (cell = { key, x: (ix + 0.5) * CELL, z: (iz + 0.5) * CELL, lots: new Map(), meshes: [], after: 0 }));
        home.set(l.id, cell);
      }
      cell.lots.set(l.id, l);
      plans.delete(l.id);
      wash(cell, known ? 0 : 250);
    },
    drop(l) {
      const cell = home.get(l.id);
      if (!cell) return;
      home.delete(l.id);
      plans.delete(l.id);
      cell.lots.delete(l.id);
      wash(cell, 0);
    },
    // A few milliseconds of planning a frame, nearest squares first.
    tick(at, budget = 3) {
      const start = performance.now(), waiting = [];
      for (const cell of cells.values()) {
        cell.far = Math.hypot(cell.x - at.x, cell.z - at.z, Math.max(0, at.y - 60));
        for (const m of cell.meshes) m.visible = cell.far - CELL * 0.71 < m.userData.range;
        if (cell.dirty && cell.after <= start) waiting.push(cell);
      }
      waiting.sort((a, b) => a.far - b.far);
      for (const cell of waiting) {
        for (const [id, l] of cell.lots) {
          if (plans.has(id)) continue;
          if (performance.now() - start > budget) return;
          // A landmark has its own roof.
          plans.set(id, l.m?.visible === false ? null : pack(plan(l, facts[id])));
        }
        fill(cell);
        if (!cell.lots.size) cells.delete(cell.key);
      }
    },
  };
}
