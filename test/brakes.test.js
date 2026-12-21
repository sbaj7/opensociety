import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { Room } from "../src/room.js";
import { catalog, brakeLights } from "../public/catalog.js";
import * as T from "../public/three.module.min.js";
test("shared design has independent brake lamps", () => {
  globalThis.document = { querySelector: () => null };
  try {
    const car = new T.Group(),
      other = new T.Group(),
      models = catalog(car, () => {});
    const parts = [
      {
        shape: "box",
        at: [0, 1, 2],
        size: [1, 0.2, 0.2],
        color: "#ff223e",
        brakeLight: true,
      },
    ];
    models.register({ id: "test", rev: 1, parts });
    for (const m of [car, other]) models.display(m, "test");
    const off = car.children[0].material;
    brakeLights(car, true);
    assert.equal(other.children[0].material, off);
    assert.ok(
      car.children[0].material.emissiveIntensity > off.emissiveIntensity,
    );
    brakeLights(car, false);
    assert.equal(car.children[0].material, off);
  } finally {
    delete globalThis.document;
  }
});
test("a second player sees braking but not coasting", () => {
  const db = new DatabaseSync(":memory:"),
    room = new Room((q, ...p) => db.prepare(q).all(...p));
  const a = { send() {} },
    b = {
      send(raw) {
        this.players = JSON.parse(raw).players;
      },
    };
  room.join(a);
  room.join(b);
  try {
    for (const [gas, brake, expected] of [
      [1, false, false],
      [1, false, false],
      [0, false, false],
      [-1, false, true],
      [0, true, true],
      [0, false, false],
    ]) {
      room.message(a, JSON.stringify({ gas, turn: 0, brake }));
      room.tick();
      assert.deepEqual(
        b.players.map((p) => p.braking),
        [expected, false],
      );
    }
  } finally {
    room.leave(a);
    room.leave(b);
    db.close();
  }
});
