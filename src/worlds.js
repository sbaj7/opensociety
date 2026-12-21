const vector = (a, min, max) =>
  Array.isArray(a) &&
  a.length === 3 &&
  a.every((n) => Number.isFinite(n) && n >= min && n <= max);
function validate(ok) {
  if (!ok) throw Error("Invalid world program or output");
}
function clean(result) {
  const { state = {}, parts = [], hud = "" } = result;
  validate(
    state && typeof state === "object" && JSON.stringify(state).length <= 2048,
  );
  validate(
    typeof hud === "string" &&
      hud.length <= 90 &&
      Array.isArray(parts) &&
      parts.length <= 40,
  );
  return {
    state,
    hud,
    parts: parts.map(({ shape, at, size, rot = [0, 0, 0], color }) => {
      validate(
        ["box", "sphere", "cylinder"].includes(shape) &&
          vector(at, -20, 20) &&
          vector(size, 0.001, 20) &&
          vector(rot, -10, 10) &&
          typeof color === "string" &&
          /^#[0-9a-f]{6}$/i.test(color),
      );
      return { shape, at, size, rot, color };
    }),
  };
}
export class Programs {
  items = new Map();
  elapsed = 0;
  constructor(sql, run) {
    this.sql = sql;
    this.run = run;
    sql(
      "CREATE TABLE IF NOT EXISTS programs(rev INTEGER PRIMARY KEY, id TEXT NOT NULL,data TEXT NOT NULL)",
    );
    sql("CREATE INDEX IF NOT EXISTS program_id ON programs(id,rev)");
    sql(
      "CREATE TABLE IF NOT EXISTS checkpoints(id TEXT PRIMARY KEY,rev INTEGER,data TEXT)",
    );
    for (const row of sql(
      "SELECT data FROM programs WHERE rev IN (SELECT MAX(rev) FROM programs GROUP BY id)",
    )) {
      const def = JSON.parse(row.data),
        snapshot = sql(
          "SELECT data FROM checkpoints WHERE id=? AND rev=?",
          def.id,
          def.rev,
        )[0];
      this.items.set(def.id, {
        def,
        state: snapshot ? JSON.parse(snapshot.data) : {},
      });
    }
    this.rev = sql("SELECT coalesce(max(rev),0) AS n FROM programs")[0].n;
  }
  list(params) {
    if (params.has("id"))
      return this.sql(
        "SELECT data FROM programs WHERE id=? AND rev<? ORDER BY rev DESC LIMIT 10",
        params.get("id"),
        +params.get("before") || Number.MAX_SAFE_INTEGER,
      ).map((row) => JSON.parse(row.data));
    return Array.from(this.items.values(), ({ def, state, error }) => ({
      id: def.id,
      name: def.name,
      rev: def.rev,
      x: def.x,
      z: def.z,
      disabled: def.disabled,
      error,
      state,
    }));
  }
  publish({ id, name, x, z, source, expectedRev, disabled = false }) {
    const current = this.items.get(id)?.def.rev || 0;
    if (expectedRev !== current) return { error: "Revision conflict", current };
    if (!current && this.items.size >= 12)
      return { error: "District full. Revise an existing program." };

    const def = { id, name, x, z, source, disabled, rev: this.rev + 1 };
    try {
      validate(
        typeof id === "string" &&
          /^[a-z][a-z0-9-]{0,39}$/.test(id) &&
          typeof name === "string" &&
          /^[a-zA-Z0-9 ._-]{1,32}$/.test(name),
      );
      validate(
        Number.isFinite(x) &&
          Number.isFinite(z) &&
          Math.abs(x) <= 1e6 &&
          Math.abs(z) <= 1e6 &&
          typeof source === "string" &&
          source.length <= 12288 &&
          typeof disabled === "boolean",
      );
      if (!disabled)
        clean(this.run(source, { state: {}, players: [], dt: 0.1, time: 0 }));
    } catch {
      return {
        error:
          "Check source, geometry, output and computation budget. See /world.md",
      };
    }
    this.sql(
      "INSERT INTO programs VALUES(?,?,?)",
      def.rev,
      id,
      JSON.stringify(def),
    );
    this.items.set(id, { def, state: {} });
    this.rev = def.rev;
    return def;
  }
  save() {
    for (const item of this.items.values())
      if (item.dirty) {
        this.sql(
          "INSERT OR REPLACE INTO checkpoints VALUES(?,?,?)",
          item.def.id,
          item.def.rev,
          JSON.stringify(item.state),
        );
        item.dirty = false;
      }
  }
  tick(clients) {
    this.elapsed++;
    const all = [...clients.values()].map(({ player, action }) => ({
      id: player.id,
      x: player.x,
      z: player.z,
      heading: player.heading,
      speed: player.speed,
      action: false,
    }));
    for (const c of clients.values()) {
      c.frames = [];
      c.nearest = Infinity;
    }
    for (const item of this.items.values()) {
      const { def } = item;
      if (def.disabled || item.error) continue;
      const distances = all.map((p) => Math.hypot(p.x - def.x, p.z - def.z));
      item.distances = distances;
      [...clients.values()].forEach((c, i) => {
        if (distances[i] < c.nearest) c.nearest = distances[i];
      });
    }
    for (const item of this.items.values()) {
      const { def, distances } = item;
      if (def.disabled || item.error || !distances.some((d) => d <= 120))
        continue;
      const peers = [...clients.values()];
      const players = all.flatMap((p, i) =>
        distances[i] <= 35
          ? [
              {
                ...p,
                action: !!peers[i].action && distances[i] === peers[i].nearest,
              },
            ]
          : [],
      );
      try {
        const result = clean(
          this.run(def.source, {
            state: item.state,
            players,
            dt: 0.1,
            time: this.elapsed / 10,
          }),
        );
        const { state, parts, hud } = result;
        if (JSON.stringify(state) !== JSON.stringify(item.state)) {
          item.state = state;
          item.dirty = true;
        }
        peers.forEach((c, i) => {
          if (distances[i] <= 120)
            c.frames.push({
              id: def.id,
              x: def.x,
              z: def.z,
              parts,
              hud: distances[i] <= 35 && distances[i] === c.nearest ? hud : "",
            });
        });
      } catch {
        item.error = "Paused after invalid output or execution limit";
      }
    }
    for (const [socket, c] of clients) {
      c.action = false;
      if ((c.frames.length || c.hadFrames) && !(socket.bufferedAmount > 131072))
        try {
          socket.send(JSON.stringify({ frames: c.frames }));
        } catch {}
      c.hadFrames = !!c.frames.length;
    }
    if (this.elapsed % 150 === 0) this.save();
  }
}
