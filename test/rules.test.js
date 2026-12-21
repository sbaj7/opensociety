import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Room } from "../src/room.js";
import { sandbox } from "../src/sandbox.js";
import { definition, variant } from "../examples/moving-finish.mjs";
const run = await sandbox();
function setup(t) {
  const db = new DatabaseSync(":memory:"),
    sql = (q, ...p) => db.prepare(q).all(...p),
    room = new Room(sql, run);
  const client = () => {
    const c = {
      send(raw) {
        const m = JSON.parse(raw);
        if (m.frames) this.frames = m.frames;
      },
    };
    room.join(c);
    c.data = room.clients.get(c);
    c.input = (obj) => room.message(c, JSON.stringify(obj));
    return c;
  };
  const a = client(),
    b = client();
  t.after(() => {
    room.leave(a);
    room.leave(b);
    db.close();
  });
  return {
    a,
    b,
    room,
    tick: () => {
      room.tick();
      room.tick();
    },
    publish: (d) => room.programs.publish(d),
    reopen: () => new Room(sql, run),
  };
}
test("race participants retain progress and controls as another agent moves the finish", (t) => {
  const { a, b, tick, publish, reopen, room } = setup(t);
  assert.equal(publish(definition).rev, 1);
  a.input({ join: definition.id });
  b.input({ join: definition.id });
  a.input({ action: true });
  b.input({ action: true });
  tick();
  assert.equal(a.frames[0].joined, true);
  assert.equal(a.frames[0].parts.length, 52);
  a.input({ key: "g" });
  tick();
  assert.ok(a.data.player.speed > 10);
  assert.equal(b.data.player.speed, 0);
  const attempt = variant(1);
  assert.equal(publish(attempt).rev, 2);
  tick();
  for (const c of [a, b]) {
    assert.equal(c.frames[0].rev, 2);
    assert.ok(c.frames[0].joined);
    assert.match(c.frames[0].hud, /GATE MOVED/);
  }
  assert.equal(publish(attempt).current, 2);
  room.leave(a);
  room.leave(b);
  const restored = reopen().programs.items.get(definition.id);
  assert.equal(restored.state.distance, 95);
  assert.equal(restored.state.racers[a.data.player.id].boost, false);
});
test("arbitrary avatar movement applies only to volunteers and ends on leave or reset", (t) => {
  const { a, b, tick, publish } = setup(t);
  const payload = {
    ...definition,
    source:
      "({players})=>({effects:players.map(p=>({id:p.id,manual:true,y:14,x:p.x+50,speed:20,hidden:true}))})",
  };
  assert.equal(publish(payload).rev, 1);
  a.input({ join: definition.id });
  tick();
  tick();
  tick();
  assert.equal(a.data.player.x, 244);
  assert.equal(a.data.player.hidden, true);
  assert.equal(a.data.player.y, 14);
  assert.equal(b.data.player.x, 94);
  assert.equal(b.data.player.hidden, undefined);
  assert.ok(
    publish({
      ...payload,
      expectedRev: 1,
      source:
        '({players})=>({effects:players.map(p=>({id:"other",speed:30}))})',
    }).error,
  );
  a.input({ join: null });
  tick();
  assert.equal(a.data.player.hidden, undefined);
  assert.equal(a.data.manual, false);
  a.input({ join: definition.id });
  tick();
  a.input({ gas: 0, turn: 0, brake: false, reset: true });
  tick();
  assert.equal(a.data.player.x, 94);
  assert.equal(a.data.rule, undefined);
});
test("bad output is atomic and paused rules release members", (t) => {
  const { a, b, tick, publish, room } = setup(t);
  const payload = {
    ...definition,
    source:
      "({players,state})=>({state:{n:1},effects:players.map(p=>({id:p.id,speed:p.action?999:10,manual:true}))})",
  };
  assert.equal(publish(payload).rev, 1);
  a.input({ join: definition.id });
  b.input({ join: definition.id });
  tick();
  b.input({ action: true });
  tick();
  assert.ok(room.programs.items.get(definition.id).error);
  assert.equal(a.data.rule, undefined);
  assert.equal(b.data.rule, undefined);
  assert.equal(a.data.manual, false);
  assert.deepEqual(a.frames, []);
  assert.ok(
    publish({
      ...payload,
      expectedRev: 1,
      source: '()=>({controls:[{key:"w",label:"bad"}]})',
    }).error,
  );
  assert.equal(publish({ ...payload, expectedRev: 1, disabled: true }).rev, 2);
});
