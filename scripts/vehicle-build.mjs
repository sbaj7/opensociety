// Only reviewed, same-origin renderer modules are reloadable.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const names = ["coupe", "fleet", "reflections"];
const manifest = Object.fromEntries(
  names.map((name) => [
    name,
    createHash("sha256")
      .update(readFileSync("public/" + name + ".js"))
      .digest("hex")
      .slice(0, 16),
  ]),
);
writeFileSync("public/vehicles.json", JSON.stringify(manifest) + "\n");
