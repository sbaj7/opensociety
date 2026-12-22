import test from "node:test";
import assert from "node:assert/strict";
import { districtName } from "../public/areas.js";
import world from "../public/world.json" with { type: "json" };

test("the spawn remains Flatiron and Seventh Ave leads into Times Square", () => {
  assert.equal(districtName(...world.spawn), "FLATIRON DISTRICT");
  assert.equal(districtName(91, -1370), "MIDTOWN");
  assert.equal(districtName(257.6, -1670.71), "TIMES SQUARE");
  assert.equal(districtName(376.81, -1885.87), "TIMES SQUARE");
  assert.equal(districtName(0, -1860), "HELL'S KITCHEN");
});

test("neighborhood boundaries follow the city grid in east/south meters", () => {
  for (const [x, z, name] of [
    [-550, -200, "CHELSEA"], [600, 30, "GRAMERCY"],
    [800, 120, "KIPS BAY"], [950, -800, "MURRAY HILL"],
    [390, -390, "NOMAD"], [0, 1000, "EAST VILLAGE"],
    [-800, 900, "GREENWICH VILLAGE"], [-93, 566, "UNION SQUARE"],
    [Infinity, 1, "MANHATTAN"], [5000, 4000, "MANHATTAN"],
  ]) assert.equal(districtName(x, z), name, name);
});
