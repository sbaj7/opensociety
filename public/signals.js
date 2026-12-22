// Signalled traffic for the spawn block. The queues are solved once, for one
// signal cycle, then replayed against the clock: every client sees the same
// cars stop at the same red light without anything crossing the network.
export const CYCLE = 64;
// Avenue and street phases: [green from, green until], then 3 s of amber.
const PHASE = { avenue: [0, 28], street: [33, 58] };
export function signal(group, t) {
  const now = ((t % CYCLE) + CYCLE) % CYCLE,
    [from, until] = PHASE[group];
  return now >= from && now < until
    ? "green"
    : now >= until && now < until + 3
      ? "amber"
      : "red";
}
// Manhattan one-way system: unit vector of travel, or null when two-way.
const EAST = [0.872, 0.49],
  SOUTH = [-0.49, 0.872],
  flip = ([x, z]) => [-x, -z];
const TWO_WAY = new Set([14, 23, 34, 42, 57, 72, 79, 86, 96]);
export function oneWay(name) {
  const street = /^[EW] (\d+) ST/.exec(name);
  if (street) {
    const n = +street[1];
    return TWO_WAY.has(n) ? null : n % 2 ? flip(EAST) : EAST;
  }
  if (/^(BROADWAY|2 AVE|5 AVE|7 AVE|9 AVE|LEXINGTON)/.test(name)) return SOUTH;
  if (/^(1 AVE|3 AVE|6 AVE|AVE OF THE AM|8 AVE|10 AVE|MADISON)/.test(name))
    return flip(SOUTH);
  return null;
}

