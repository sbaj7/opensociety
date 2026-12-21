// The seed stays resident. An overlapping tile owns one reference per lot
// or street segment. Only objects created here are eligible for eviction.
export function streamTiles({
  world,
  lots,
  roads,
  byId,
  addLot,
  addRoad,
  removeLot,
  removeRoad,
}) {
  if (!world.tiles || !(world.tileSize > 0)) return () => {};
  const size = world.tileSize;
  const cells = new Map(),
    buildings = new Map(),
    segments = new Map();
  const retired = [];
  const point = (p) => Math.round(p[0] * 100) + "," + Math.round(p[1] * 100);
  function key(a, b) {
    const p = point(a),
      q = point(b);
    return p < q ? p + "/" + q : q + "/" + p;
  }
  const fixedLots = new Set(lots.map((l) => l.id)),
    fixedRoads = new Set();
  for (const [, path] of roads)
    for (let i = 1; i < path.length; i++)
      fixedRoads.add(key(path[i - 1], path[i]));

  let cx,
    cz,
    pending = 0,
    near = [];
  function move(x, z) {
    cx = x;
    cz = z;
    for (const [id, cell] of cells) {
      if (Math.abs(cell.x - x) <= 2 && Math.abs(cell.z - z) <= 2) continue;
      cells.delete(id);
      cell.controller?.abort();
      if (cell.refs.length) retired.push(cell.refs);
    }
    for (let ix = x - 2; ix <= x + 2; ix++)
      for (let iz = z - 2; iz <= z + 2; iz++) {
        if (world.coverage) {
          const [west, north, east, south] = world.coverage;
          if (
            (ix + 1) * size <= west ||
            ix * size > east ||
            (iz + 1) * size <= north ||
            iz * size > south
          )
            continue;
        }
        const id = ix + ":" + iz;
        if (!cells.has(id))
          cells.set(id, { id, x: ix, z: iz, refs: [], retry: 0, failures: 0 });
      }
    const distance = (c) => (c.x - x) ** 2 + (c.z - z) ** 2;
    near = [...cells.values()].sort((a, b) => distance(a) - distance(b));
  }

  async function load(cell) {
    const controller = new AbortController();
    cell.controller = controller;
    pending++;
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const path = world.tiles.replace("{ix}", cell.x).replace("{iz}", cell.z);
      const response = await fetch(path, { signal: controller.signal });
      if (!response.ok) throw Error(String(response.status));
      const data = await response.json();
      if (cells.get(cell.id) !== cell) return;
      if (!Array.isArray(data.roads) || !Array.isArray(data.lots))
        throw Error("tile");
      cell.work = unpack(data);
    } catch {
      cell.retry =
        performance.now() + Math.min(60000, 1000 * 2 ** cell.failures++);
    } finally {
      clearTimeout(timer);
      cell.controller = null;
      pending--;
    }
  }

  function* unpack(data) {
    for (const [name, path, ...dims] of data.roads)
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i],
          id = key(a, b);
        if (fixedRoads.has(id) || point(a) === point(b)) continue;
        yield [segments, id, [name, [a, b], ...dims]];
      }
    for (const lot of data.lots)
      if (!fixedLots.has(lot.id)) yield [buildings, lot.id, lot];
  }

  function acquire(cell) {
    const next = cell.work.next();
    if (next.done) {
      cell.work = null;
      cell.ready = true;
      return;
    }
    const [pool, id, value] = next.value;
    let entry = pool.get(id);
    if (!entry) {
      let handle;
      if (pool === buildings) {
        if (byId.has(id)) return;
        addLot(value);
        handle = value;
      } else handle = addRoad(value);
      entry = { pool, id, handle, count: 0 };
      pool.set(id, entry);
    }
    entry.count++;
    cell.refs.push(entry);
  }

  function release() {
    const refs = retired[0],
      entry = refs.pop();
    if (!refs.length) retired.shift();
    if (--entry.count) return;
    entry.pool.delete(entry.id);
    if (entry.pool === buildings) removeLot(entry.handle);
    else removeRoad(entry.handle);
  }

  return function update(x, z) {
    const ix = Math.floor(x / size),
      iz = Math.floor(z / size);
    if (ix !== cx || iz !== cz) move(ix, iz);
    const start = performance.now();
    for (const cell of near) {
      if (pending >= 3) break;
      if (!cell.ready && !cell.work && !cell.controller && cell.retry <= start)
        load(cell);
    }
    // Do not create thousands of Three.js meshes in a fetch callback.
    for (let n = 0; n < 32 && performance.now() - start < 3; n++) {
      const next = near.find((cell) => cell.work);
      if (retired.length && (!next || n % 2 === 0)) release();
      else if (next) acquire(next);
      else break;
    }
  };
}
