import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import district from "../src/district.json" with { type: "json" };
import world from "../public/world.json" with { type: "json" };
import {indexLot, lots, advance, spawn} from "../src/simulation.js";

test("Midtown streams the same footprints used for multiplayer collisions", () => {
  assert.ok(world.coverage[1] <= -2443);
  for(const lot of district) {
    assert.ok(!lots.has(lot.id));
    indexLot(lot);
  }
  const seen = new Set();
  for(let x=-4;x<=4;x++) for(let z=-10;z<=-5;z++){
    const tile = JSON.parse(readFileSync(new URL(`../public/tiles/${x}/${z}.json`,import.meta.url)));
    assert.equal(new Set(tile.lots.map(l=>l.id)).size,tile.lots.length);
    for(const l of tile.lots) {
      assert.deepEqual(lots.get(l.id),l);
      if(z < -6) seen.add(l.id);
    }
  }
  assert.ok(seen.size>1000);
  // Follow Seventh Avenue across the former boundary and past 42nd Street.
  const car = {...spawn(),x:63.79,z:-1321.95,heading:-Math.atan2(272.71,493.52)};
  const edits = new Map();
  for(let n=0;n<1000 && car.z>-1815;n++) advance(car,[1,0,false],edits);
  assert.ok(car.z<=-1815 && Math.abs(car.x-336.5)<3);
});