const W23 = [[-236.9, -213], [35.7, -61.8], [53.4, -52.2], [73.7, -40.6], [141.8, -2.7]],
  side = (line, d) =>
    line.map((p, i) => {
      const a = line[Math.max(0, i - 1)],
        b = line[Math.min(line.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d];
    });
// Lane centres in metres, in driving order. `stops` are points on stop lines,
// `enter` the seconds of each cycle at which a vehicle joins the lane.
export const LANES = [
  { group: "avenue", // 5 Ave, merging left past the street work north of 24 St
    line: [[149.9, -274.6], [111.8, -203.9], [105.9, -193.3], [99.1, -173.6], [83.9, -146.8], [69.4, -126.9], [43.7, -80.7], [31.3, -48.7], [0.3, 7], [-7.9, 19.1], [-32.8, 62.7], [-43, 80.6]],
    stops: [[119, -217], [77.3, -147.6], [54.7, -106.2], [39.5, -77.4], [-3.5, 1.5]],
    enter: [2, 8, 15, 21, 40, 50] },
  { group: "avenue", // 5 Ave, far lane
    line: [[28.6, -90], [38, -78], [25.9, -51.7], [-5.1, 4], [-13.3, 16.1], [-38.2, 59.7], [-49, 78]],
    skip: true, stops: [], enter: [] },
  { group: "avenue", // Broadway
    line: [[155, -271.5], [117.5, -201], [111, -190.4], [89.5, -150], [85.2, -138], [83, -121], [81.6, -105], [80.3, -96], [78, -86], [76, -76], [72.4, -60], [66, -34], [63, -20.3], [61.2, -10], [57.8, 4], [49.8, 16], [45.6, 31], [43.9, 38], [41.8, 46.5], [39.5, 64], [33.5, 122]],
    stops: [[125, -215], [88.8, -148], [80.1, -93.6], [73, -60.5], [45.9, 30.6]],
    enter: [5, 13, 30, 47] },
  { group: "street", // 24 St, turning down 5 Ave
    line: [[-157.8, -264.7], [52, -147.6], [60, -142], [64, -135.5], [66.7, -128.4], [41, -82.2], [28.6, -50.2], [-2.4, 5.5], [-10.6, 17.6], [-35.5, 61.2], [-46, 79.5]],
    stops: [[47, -150.4]],
    then: [[52, -108], [38, -78.4], [-6, -0.3]],
    enter: [4, 20, 38, 52] },
  { group: "street", line: side(W23, 1.8), // 23 St, eastbound
    stops: [[13, -73], [55.8, -45]], enter: [3, 17, 34, 45] },
  { group: "street", line: side(W23, 5.1), bus: true,
    stops: [[12, -71], [55.2, -42]], enter: [10, 41] },
  { group: "street", line: side([...W23].reverse(), 1.8), // westbound
    stops: [[85, -37], [47, -58.5]], enter: [6, 22, 36, 49] },
  { group: "street", line: side([...W23].reverse(), 5.1), bus: true,
    stops: [[86, -39], [47.5, -61]], enter: [14, 47] },
  { group: "street", // 22 St
    line: [[-278, -138], [-6, 12.4], [51.5, 44.4], [261.6, 160.9]],
    stops: [[-25.5, 1.6], [27.8, 31.2]], enter: [8, 29, 46] },
].filter((l) => !l.skip);

export function route(line) {
  const at = [0];
  for (let i = 1; i < line.length; i++)
    at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const point = (s) => {
    let i = 1;
    while (i < line.length - 1 && at[i] < s) i++;
    const f = (s - at[i - 1]) / (at[i] - at[i - 1]);
    return [0, 1].map((k) => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * f);
  };
  const project = (p) => {
    let best = Infinity,
      s = 0;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]],
        l = at[i] - at[i - 1],
        t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l / l)),
        d = Math.hypot(a[0] + (b[0] - a[0]) * t - p[0], a[1] + (b[1] - a[1]) * t - p[1]);
      if (d < best) [best, s] = [d, at[i - 1] + l * t];
    }
    return s;
  };
  // Ease each corner with a quadratic Bézier tangent to both straights.
  // Keep the original longitudinal coordinate for queues and signal timing.
  const segments = line.slice(1).map(([x, z], i) => {
    const len = at[i + 1] - at[i];
    return [(x - line[i][0]) / len, (z - line[i][1]) / len];
  });
  const spans = at.map((s, i) => {
    if (!i || i === at.length - 1) return 0;
    const [ax, az] = segments[i - 1], [bx, bz] = segments[i];
    // The largest offset at the midpoint is span * |b - a| / 4.
    return Math.min(5, (s - at[i - 1]) / 2, (at[i + 1] - s) / 2,
      2.8 / Math.max(0.01, Math.hypot(bx - ax, bz - az)));
  });
  const driveAt = (s) => {
    let i = 0;
    while (i < segments.length - 1 && at[i + 1] < s) i++;
    const k = s - at[i] < spans[i] ? i : i + 1;
    const span = spans[k], delta = s - at[k];
    if (Math.abs(delta) < span) {
      const t = (delta + span) / (2 * span), u = 1 - t;
      const [ax, az] = segments[k - 1], [bx, bz] = segments[k];
      return [
        line[k][0] + span * (t * t * bx - u * u * ax),
        line[k][1] + span * (t * t * bz - u * u * az),
        Math.atan2(u * ax + t * bx, u * az + t * bz),
      ];
    }
    const [dx, dz] = segments[i], d = s - at[i];
    return [line[i][0] + d * dx, line[i][1] + d * dz, Math.atan2(dx, dz)];
  };
  // Tangent rotation per metre peaks halfway around each quadratic bend.
  // Store its speed cap once, outside the per-vehicle simulation loop.
  const bends = [];
  for (let i = 1; i < line.length - 1; i++) {
    const [ax, az] = segments[i - 1], [bx, bz] = segments[i];
    const rate = Math.abs(ax * bz - az * bx) /
      (spans[i] * Math.max(1e-6, 1 + ax * bx + az * bz));
    if (rate * TOP * TOP > LATERAL) {
      bends.push({ start: at[i] - spans[i], end: at[i] + spans[i], limit2: LATERAL / rate });
    }
  }
  return { length: at.at(-1), point, project, driveAt, bends };
}

const STEP = 0.125,
  EVERY = 2, // keep one sample per quarter second
  TOP = 8.5, // 19 mph
  LATERAL = 2.2, // comfortable lateral acceleration in m/s²
  PULL = 1.7,
  BRAKE = 2.6;
