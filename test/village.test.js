import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import district from "../src/district.json" with { type: "json" };
import world from "../public/world.json" with { type: "json" };
import {indexLot, lots, advance, spawn} from "../src/simulation.js";

test("Broadway continues south across the old map edge with matching server geometry", () => {
  assert.ok(world.coverage[3] >= 1999);
  district.forEach(indexLot);
  const seen = new Set();
  for (let i = -4; i <= 4; i++) for (let j = 4; j <= 7; j++) {
    const tile = JSON.parse(readFileSync(new URL(`../public/tiles/${i}/${j}.json`, import.meta.url)));
    assert.equal(new Set(tile.lots.map(l => l.id)).size, tile.lots.length);
    for (const lot of tile.lots) {
      assert.deepEqual(lots.get(lot.id), lot);
      seen.add(lot.id);
    }
  }
  assert.ok(seen.size > 2500);
  const car = {...spawn(), x:-162.33, z:1091.16, heading:Math.atan2(405.41,-630.13)};
  const edits = new Map();
  for (let j=0; j<1200 && car.z<1719; j++) advance(car,[1,0,false],edits);
  assert.ok(car.z>=1719 && Math.abs(car.x+567.74)<3);
});
