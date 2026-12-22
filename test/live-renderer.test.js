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