const KINDS = [["taxi", 4.9], ["sedan", 4.7], ["suv", 4.9], ["taxi", 4.9], ["van", 5.9], ["sedan", 4.7]];
export function solve(lane, id) {
  const road = route(lane.line),
    lines = [
      ...lane.stops.map((p) => [road.project(p), lane.group]),
      ...(lane.then ?? []).map((p) => [road.project(p), "avenue"]),
    ].sort((a, b) => a[0] - b[0]),
    warm = 5,
    cars = [],
    done = [];
  let live = [];
  for (let n = 0; n * STEP < CYCLE * 14; n++) {
    const t = n * STEP;
    if (t < CYCLE * (warm + 1))
      for (const [k, at] of lane.enter.entries())
        if (Math.abs((t % CYCLE) - at) < STEP / 2) {
          const [kind, len] = lane.bus ? ["bus", 12.2] : KINDS[(id * 2 + k) % KINDS.length];
          const car = { kind, len, tint: id * 5 + k * 3, s: 0, v: 5, t0: at, path: [], keep: t >= CYCLE * warm };
          cars.push(car);
        }
    // A full lane holds arrivals back until there is room.
    while (cars.length && (!live.length || live.at(-1).s - live.at(-1).len / 2 > cars[0].len / 2 + 3)) {
      const car = cars.shift();
      car.t0 = t % CYCLE;
      live.push(car);
    }
    live.forEach((car, i) => {
      if (n % EVERY === 0) car.path.push(car.s);
      const lead = live[i - 1],
        nose = car.s + car.len / 2;
      let v = Math.min(TOP, car.v + PULL * STEP);
      if (lead) v = Math.min(v, safe(lead.s - lead.len / 2 - nose - 1.8, lead.v));
      // Slow before turning and hold that speed until the bend ends.
      for (const { start, end, limit2 } of road.bends) {
        if (car.s >= end) continue;
        const gap = Math.max(0, start - car.s - car.v * STEP);
        v = Math.min(v, Math.sqrt(limit2 + 2 * BRAKE * gap));
      }
      for (const [stop, group] of lines) {
        const gap = stop - nose;
        if (gap < -0.2 || signal(group, t) === "green") continue;
        if (signal(group, t) === "amber" && gap < (car.v * car.v) / 2 / BRAKE) continue;
        v = Math.min(v, safe(gap - 0.4, 0));
      }
      car.next = Math.max(v, car.v - 5 * STEP);
    });
    for (const car of live) {
      car.v = car.next;
      car.s += car.v * STEP;
    }
    while (live.length && live[0].s > road.length) {
      const car = live.shift();
      if (car.keep) done.push(car);
    }
  }
  return { road, lines, cars: done };
}
// Replay quarter-second samples with a shared velocity at each knot.
// Limit slopes near stops so a queued car never creeps backwards.
function slope(left, right) {
  return Math.min((left + right) / 2, 2 * left, 2 * right);
}
export function distanceAt(path, i, f) {
  const a = path[i], b = path[i + 1], d = b - a;
  if (d === 0) return a;
  const start = i ? slope(a - path[i - 1], d) : d;
  const end = i + 2 < path.length ? slope(d, path[i + 2] - b) : d;
  return a + f * (start + f * (3 * d - 2 * start - end + f * (start + end - 2 * d)));
}

// How far `u` m/s may close on a gap and still stop without harsh braking.
const safe = (gap, u) =>
  Math.max(0, -BRAKE * 0.5 + Math.sqrt(BRAKE * BRAKE * 0.25 + u * u + 2 * BRAKE * Math.max(0, gap)));
