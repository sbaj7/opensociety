import { createHash } from "node:crypto";
import { readFileSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { extname, join, basename } from "node:path";
import { spawnSync } from "node:child_process";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const utf = (b) => new TextDecoder("utf8", { fatal: true }).decode(b);
function check(ok, message) {
  if (!ok) throw Error(message);
}
function validate(data, ext) {
  if (ext === ".usda") {
    const s = utf(data);
    check(
      /^#usda 1\.0\s/.test(s) && !s.includes("@") && !s.includes("\0"),
      "Expected USDA 1.0 without external asset paths",
    );
    return "model/vnd.usda";
  }
  check(ext === ".glb", "Only .glb and .usda are supported");
  const u = (i) => data.readUInt32LE(i);
  check(
    data.length >= 20 &&
      u(0) === 0x46546c67 &&
      u(4) === 2 &&
      u(8) === data.length,
    "Expected GLB v2",
  );
  const end = 20 + u(12);
  check(
    u(16) === 0x4e4f534a && end <= data.length && end % 4 === 0,
    "Invalid JSON chunk",
  );
  const doc = JSON.parse(utf(data.subarray(20, end)));
  check(
    doc.asset?.version === "2.0" &&
      !doc.extensionsUsed?.length &&
      !doc.extensionsRequired?.length,
    "Only core glTF 2.0 is supported",
  );
  check(
    (doc.images ?? []).every(
      (i) =>
        i.uri === undefined &&
        Number.isInteger(i.bufferView) &&
        doc.bufferViews?.[i.bufferView],
    ),
    "Use embedded images",
  );
  const buffers = doc.buffers ?? [];
  if (buffers.length) {
    check(
      buffers.length === 1 && buffers[0].uri === undefined,
      "Use one embedded binary buffer",
    );
    const len = buffers[0].byteLength;
    check(
      end + 8 <= data.length &&
        u(end + 4) === 0x004e4942 &&
        Number.isSafeInteger(len) &&
        len > 0 &&
        u(end) === Math.ceil(len / 4) * 4 &&
        end + 8 + u(end) === data.length,
      "Invalid BIN chunk",
    );
  } else check(data.length === end, "Unexpected extra chunks");
  return "model/gltf-binary";
}
export function pack(out, paths) {
  check(paths.length > 0 && paths.length <= 128, "Provide 1–128 assets");
  const objects = new Map();
  function put(data, ext, type) {
    const hash = sha(data),
      key = "sha256/" + hash + ext,
      path = join(out, key);
    mkdirSync(join(out, "sha256"), { recursive: true });
    try {
      writeFileSync(path, data, { flag: "wx", mode: 0o444 });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      check(sha(readFileSync(path)) === hash, "Damaged existing object " + key);
    }
    const item = { key, sha256: hash, bytes: data.length, type };
    objects.set(key, item);
    return item;
  }
  const seen = new Set();
  const files = paths
    .map((path) => {
      const name = basename(path),
        ext = extname(path).toLowerCase(),
        stat = statSync(path);
      check(!seen.has(name), "Duplicate asset name " + name);
      seen.add(name);
      check(
        stat.isFile() && stat.size <= 64 * 1024 * 1024,
        "Expected ordinary file <=64 MiB",
      );
      const data = readFileSync(path);
      return { name, ...put(data, ext, validate(data, ext)) };
    })
    .sort((a, b) => (a.name < b.name ? -1 : 1));
  const manifest = put(
    Buffer.from(JSON.stringify({ version: 1, files }) + "\n"),
    ".json",
    "application/json",
  );
  return { manifest, objects: [...objects.values()] };
}
export function uploadArgs(out, item, bucket) {
  check(
    /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket),
    "Expected bucket name",
  );
  return [
    "s3api",
    "put-object",
    "--bucket",
    bucket,
    "--key",
    item.key,
    "--body",
    join(out, item.key),
    "--content-type",
    item.type,
    "--if-none-match",
    "*",
    "--checksum-sha256",
    Buffer.from(item.sha256, "hex").toString("base64"),
  ];
}
if (import.meta.main) {
  const [mode, out, ...args] = process.argv.slice(2);
  check(
    ["pack", "upload"].includes(mode) && out,
    "Usage: node assets/pack.mjs pack OUT FILE... | upload OUT BUCKET FILE...",
  );
  const bucket = mode === "upload" ? args.shift() : null;
  const { manifest, objects } = pack(out, args);
  if (mode === "upload")
    for (const item of objects) {
      const { error, status } = spawnSync(
        "aws",
        uploadArgs(out, item, bucket),
        { stdio: ["ignore", "ignore", "inherit"] },
      );
      if (error) throw error;
      check(status === 0, "Upload stopped at " + item.key);
    }
  console.log(JSON.stringify(manifest));
}
