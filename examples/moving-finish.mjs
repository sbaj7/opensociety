// E starts an individual time trial through the shared arch. E also returns to
// Flatiron spawn. Change distance by posting variant(currentRevision, 95).
// The engine only sees a source expression and generic inputs and outputs.
function trial({ players, state, dt, rev, previousRev }) {
  const distance = 55; // Replaced by variant before publication.
  const yaw = 2.68,
    sx = -Math.sin(yaw),
    sz = -Math.cos(yaw);
  const parts = [],
    effects = [],
    messages = [];
  const controls = [{ key: "g", label: "Boost" }];
  const live = state.racers || {};
  const racers = {};
  const mint = "#52ffbf",
    gold = "#ffab23",
    ink = "#131827",
    ice = "#f9ffff";
  const phase = ((state.phase || 0) + dt * 0.84) % (2 * Math.PI);
  const gate = distance + 6 * Math.sin(phase);
  const center = 2.5 * Math.sin(phase + 1.4);
  const priorGate = state.gate ?? gate;
  const changed = state.distance !== undefined && state.distance !== distance;
  // Keep the current run and cumulative points on revision. A new course
  // gets a separate record. A relocated arch cannot sweep over a stationary car.
  let record = changed ? 0 : state.record || 0;
  const announce =
    changed || (previousRev && previousRev !== rev && state.version !== rev)
      ? 2
      : Math.max(0, (state.announce || 0) - dt);
  const hue = distance > 75 ? gold : mint;
  function box(at, side, up, width, height, depth, color) {
    parts.push({
      shape: "box",
      color,
      at: [sx * at - sz * side, up, sz * at + sx * side],
      size: [width, height, depth],
      rot: [0, yaw, 0],
    });
  }

  // Checkered lintel, neon guide rails, striped finish and start pads.
  box(gate, center, 5.9, 12, 1.6, 0.7, ink);
  box(gate, center, 6.76, 12.4, 0.16, 0.92, hue);
  box(gate, center, 5.08, 12.4, 0.16, 0.92, hue);
  for (let i = 0; i < 16; i++) {
    const offset = (i - 7.5) * 0.7;
    box(gate - 0.38, center + offset, i % 2 ? 6.25 : 5.55, 0.7, 0.7, 0.12, ice);
    box(gate, center + offset, 0.09, 0.7, 0.06, 0.55, i % 2 ? ink : ice);
  }
  for (const sign of [-1, 1]) {
    box(gate, center + sign * 5.85, 2.55, 0.6, 5.1, 0.74, ink);
    box(gate - 0.4, center + sign * 5.85, 2.55, 0.22, 5.1, 0.08, hue);
    box(0, sign * 5, 0.09, 0.25, 0.06, 8, hue);
    for (let i = 1; i <= 5; i++) {
      const fraction = i / 6;
      box(
        gate * fraction,
        center * fraction + sign * 5,
        0.1,
        0.22,
        0.07,
        2.5,
        hue,
      );
    }
  }
  box(0, 0, 0.08, 10, 0.06, 0.3, ice);

  for (const player of players) {
    const { id, x, z, action, speed, key } = player;
    const progress = (x - 94) * sx + (z + 169) * sz;
    const side = -(x - 94) * sz + (z + 169) * sx;
    const start = Math.abs(progress) < 5 && Math.abs(side) < 5;
    const run = (racers[id] = live[id] || { points: 0, status: "idle" });
    let hud;
    if (action && (!start || Math.abs(speed) >= 3)) {
      effects.push({
        id,
        x: 94,
        z: -169,
        heading: yaw,
        speed: 0,
        manual: true,
      });
      run.status = "idle";
    } else if (action) {
      run.status = "racing";
      run.seconds = 0;
      run.boost = true;
      run.previous = progress;
      run.side = side;
    } else if (run.status === "racing") {
      run.seconds += dt;
      if (key === "g" && run.boost && speed >= 0) {
        effects.push({ id, speed: Math.min(50, speed + 13) });
        run.boost = false;
      }
      const before = priorGate - run.previous;
      const after = gate - progress;
      if (changed && after <= 0) run.status = "moved";
      else if (!changed && before > 0 && after <= 0) {
        const fraction = before / (before - after);
        const crossedAt = run.side + (side - run.side) * fraction;
        const offset = state.center + (center - state.center) * fraction;
        if (progress > run.previous && Math.abs(crossedAt - offset) < 5.5) {
          const seconds = Math.max(0.01, run.seconds - dt * (1 - fraction));
          run.status = "won";
          run.seconds = seconds;
          run.points += Math.max(1, Math.round(1000 / seconds));
          if (!record || seconds < record) record = seconds;
        } else run.status = "miss";
      } else if (run.seconds > 30 || progress < -12) run.status = "miss";
      run.previous = progress;
      run.side = side;
    }
    if (run.status === "idle" && !start)
      hud = "Moving Finish | E to return to start";
    else if (run.status === "racing") {
      hud =
        (announce ? "GATE MOVED | " : "") +
        Math.ceil(gate - progress) +
        " m | " +
        run.seconds.toFixed(1) +
        " s | W drive | " +
        (run.boost ? "G boost" : "Boost used");
    } else if (start)
      hud =
        "Moving Finish | Stop here + press E to race | " + run.points + " pts";
    else if (run.status === "won")
      hud =
        "FINISH " +
        run.seconds.toFixed(2) +
        " s | " +
        run.points +
        " pts | Best " +
        record.toFixed(2) +
        " s | E to reset";
    else
      hud =
        (run.status === "miss" ? "Missed gate" : "Moving Finish") +
        " | E to reset";
    messages.push({ id, hud });
  }
  return {
    state: {
      racers,
      phase,
      gate,
      center,
      distance,
      record,
      version: rev,
      announce,
    },
    parts,
    effects,
    messages,
    controls,
    hud: "Moving Finish | Join the race, then press E at spawn",
  };
}

export const definition = {
  id: "moving-finish",
  name: "Moving Finish",
  rule: true,
  x: 94,
  z: -169,
  expectedRev: 0,
  source: trial.toString(),
};

// Leave player progress intact by publishing the same id against the latest
// revision. Distances stay inside the clear stretch of Fifth Avenue.
export function variant(expectedRev, distance = 95) {
  if (
    !Number.isSafeInteger(expectedRev) ||
    expectedRev < 1 ||
    !Number.isInteger(distance) ||
    distance < 25 ||
    distance > 130
  )
    throw new RangeError(
      "Expected a positive revision and distance of 25–130 meters",
    );
  return {
    ...definition,
    expectedRev,
    source: definition.source.replace(
      "const distance = 55;",
      "const distance = " + distance + ";",
    ),
  };
}
