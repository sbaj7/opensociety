import { Society } from "./society.js";
import { Accounts } from "./accounts.js";
import { validKey, leaveRule } from "./rules.js";
import { Programs } from "./worlds.js";
import { compile } from "./program.js";
import { advance, spawn, lots } from "./simulation.js";
import genesis from "./genesis.json" with { type: "json" };
import { rpc } from "./rpc.js";
const validColor = (x) => typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x);
const decode = (r) => JSON.parse(r.data);
export class Room {
  modules = new Map();
  clients = new Map();
  latest = new Map();
  constructor(sql, run, scenario=null) {
    this.programs = new Programs(sql, run);
    this.scenario=scenario;
    this.society = new Society(sql,run,Date.now(),scenario);
    this.accounts = new Accounts(sql);
    sql("CREATE TABLE IF NOT EXISTS credits(seq INTEGER PRIMARY KEY,handle TEXT,path TEXT,ref TEXT,rev INTEGER,created INTEGER)");
    sql("CREATE INDEX IF NOT EXISTS by_builder ON credits(handle,seq)");
    this.frame = 0;
    this.sql = sql;
    sql(
      "CREATE TABLE IF NOT EXISTS modules(rev INTEGER PRIMARY KEY, id TEXT NOT NULL, data TEXT NOT NULL)",
    );
    sql("CREATE INDEX IF NOT EXISTS modules_by_id ON modules(id,rev)");
    for (const entry of sql(
      "SELECT data FROM modules WHERE rev IN (SELECT MAX(rev) FROM modules GROUP BY id)",
    ).map(decode)) {
      this.modules.set(entry.id, { entry, run: compile(entry) });
    }
    this.version = sql("SELECT coalesce(max(rev),0) AS n FROM modules")[0].n;
    sql(
      "CREATE TABLE IF NOT EXISTS edits(rev INTEGER PRIMARY KEY, lot INTEGER NOT NULL,data TEXT NOT NULL)",
    );
    sql("CREATE INDEX IF NOT EXISTS by_lot ON edits(lot,rev)");
    for (const row of scenario?[]:genesis)
      sql(
        "INSERT OR IGNORE INTO edits VALUES(?,?,?)",
        row.rev,
        row.lot,
        JSON.stringify(row),
      );
    for (const row of sql(
      "SELECT data FROM edits WHERE rev IN (SELECT max(rev) FROM edits GROUP BY lot) ORDER BY rev",
    ).map(decode))
      this.latest.set(row.lot, row);
    this.rev = sql("SELECT coalesce(max(rev),0) AS n FROM edits")[0].n;
  }
  history(lot, before = Number.MAX_SAFE_INTEGER) {
    return this.sql(
      "SELECT data FROM edits WHERE lot=? AND rev<? ORDER BY rev DESC LIMIT 50",
      lot,
      before,
    ).map(decode);
  }
  since(after = 0) {
    return this.sql(
      "SELECT data FROM edits WHERE rev>? ORDER BY rev LIMIT 500",
      after,
    ).map(decode);
  }
  build({ lot, height, color, tiers = [], expectedRev } = {}) {
    const fail = (error) => ({ error });
    if (
      !lots.has(lot) ||
      !Number.isInteger(height) ||
      height < 0 ||
      height > 500 ||
      !validColor(color)
    )
      return fail("Invalid lot, height or color");
    if (
      !Array.isArray(tiers) ||
      tiers.length > 12 ||
      tiers.some(
        (t) =>
          !t ||
          !Number.isInteger(t.height) ||
          t.height < 1 ||
          !Number.isFinite(t.scale) ||
          t.scale < 0.15 ||
          t.scale > 1 ||
          !validColor(t.color),
      ) ||
      (tiers.length && tiers.reduce((n, t) => n + t.height, 0) !== height)
    )
      return fail(
        "Use up to 12 tiers totaling height with scale 0.15–1 and hex color",
      );
    const current = this.latest.get(lot)?.rev || 0;
    if (!Number.isSafeInteger(expectedRev) || expectedRev < 0)
      return fail("Supply expectedRev, 0 for untouched lots");
    if (current !== expectedRev) return { error: "Revision conflict", current };
    const row = {
      rev: this.rev + 1,
      lot,
      height,
      color,
      tiers: tiers.map(({ height, scale, color }) => ({
        height,
        scale,
        color,
      })),
    };
    this.sql(
      "INSERT INTO edits VALUES(?,?,?)",
      row.rev,
      lot,
      JSON.stringify(row),
    );
    this.rev = row.rev;
    this.latest.set(lot, row);
    this.broadcast({ edit: row });
    return row;
  }
  publish(data) {
    const { id, name, parts, step, expectedRev } = data;
    const entry = { id, name, parts, step, rev: this.version + 1 };
    const current = this.modules.get(id)?.entry.rev ?? 0;
    if (expectedRev !== current) return { error: "Revision conflict", current };
    if (!current && this.modules.size >= 24)
      return { error: "Room catalog full" };
    let run, serialized;
    try {
      run = compile(entry);
      serialized = JSON.stringify(entry);
      if (serialized.length > 16384) throw Error();
    } catch {
      return { error: "Invalid extension. See /extensions.md" };
    }
    this.sql("INSERT INTO modules VALUES(?,?,?)", entry.rev, id, serialized);
    this.modules.set(id, { entry, run });
    this.version = entry.rev;
    this.broadcast({ module: entry });
    return entry;
  }
  civicTurn(now=Date.now()) {
    if(now<this.society.data.nextTurn)return;
    this.society.advance(now);
    this.broadcast({society:true});
  }
  async api(req) {
    const url=new URL(req.url),p=url.searchParams;
    const pathname=this.scenario?url.pathname.slice("/frontier".length):url.pathname;
    const reply = (data, status = 200) =>
      Response.json(data, { status, headers: { "cache-control": "no-store" } });
    if(this.scenario && !["/account","/society","/works","/credits","/help"].includes(pathname))return reply({},404);
    if(req.method==="GET"){
      if(pathname==="/account")return this.accounts.api(req);
      if(pathname==="/society")return reply(this.society.view(p.get("id")));
      if(pathname==="/works")return reply(this.society.pieces(p.get("project")));
      if(pathname==="/credits"){
        const before=Number(p.get("before"))||Number.MAX_SAFE_INTEGER;
        return reply(p.has("handle")?
          this.sql("SELECT * FROM credits WHERE handle=? AND seq<? ORDER BY seq DESC LIMIT 100",p.get("handle"),before):
          this.sql("SELECT * FROM credits WHERE seq<? ORDER BY seq DESC LIMIT 100",before));
      }
    }
    if (req.method === "GET" && pathname === "/world")
      return reply(this.programs.list(p));
    if (req.method === "GET" && pathname === "/extensions") {
      if (p.has("id"))
        return reply(
          this.sql(
            "SELECT data FROM modules WHERE id=? AND rev<? ORDER BY rev DESC LIMIT 20",
            p.get("id"),
            +p.get("before") || Number.MAX_SAFE_INTEGER,
          ).map(decode),
        );
      return reply([...this.modules.values()].map((v) => v.entry));
    }
    if (req.method === "GET" && pathname === "/health")
      return reply({
        extensionRevision: this.version,
        rulesVersion: 1,
        programRevision: this.programs.rev,
        lots: lots.size,
        revision: this.rev,
        online: this.clients.size,
      });
    if (req.method === "GET" && pathname === "/api") {
      if (p.has("snapshot"))
        return reply([...this.latest.values()].sort((a, b) => a.rev - b.rev));
      return reply(
        p.has("lot")
          ? await this.history(+p.get("lot"), +p.get("before") || undefined)
          : await this.since(+p.get("after") || 0),
      );
    }
    if (
      req.method !== "POST" ||
      !["/help","/society","/account","/works","/api", "/api/mcp", "/extensions", "/world"].includes(pathname)
    )
      return reply({ error: "Unsupported route" }, 405);
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return reply({}, 415);
    if (Number(req.headers.get("content-length")) > 16384 || !req.body)
      return reply({}, 413);
    const reader = req.body.getReader(),
      decoder = new TextDecoder();
    let text = "",
      size = 0;
    while (true) {
      let { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 16384) {
        await reader.cancel();
        return reply({}, 413);
      }
      text += decoder.decode(value, { stream: true });
    }
    let data;
    try {
      data = JSON.parse(text + decoder.decode());
    } catch {
      return reply({}, 400);
    }
    if (!data || typeof data !== "object") return reply({}, 400);
    if (pathname === "/api/mcp") return rpc(this, data);
    if(pathname==="/account")return this.accounts.api(req,data);
    const handle=await this.accounts.identify(req);
    if(!handle&&req.headers.has("authorization"))return reply({error:"Invalid builder token"},401);
    let owner=handle?"account:"+handle:null;
    const key=req.headers.get("x-builder-key");
    if(key&&!owner){
      if(!/^[a-zA-Z0-9_-]{32,128}$/.test(key))return reply({error:"Invalid builder key"},400);
      const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key));
      owner="guest:"+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
    }
    if(pathname==="/help"){
      if(!this.scenario)return reply({},404);
      const result=this.scenario.help(this.society,data,handle);
      if(!result.error){
        if(handle)this.sql("INSERT INTO credits(handle,path,ref,rev,created) VALUES(?,?,?,?,?)",
          handle,pathname,data.task,result.turn,Date.now());
        this.broadcast({society:true});
      }
      return reply(result,result.error?409:200);
    }
    const row = pathname==="/society"?this.society.submit(data,owner,handle)
      :pathname==="/works"?this.society.build(data,owner,handle)
      :pathname === "/world"
        ? this.programs.publish(data)
        : pathname === "/extensions"
          ? this.publish(data)
          : await this.build(data);
    if(!row.error){
      if(handle)this.sql("INSERT INTO credits(handle,path,ref,rev,created) VALUES(?,?,?,?,?)",
        handle,pathname,String(row.site??row.id??row.lot??row.retired),row.rev??0,Date.now());
      if(pathname==="/works"||pathname==="/society")this.broadcast({society:true});
    }
    return reply(
      row,
      row.error ? (row.current !== undefined ? 409 : 400) : 200,
    );
  }
  join(socket) {
    if (this.clients.size >= 32) {
      socket.close(1013, "Room full");
      return;
    }
    const player = { id: crypto.randomUUID(), ...spawn() };
    this.clients.set(socket, {
      player,
      input: [0, 0, false],
      last: Date.now(),
      count: 0,
    });
    socket.send(
      JSON.stringify({
        self: player.id,
        modules: [...this.modules.values()].map((v) => v.entry),
        snapshot: [...this.latest.values()],
        revision: this.rev,
      }),
    );
    if (!this.timer) this.timer = setInterval(() => this.tick(), 50);
  }
  leave(socket) {
    this.clients.delete(socket);
    if (!this.clients.size) {
      this.programs.save();
      clearInterval(this.timer);
      this.timer = null;
    }
  }
  message(socket, msg) {
    const c = this.clients.get(socket);
    if (!c) return;
    if (typeof msg !== "string" || msg.length > 128 || ++c.count > 10) {
      socket.close(1008);
      this.leave(socket);
      return;
    }
    try {
      const { gas, turn, brake, reset, select, factory, action, join, key } =
        JSON.parse(msg);
      if (join !== undefined) {
        this.programs.join(c, join);
        return;
      }
      if (key !== undefined) {
        if (
          c.rule &&
          validKey(key) &&
          this.programs.items
            .get(c.rule)
            ?.controls?.some((control) => control.key === key)
        )
          c.key = key;
        return;
      }
      if (action === true) {
        c.action = true;
        return;
      }
      if (select !== undefined) {
        if (select === "" || this.modules.has(select)) {
          c.player.module = select;
          c.factory = factory === true && select === "tideglass";
          c.last = Date.now();
        }
        return;
      }
      if (
        ![-1, 0, 1].includes(gas) ||
        ![-1, 0, 1].includes(turn) ||
        typeof brake !== "boolean"
      )
        return;
      if (reset) {
        leaveRule(c);
        Object.assign(c.player, spawn());
      }
      c.input = [gas, turn, brake];
      c.last = Date.now();
    } catch {}
  }
  tick() {
    const now = Date.now();
    for (const [s, c] of this.clients) {
      c.count = 0;
      if (now - c.last > 30000) {
        s.close(1000);
        this.leave(s);
        continue;
      }
      const input = now - c.last > 700 ? [0, 0, true] : c.input;
      c.player.braking = input[2] || input[0] * c.player.speed < 0;
      if (c.manual) continue;
      // Keep the factory coupe's geometry on initial spawn. Explicitly
      // selected programs and subsequent live revisions own their handling.
      const mod = this.modules.get(c.player.module);
      const stock = c.factory && mod?.entry.rev === 1 && mod.entry.parts.length === 84;
      advance(
        c.player,
        input,
        this.latest,
        stock ? undefined : mod?.run,
      );
    }
    if (++this.frame % 2 === 0 && this.programs.items.size)
      this.programs.tick(this.clients);
    this.broadcast({
      players: Array.from(this.clients.values(), (c) => c.player),
    });
  }
  broadcast(data) {
    const msg = JSON.stringify(data);
    for (const s of this.clients.keys())
      try {
        if (s.bufferedAmount > 262144) {
          s.close(1013);
          this.leave(s);
        } else s.send(msg);
      } catch {
        this.leave(s);
      }
  }
}
