import { test } from "node:test";
import assert from "node:assert/strict";
import { sandbox } from "../src/sandbox.js";
import { DatabaseSync } from "node:sqlite";
import { Room } from "../src/room.js";
test("agent logic arrives mid-session, shares action state and survives restart", async () => {
  const run = await sandbox();
  assert.throws(() => run("()=>{while(true){}}", {}));
  assert.deepEqual(
    run("()=>[typeof process,typeof fetch,typeof require]", {}),
    ["undefined", "undefined", "undefined"],
  );
  const db = new DatabaseSync(":memory:"),
    sql = (q, ...p) => db.prepare(q).all(...p);
  const room = new Room(sql, run);
  const client = () => ({
    send(text) {
      let m = JSON.parse(text);
      if (m.frames) this.frames = m.frames;
    },
  });
  const a = client(),
    b = client();
  room.join(a);
  room.join(b);
  try {
    const def = {
      id: "game",
      name: "Game",
      expectedRev: 0,
      x: 90,
      z: -159,
      source:
        "({state,players})=>({state:{count:(state.count||0)+players.filter(p=>p.action).length},hud:String(players.length)})",
    };
    assert.equal(room.programs.publish(def).rev, 1);
    assert.equal(room.programs.publish(def).current, 1);
    room.message(a, '{"action":true}');
    room.tick();
    room.tick();
    assert.equal(a.frames[0].hud, "2");
    assert.deepEqual(a.frames, b.frames);
    room.leave(a);
    room.leave(b);
    assert.equal(new Room(sql, run).programs.items.get("game").state.count, 1);
  } finally {
    room.leave(a);
    room.leave(b);
    db.close();
  }
});

test("a lagging player receives the last removal after their socket drains", () => {
  const db = new DatabaseSync(":memory:");
  const room = new Room((q, ...p) => db.prepare(q).all(...p), () => ({
    hud: "Active",
  }));
  function client() {
    return {
      snapshots: [],
      send(text) {
        const { frames } = JSON.parse(text);
        if (frames) this.snapshots.push(frames.map((f) => f.id));
      },
    };
  }
  const slow = client(), fast = client();
  room.join(slow);
  room.join(fast);
  try {
    const def = { id: "stall", name: "Stall", x: 90, z: -159, source: "()=>({})" };
    const { rev } = room.programs.publish({ ...def, expectedRev: 0 });
    const update = () => room.programs.tick(room.clients);
    update();
    assert.deepEqual(slow.snapshots, [["stall"]]);
    slow.bufferedAmount = 150000;
    room.programs.publish({ ...def, expectedRev: rev, disabled: true });
    update();
    assert.deepEqual(fast.snapshots, [["stall"], []]);
    assert.deepEqual(slow.snapshots, [["stall"]]);
    slow.bufferedAmount = 0;
    update();
    update();
    assert.deepEqual(slow.snapshots, fast.snapshots);
    assert.equal(slow.snapshots.length, 2);
  } finally {
    room.leave(slow);
    room.leave(fast);
    db.close();
  }
});
