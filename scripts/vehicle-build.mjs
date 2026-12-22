// Only reviewed, same-origin renderer modules are reloadable.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const names = ["coupe", "fleet", "reflections", "walkers", "vehicles", "plaza-kiosks", "plaza-garden"];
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
// Immutable paths prevent a cached response being mistaken for a new model.
for(const [name,hash] of Object.entries(manifest)) {
 writeFileSync('public/'+name+'.'+hash+'.js',readFileSync('public/'+name+'.js'));
}
