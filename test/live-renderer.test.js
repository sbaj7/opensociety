import { test } from "node:test";
import assert from "node:assert/strict";
import { rendererUpdater } from "../public/vehicle-live.js";

test("one missing model cannot block other live changes and retries use a new URL", async () => {
  const active = { coupe: "original", fleet: "original" };
  const updates = [],
    urls = [];
  const handlers = new Map(
    Object.keys(active).map((k) => [k, (mod) => updates.push(mod)]),
  );
  const sync = rendererUpdater(
    active,
    handlers,
    async (url) => {
      urls.push(url);
      if (url.includes("coupe") && !url.includes("?"))
        throw Error("404 during rollout");
      return url;
    },
    () => {},
  );
  const manifest = { coupe: "1234567890abcdef", fleet: "0000000000000001" };
  await sync(manifest);
  assert.equal(active.coupe, "original");
  assert.equal(active.fleet, "./fleet.0000000000000001.js");
  await sync(manifest);
  assert.match(active.coupe, /^\.\/coupe\.1234567890abcdef\.js\?retry=1$/);
  await sync(manifest);
  assert.equal(urls.length, 3);
  assert.equal(updates.length, 2);
});

test("bad renderer and unsafe manifest values keep the current game running", async () => {
  const active = { coupe: 1, fleet: 2 };
  const calls = [];
  const sync = rendererUpdater(
    active,
    new Map([
      [
        "coupe",
        () => {
          throw Error("invalid");
        },
      ],
      ["fleet", () => {}],
    ]),
    async (url) => calls.push(url),
    () => {},
  );
  await sync({
    coupe: "abcdefabcdef1234",
    fleet: "../../not-allowed",
    other: "abcdefabcdef1234",
  });
  assert.deepEqual(active, { coupe: 1, fleet: 2 });
  assert.deepEqual(calls, ["./coupe.abcdefabcdef1234.js"]);
});
test("a new revision bypasses backoff for a broken asset", async () => {
  const active = { fleet: 0 };
  let requests = 0;
  const sync = rendererUpdater(
    active,
    new Map([["fleet", () => {}]]),
    async () => {
      if (++requests < 3) throw Error("missing");
      return "new";
    },
    () => {},
  );
  for (let n = 0; n < 5; n++) await sync({ fleet: "0000000000000001" });
  assert.equal(requests, 2);
  await sync({ fleet: "0000000000000002" });
  assert.equal(active.fleet, "new");
});

test("two running scenes can swap vans, buses and stop lights without losing other objects", async () => {
  const { liveHeavy } = await import("../public/vehicle-live.js");
  const { Scene, Group } = await import("../public/three.module.min.js");
  const mod = await import("../public/vehicles.js");
  const clients = [0, 1].map(() => {
    const scene = new Scene(),
      player = new Group(),
      handlers = new Map();
    scene.add(player);
    const pool = liveHeavy(scene, (name, apply) => handlers.set(name, apply));
    const draw = () => {
      pool.begin();
      pool.add("van", 0, 0, 0, 0, 0, true);
      pool.add("bus", 0, 0, 15, 0);
      pool.add("car", 0, 0, 25, 0, 0, true);
      pool.finish();
      assert.equal(scene.children.length, 2);
      assert.equal(scene.children[0], player);
      assert.equal(scene.children[1].children.filter((m) => m.count).length, 7);
    };
    draw();
    const old = scene.children[1];
    let disposed = 0;
    old.children.forEach((m) =>
      m.geometry.addEventListener("dispose", () => disposed++),
    );
    const sync = rendererUpdater(
      { vehicles: mod },
      handlers,
      async (url) =>
        url.includes("1111111111111111") ? { heavy: () => ({}) } : mod,
      () => {},
    );
    return async () => {
      await sync({ vehicles: "1111111111111111" });
      assert.equal(scene.children[1], old);
      draw();
      await sync({ vehicles: "2222222222222222" });
      assert.notEqual(scene.children[1], old);
      assert.equal(disposed, old.children.length);
      draw();
    };
  });
  await Promise.all(clients.map((run) => run()));
});
