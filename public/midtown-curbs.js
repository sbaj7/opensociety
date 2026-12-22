import * as T from "./three.module.min.js";

// Distances are metres. Pole, blade and paint positions are inferred from
// the CSCL centreline and curb-to-curb width, not individual pole surveys.
const key = ([x, z]) => Math.round(x * 100) + "," + Math.round(z * 100);
const cellKey = ([x, z]) => Math.floor(x / 192) + "," + Math.floor(z / 192);
const stripeColor = 0xd9d7c9;
const steel = 0x657074,
  iron = 0x283238,
  enamel = 0xe3a023;
const hand = "✋",
  walk = "🚶";

function signSheet(names) {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = names.length * 64;
  const ctx = canvas.getContext("2d");
  for (let i = 0; i < names.length; i++) {
    ctx.setTransform(1, 0, 0, 1, 0, 64 * i);
    const name = names[i];
    if (name === hand || name === walk) {
      ctx.fillStyle = "#111718";
      ctx.fillRect(0, 0, 320, 64);
      // Draw the lit symbols explicitly so they don't depend on emoji fonts.
      ctx.fillStyle = name === hand ? "#ff5022" : "#faffff";
      if (name === hand) {
        ctx.fillRect(143, 28, 34, 25);
        for (let j = 0; j < 4; j++)
          ctx.fillRect(143 + j * 9, [14, 8, 5, 10][j], 7, 25);
        ctx.beginPath();
        ctx.moveTo(144, 48);
        ctx.lineTo(131, 30);
        ctx.lineTo(135, 26);
        ctx.lineTo(145, 34);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(164, 11, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = ctx.fillStyle;
        for (const p of [
          [163, 19, 158, 35, 145, 55],
          [158, 34, 168, 42, 172, 57],
          [145, 34, 162, 21, 176, 33],
        ]) {
          ctx.beginPath();
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(p[2], p[3]);
          ctx.lineTo(p[4], p[5]);
          ctx.stroke();
        }
      }
    } else {
      ctx.fillStyle = "#006341";
      ctx.fillRect(0, 0, 320, 64);
      ctx.strokeStyle = "#f0f1e9";
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, 312, 56);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 43px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(name, 160, 47, 287);
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map });
}

// Every cell submits at most four draws: paint, boxes, posts and printed faces.
function furnish(edges, box, pole, metal, paint) {
  const stripes = [],
    boxes = [],
    posts = [],
    labels = [];
  for (const edge of edges) {
    const { x, z, a, b, width, len, start, end, name } = edge;
    const yaw = Math.atan2(a, b),
      half = width / 2;
    const at = (s, t) => [x + a * s + b * t, z + b * s - a * t];
    function part(s, t, y, w, h, d, color, turn = 0, tilt = 0, round = false) {
      const [X, Z] = at(s, t);
      (round ? posts : color === stripeColor ? stripes : boxes).push([X, y, Z, w, h, d, yaw + turn, tilt, color]);
    }
    function signalPole(s, t) {
      part(s, t, 2.045, 0.16, 4.09, 0.16, steel, 0, 0, true);
      part(s, t, 0.44, 0.32, 0.88, 0.32, iron, 0, 0, true);
      part(s, t, 0.89, 0.35, 0.09, 0.35, steel, 0, 0, true);
      part(s, t, 4.455, 0.14, 0.05, 0.23, iron, 0, 0, true);
    }
    const lo = start.clear,
      hi = len - end.clear;
    // One outgoing half-edge owns each corner, irrespective of travel direction.
    for (const [junction, dir] of [
      [start, 1],
      [end, -1],
    ]) {
      const cross = junction.cross;
      if (!cross || hi - lo < 11) continue;
      const origin = dir === 1 ? lo : hi;
      const stripeCount = Math.floor((width - 0.45) / 1.2);
      for (let i = 0; i < stripeCount; i++)
        part(
          origin + dir * 1.93,
          (i - (stripeCount - 1) / 2) * 1.2,
          0.034,
          0.58,
          0.012,
          3.25,
          stripeColor,
        );
      const s = origin + dir * 1.65,
        t = dir * (half + 0.72);
      signalPole(s, t);
      const label = (text, S, T_, y, angle, w, h) => {
        const [X, Z] = at(S, T_);
        labels.push({ text, X, Z, y, angle, w, h });
      };
      // Each blade has two independently oriented faces for legibility.
      for (const [text, angle, Y] of [
        [cross, yaw, 4.26],
        [name, yaw + Math.PI / 2, 4.65],
      ]) {
        const w = Math.min(2.6, Math.max(1.5, text.length * 0.19));
        part(s, t, Y, w, 0.34, 0.054, iron, angle - yaw);
        for (const delta of [0, Math.PI])
          label(text, s, t, Y, angle + delta, w, 0.34);
      }
      // Facing the opposite sidewalk. The avenue crossing and cross street
      // display complementary indications; these props don't drive traffic.
      const face = yaw - (dir * Math.PI) / 2;
      part(s, t - dir * 0.31, 2.76, 0.51, 0.56, 0.29, enamel, face - yaw);
      part(s, t - dir * 0.47, 2.76, 0.47, 0.51, 0.06, iron, face - yaw);
      part(s, t - dir * 0.58, 3.03, 0.54, 0.045, 0.29, iron, face - yaw);
      label(
        /AVE|BROADWAY/.test(name) ? hand : walk,
        s,
        t - dir * 0.48,
        2.76,
        face,
        0.42,
        0.44,
      );
    }
  }
  const group = new T.Group(),
    dummy = new T.Object3D(),
    tint = new T.Color();
  for (const [parts, geom] of [
    [stripes, box],
    [boxes, box],
    [posts, pole],
  ]) {
    if (!parts.length) continue;
    const m = new T.InstancedMesh(geom, parts === stripes ? paint : metal, parts.length);
    parts.forEach(([x, y, z, w, h, d, angle, tilt, color], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, angle, tilt, "YXZ");
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, tint.setHex(color));
    });
    m.receiveShadow = true;
    m.castShadow = parts !== stripes;
    group.add(m);
  }
  if (labels.length) {
    const names = [...new Set(labels.map((l) => l.text))].sort();
    const pos = [],
      uv = [],
      idx = [];
    for (const { text, X, Z, y, angle, w, h } of labels) {
      const i = pos.length / 3,
        row = names.indexOf(text),
        c = Math.cos(angle),
        s = Math.sin(angle);
      const span = text === hand || text === walk ? 0.095 : 0.495;
      for (const v of [-1, 1])
        for (const u of [-1, 1]) {
          pos.push(
            X + (c * w * u) / 2 + s * 0.031,
            y + (h * v) / 2,
            Z - (s * w * u) / 2 + c * 0.031,
          );
          uv.push(0.5 + span * u, 1 - (row + 0.5 - 0.48 * v) / names.length);
        }
      idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    group.add(new T.Mesh(g, signSheet(names)));
  }
  return group;
}

