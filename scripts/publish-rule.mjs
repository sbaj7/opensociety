// node scripts/publish-rule.mjs <origin> <definition.json> [--watch]
// Example: node scripts/publish-rule.mjs http://127.0.0.1:8080 ./relay.json --watch
// Supply rule:true, id, name, x, z, expectedRev and either source or
// sourceFile (a UTF-8 JS expression under the JSON file's directory).
// The first publish uses expectedRev. Watch mode pins the ID and source path,
// then uses only verified revisions, without writing to the input files.
// Source is read as text, never imported or evaluated by this process.
import { readFileSync, realpathSync, statSync } from "node:fs";
import { resolve, dirname, isAbsolute, relative, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

function check(ok, message) {
  if (!ok) throw Error(message);
}
function read(path) {
  const file = statSync(path);
  check(
    file.isFile() && file.size <= 65536,
    "Expected a regular file no larger than 64 KiB",
  );
  return new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(path));
}

async function main() {
  const args = process.argv.slice(2);
  const watch = args.at(-1) === "--watch";
  if (watch) args.pop();
  check(
    args.length === 2,
    "Usage: node scripts/publish-rule.mjs <origin> <definition.json> [--watch]",
  );
  const url = new URL(args[0]);
  check(
    ["http:", "https:"].includes(url.protocol) &&
      url.pathname === "/" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash,
    "Supply HTTP(S) origin only",
  );
  const file = realpathSync(args[1]),
    root = dirname(file);
  function snapshot() {
    const definition = JSON.parse(read(file));
    const { sourceFile, ...rule } = definition;
    check(
      rule.rule === true &&
        typeof rule.id === "string" &&
        /^[a-z][a-z0-9-]{0,39}$/.test(rule.id),
      "Expected rule:true and a valid id",
    );
    check(
      Number.isSafeInteger(rule.expectedRev) && rule.expectedRev >= 0,
      "expectedRev must be a nonnegative integer",
    );
    let path = file;
    if (sourceFile !== undefined) {
      check(
        !("source" in rule) &&
          typeof sourceFile === "string" &&
          !isAbsolute(sourceFile),
        "Use only source or a relative sourceFile",
      );
      path = realpathSync(resolve(root, sourceFile));
      const local = relative(root, path);
      check(
        !isAbsolute(local) && local.split(sep)[0] !== ".." && path !== file,
        "sourceFile must be under the definition directory",
      );
      rule.source = read(path);
    }
    check(
      typeof rule.source === "string" &&
        rule.source.trim().length &&
        rule.source.length <= 12288,
      "Expected nonempty source up to 12288 characters",
    );
    return { path, rule };
  }
  async function request(path, body) {
    const response = await fetch(new URL(path, url), {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      ...(body
        ? {
            method: "POST",
            headers: { "content-type": "application/json" },
            body,
          }
        : {}),
    });
    const data = await response.json();
    if (response.status === 409)
      throw Error(
        "Revision conflict. Read current revision " +
          data.current +
          " and explicitly reconcile before restarting.",
      );
    check(
      response.ok,
      "HTTP " + response.status + " " + (data.error || "request failed"),
    );
    return data;
  }
  const initial = snapshot(),
    id = initial.rule.id;
  let revision = initial.rule.expectedRev;
  async function publish(rule) {
    const body = JSON.stringify({ ...rule, expectedRev: revision });
    check(
      Buffer.byteLength(body) <= 16384,
      "Encoded definition exceeds 16 KiB",
    );
    const health = await request("/health");
    check(
      health.rulesVersion === 1,
      "Refusing to publish to a server without rulesVersion 1",
    );
    const ack = await request("/world", body);
    check(
      ack.id === id && Number.isSafeInteger(ack.rev) && ack.rev > revision,
      "Invalid publication acknowledgment",
    );
    const [latest] = await request("/world?id=" + encodeURIComponent(id));
    check(
      latest?.id === id &&
        latest.rev === ack.rev &&
        latest.source === rule.source,
      "Verification failed or newer revision published. Inspect history before retrying.",
    );
    revision = ack.rev;
    console.log(
      JSON.stringify({ origin: url.origin, id, rev: revision, verified: true }),
    );
  }
  await publish(initial.rule);
  if (!watch) return;
  // Poll complete snapshots to support editors that atomically replace files.
  // A serial loop coalesces writes made while the network request is in flight.
  let last = JSON.stringify(initial.rule),
    pending = "",
    warning = "";
  for (;;) {
    await sleep(180);
    let next;
    try {
      next = snapshot();
    } catch (err) {
      pending = "";
      if (warning !== err.message)
        console.error("Waiting for valid input:", err.message);
      warning = err.message;
      continue;
    }
    warning = "";
    check(
      next.rule.id === id && next.path === initial.path,
      "ID or source path changed. Start a new publisher.",
    );
    const content = JSON.stringify(next.rule);
    if (content === last || content !== pending) {
      pending = content;
      continue;
    }
    await publish(next.rule);
    last = content;
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