// Drivers in the lane: the stretch of road each occupies and its speed along it.
function obstacles(road, drivers) {
  const found = [];
  for (const { x, z, heading, speed = 0 } of drivers) {
    const s = road.project([x, z]),
      [u, v, angle] = road.driveAt(s),
      // Players face -z at heading 0; lanes face +z.
      along = -Math.cos(heading - angle),
      c = Math.abs(along),
      n = Math.sqrt(Math.max(0, 1 - c * c));
    if (Math.hypot(u - x, v - z) > 1.85 + n * 1.4) continue;
    found.push({ s, back: s - 2.3 * c - 0.95 * n, v: Math.max(0, speed * along) });
  }
  return found;
}
// Every client replays the same schedule, so an empty street needs no traffic
// messages. Someone in the way holds cars back; they queue, then make up time
// until they are on schedule again.
export function traffic() {
  const lanes = LANES.map((lane, id) => ({ ...solve(lane, id), live: [] })),
    ids = new Map(lanes.flatMap(({ cars }, lane) => cars.map((car, i) => [car, lane * 10 + i]))),
    rate = 1 / (STEP * EVERY);
  let last = -Infinity;
  const planned = (car, age) => {
    const sample = age * rate, i = Math.floor(sample);
    // The final solver sample is just short of the lane boundary. Continue
    // at its measured speed so neither the car nor its brake lamps stall.
    const last = car.path.length - 1;
    if (i >= last) {
      const end = car.path[last];
      return end + (sample - last) * (end - car.path[last - 1]);
    }
    return distanceAt(car.path, i, sample - i);
  };
  // Calls draw(x, z, angle, car, braking, who) for every vehicle at time t.
  // `who` is unique on the road: a slow car can still be out when the next
  // cycle sends its successor.
  return (t, draw, drivers = []) => {
    let dt = t - last;
    const restart = !(dt >= 0 && dt < 1);
    if (restart) dt = 0;
    last = t;
    for (const lane of lanes) {
      const { road, lines, cars } = lane;
      if (restart) lane.live = [];
      const joining = [];
      for (const car of cars) {
        const life = car.path.length / rate,
          from = restart ? t - life : t - dt;
        for (let start = car.t0 + CYCLE * Math.floor((t - car.t0) / CYCLE); start > from; start -= CYCLE)
          joining.push({ car, start, s: planned(car, t - start), v: 0, late: false });
      }
      joining.sort((a, b) => a.start - b.start);
      for (const one of joining) {
        const lead = lane.live.at(-1);
        // A lane backed up to its entrance takes nobody else.
        if (restart || !lead || lead.s - lead.car.len / 2 > one.s + one.car.len / 2 + 2)
          lane.live.push(one);
      }
      const blocks = drivers.length ? obstacles(road, drivers) : [];
      lane.live.forEach((one, i) => {
        const { car } = one,
          nose = one.s + car.len / 2,
          plan = planned(car, t - one.start),
          was = one.v;
        if (dt > 0) {
          const due = (plan - one.s) / dt;
          let v = one.late ? Math.min(due, was + PULL * dt, TOP * 1.2) : due;
          const lead = lane.live[i - 1];
          if (lead && (one.late || lead.late))
            v = Math.min(v, safe(lead.s - lead.car.len / 2 - nose - 1.8, lead.v));
          for (const b of blocks)
            if (b.s > one.s) v = Math.min(v, safe(b.back - nose - 1.5, b.v));
          if (one.late) {
            for (const { start, end, limit2 } of road.bends)
              if (one.s < end)
                v = Math.min(v, Math.sqrt(limit2 + 2 * BRAKE * Math.max(0, start - one.s - was * dt)));
            for (const [stop, group] of lines) {
              const gap = stop - nose,
                light = signal(group, t);
              if (gap < -0.2 || light === "green" || (light === "amber" && gap < (was * was) / 2 / BRAKE)) continue;
              v = Math.min(v, safe(gap - 0.4, 0));
            }
          }
          one.v = Math.max(0, v);
          one.s = Math.min(plan, one.s + one.v * dt);
          one.late = plan - one.s > 0.02;
        }
        const soon = planned(car, t - one.start + 0.25),
          braking = one.late
            ? one.v < 0.1 || one.v < was - 0.4 * dt
            : soon - one.s < 0.02 || planned(car, t - one.start + 0.5) - soon < soon - one.s - 0.04;
        if (one.s < road.length) {
          const [x, z, heading] = road.driveAt(one.s);
          draw(x, z, heading, car, braking, ids.get(car) * 1000 + (Math.round((one.start - car.t0) / CYCLE) % 1000));
        }
      });
      lane.live = lane.live.filter((one) => one.s < road.length);
    }
  };
}

// Kerbside vehicles: [x, z, heading x, heading z]. Broadway's five are from
// the aerial view; the 22 St and 5 Ave rows are representative.
const row = (from, to, count, dir) =>
  Array.from({ length: count }, (_, i) => {
    const f = count > 1 ? i / (count - 1) : 0;
    return [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f, ...dir];
  });
export const PARKED = [
  [66, -15.7, -0.2, 0.98], [64.7, -9.8, -0.2, 0.98], [63.3, -3.5, -0.2, 0.98],
  [62, 2.1, -0.2, 0.98], [59.1, 7.4, -0.3, 0.95],
  ...row([-46.5, -4.2], [-30, 4.9], 4, EAST),
  ...row([-42, -13.1], [-24, -3.2], 4, EAST),
  ...row([2.6, 23.2], [18.5, 32], 4, EAST),
  ...row([17.8, -47.5], [-3.5, -9.3], 7, SOUTH),
];
// Sidewalk and plaza circuits; walkers go round them in both directions.
export const WALKS = [
  [[8.5, 7.8], [33, -36], [39, -43.5], [45, -32], [39.6, 26], [32, 28.6], [10, 16.4]],
  [[51, -75], [66.5, -110], [73.5, -119.5], [76.2, -117], [75.5, -104], [68.5, -70], [60, -68]],
  [[81, -20], [64.5, 41], [66, 41.4], [82.4, -19.6]],
  [[33, -77.5], [61, -129], [58.6, -129.6], [31.2, -78.6]],
  [[20, -56], [-11, -0.5], [-12.6, -1.4], [18.4, -57]],
  [[95, -110], [85, -55], [87, -54], [97, -110]],
  [[84, -21], [126, 2.4], [125.2, 4], [83.2, -19.4]],
];