export function createCurbs(scene) {
  const box = new T.BoxGeometry(),
    pole = new T.CylinderGeometry(0.5, 0.5, 1, 9);
  const metal = new T.MeshLambertMaterial();
  // The widest asphalt has a -4 slope bias. Match it on the paint
  // so grazing views still see the stripes without lifting the poles.
  const paint = new T.MeshLambertMaterial({
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10,
  });
  const nodes = new Map(),
    cells = new Map(),
    roads = new Map(),
    dirty = new Set();
  function release(group) {
    if (!group) return;
    scene.remove(group);
    for (const m of group.children) {
      if (m.isInstancedMesh) m.dispose();
      else {
        m.geometry.dispose();
        m.material.map.dispose();
        m.material.dispose();
      }
    }
  }
  function flush() {
    for (const id of dirty) {
      const cell = cells.get(id);
      release(cell.group);
      if (!cell.edges.size) {
        cells.delete(id);
        continue;
      }
      cell.group = furnish(cell.edges, box, pole, metal, paint);
      scene.add(cell.group);
    }
    dirty.clear();
  }
  function update(node) {
    if (!dirty.size) queueMicrotask(flush);
    for (const e of node) {
      dirty.add(e.cell);
      const junction = e.start.node === node ? e.start : e.end;
      junction.clear = 0;
      junction.cross = null;
      for (const other of node) {
        const sine = Math.abs(e.a * other.b - e.b * other.a);
        if (sine < 0.55 || other.name === e.name) continue;
        const cosine = Math.abs(e.a * other.a + e.b * other.b);
        const clear = (other.width + cosine * e.width) / (2 * sine) + 0.36;
        if (
          clear > junction.clear ||
          (clear === junction.clear && other.name < junction.cross)
        ) {
          junction.clear = clear;
          junction.cross = other.name;
        }
      }
    }
  }
  function add(road) {
    if (roads.has(road)) return;
    const [name, [p, q], width] = road,
      dx = q[0] - p[0],
      dz = q[1] - p[1],
      len = Math.hypot(dx, dz);
    if (!(len > 2)) return;
    const cell = cellKey([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    if (!cells.has(cell)) cells.set(cell, { edges: new Set() });
    function endpoint(point) {
      const id = key(point);
      if (!nodes.has(id)) nodes.set(id, new Set());
      return { id, node: nodes.get(id) };
    }
    const edge = {
      name,
      x: p[0],
      z: p[1],
      a: dx / len,
      b: dz / len,
      len,
      cell,
      width: width || (/AVE|BROADWAY|23 ST/.test(name) ? 17 : 9.1),
      start: endpoint(p),
      end: endpoint(q),
    };
    roads.set(road, edge);
    cells.get(cell).edges.add(edge);
    for (const { node } of [edge.start, edge.end]) {
      node.add(edge);
      update(node);
    }
  }
  function remove(road) {
    const edge = roads.get(road);
    if (!edge) return;
    roads.delete(road);
    cells.get(edge.cell).edges.delete(edge);
    for (const { id, node } of [edge.start, edge.end]) {
      if (!dirty.size) queueMicrotask(flush);
      dirty.add(edge.cell);
      node.delete(edge);
      if (!node.size) nodes.delete(id);
      else update(node);
    }
  }
  function dispose() {
    dirty.clear();
    for (const cell of cells.values()) release(cell.group);
    cells.clear();
    nodes.clear();
    roads.clear();
    box.dispose();
    pole.dispose();
    metal.dispose();
    paint.dispose();
  }
  return { add, remove, dispose };
}
