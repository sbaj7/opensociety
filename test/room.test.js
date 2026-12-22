import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Room } from "../src/room.js";
test("two drivers, input only, conflict, persistence, invalid tiers", () => {
  const db = new DatabaseSync(":memory:"),
    sql = (q, ...p) => db.prepare(q).all(...p);
  const room = new Room(sql),
    a = { send() {} },
    b = {
      send(data) {
        this.last = JSON.parse(data);
      },
    };
  room.join(a);
  room.join(b);
  try {
    room.message(a, JSON.stringify({ x: 1e9, gas: 1, turn: 0, brake: false }));
    for (let i = 0; i < 10; i++) room.tick();
    assert.equal(b.last.players.length, 2);
    assert(b.last.players[0].speed > 0 && b.last.players[0].x < 100);
    const lot = 507159,
      color = "#aabbcc",
      edit = {
        lot,
        height: 32,
        color,
        expectedRev: room.latest.get(lot)?.rev || 0,
        tiers: [{ height: 32, color, scale: 0.8 }],
      };
    assert(room.build({ ...edit, height: 31 }).error);
    const saved = room.build(edit);
    assert(saved.rev);
    assert.deepEqual(b.last.edit, saved);
    assert.equal(room.build(edit).current, saved.rev);
    assert.deepEqual(new Room(sql).latest.get(lot), saved);
  } finally {
    room.leave(a);
    room.leave(b);
    db.close();
  }
});
test("hot publication, program execution, stale writes, validation and reopen", () => {
  const db = new DatabaseSync(":memory:"),
    sql = (q, ...params) => db.prepare(q).all(...params);
  const room = new Room(sql),
    s = {
      send(msg) {
        this.data = JSON.parse(msg);
      },
    };
  room.join(s);
  try {
    const draft = {
      id: "demo",
      name: "Demo",
      expectedRev: 0,
      parts: [
        { shape: "box", size: [1, 1, 1], at: [0, 1, 0], color: "#ffeedd" },
      ],
      step: { speed: ["*", 4, "gas"] },
    };
    assert(room.publish({ ...draft, step: { speed: ["eval", 1] } }).error);
    assert(
      room.publish({ ...draft, parts: Array(97).fill(draft.parts[0]) }).error,
    );
    const saved = room.publish(draft);
    assert.equal(saved.rev, 1);
    assert.deepEqual(s.data.module, saved);
    assert.equal(room.publish(draft).current, 1);
    room.message(s, JSON.stringify({ select: "demo" }));
    room.message(s, JSON.stringify({ gas: 1, turn: 0, brake: false }));
    room.tick();
    assert.equal(s.data.players[0].speed, 4);
    assert.deepEqual(new Room(sql).modules.get("demo").entry, saved);
  } finally {
    room.leave(s);
    db.close();
  }
});

test("factory handling leaves selected vehicles and new agent revisions in control", async () => {
  const {default: design} = await import("../evidence/tideglass.json", {with:{type:"json"}});
  const db = new DatabaseSync(":memory:");
  const room = new Room((q,...p)=>db.prepare(q).all(...p));
  const a={send(){}}, b={send(){}};
  try {
    assert.equal(room.publish({...design,expectedRev:0}).rev,1);
    for (const socket of [a,b]) {
      room.join(socket);
      room.message(socket,JSON.stringify({select:"tideglass",factory:socket===a}));
      room.message(socket,JSON.stringify({gas:1,turn:0,brake:false}));
    }
    room.tick();
    const initial = room.clients.get(a).player, selected = room.clients.get(b).player;
    assert.ok(initial.speed > .2 && initial.speed < .22);
    assert.ok(selected.speed > .4);
    assert.equal(room.publish({...design,expectedRev:1,step:{speed:3}}).rev,2);
    room.tick();
    assert.equal(initial.speed,3);
    assert.equal(selected.speed,3);
  } finally {
    room.leave(a);
    room.leave(b);
    db.close();
  }
});
