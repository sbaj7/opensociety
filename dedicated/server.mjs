import { createServer } from "node:http";
import { createSocket } from "node:dgram";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { once } from "node:events";
import { readdirSync, createReadStream } from "node:fs";
import { extname } from "node:path";
import { WebSocketServer, WebSocket } from "ws";
import { indexLot, lots } from "../src/simulation.js";
import { Room } from "../src/room.js";
import { sandbox } from "../src/sandbox.js";

const root = new URL("../public/", import.meta.url);
const files = new Set(
  readdirSync(root, { withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => f.name),
);
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".json": "application/json",
};
const originOK = (req) =>
  !req.headers.origin ||
  ["http://", "https://"].some(
    (prefix) => req.headers.origin === prefix + req.headers.host,
  );
const okAxis = (v) => v === 0 || v === 1 || v === -1;
// Bound work before JSON parsing, with a second per-session limit in Room.
function quota(limit) {
  let start = performance.now(),
    count = 0;
  return () => {
    const now = performance.now();
    if (now - start >= 1000) {
      start = now;
      count = 0;
    }
    return ++count <= limit;
  };
}
export async function start({
  host = "127.0.0.1",
  port = 8080,
  udpPort = port,
  dbPath = "world.sqlite",
  room,
  api,
} = {}) {
  let db;
  // A supplied room (PostGIS) owns its tile endpoint and collision index.
  const tiles = new Set();
  if (!room) {
    const { default: district } = await import("../src/district.json", {
      with: { type: "json" },
    });
    for (const lot of district) if (!lots.has(lot.id)) indexLot(lot);
    const directory = new URL("tiles/", root);
    for (const column of readdirSync(directory, { withFileTypes: true })) {
      if (!column.isDirectory() || !/^-?\d+$/.test(column.name)) continue;
      const path = new URL(column.name + "/", directory);
      for (const tile of readdirSync(path, { withFileTypes: true })) {
        if (tile.isFile() && /^-?\d+\.json$/.test(tile.name))
          tiles.add(`tiles/${column.name}/${tile.name}`);
      }
    }
    const vm = await sandbox();
    db = new DatabaseSync(dbPath);
    db.exec("PRAGMA journal_mode=WAL");
    room = new Room((sql, ...args) => db.prepare(sql).all(...args), vm);
  }
  const datagrams = createSocket("udp4"),
    sessions = new Map(),
    ws = new WebSocketServer({
      noServer: true,
      maxPayload: 128,
      perMessageDeflate: false,
    });
  const allowPacket = quota(4000),
    allowWrite = quota(30),
    allowJoin = quota(64);
  let stopping = false;
  datagrams.on("message", (buffer, peer) => {
    if (stopping || buffer.length > 192 || !allowPacket()) return;
    let data;
    try {
      data = JSON.parse(buffer);
    } catch {
      return;
    }
    const session = sessions.get(data?.token);
    if (
      !session ||
      session.socket.readyState !== WebSocket.OPEN ||
      !session.allow()
    )
      return;
    const { seq, gas, turn, brake } = data;
    if (
      !Number.isSafeInteger(seq) ||
      seq <= session.seq ||
      !okAxis(gas) ||
      !okAxis(turn) ||
      typeof brake !== "boolean"
    )
      return;
    // First valid datagram fixes the input endpoint until the reliable session ends.
    const from = peer.address + ":" + peer.port;
    if (session.endpoint && session.endpoint !== from) return;
    session.endpoint = from;
    session.seq = seq;
    room.message(session.channel, JSON.stringify({ gas, turn, brake }));
  });
  const http = createServer(
    { requestTimeout: 15000, headersTimeout: 10000, maxHeaderSize: 8192 },
    async (req, res) => {
      try {
        if (stopping) return res.writeHead(503).end();
        if (!originOK(req)) return res.writeHead(403).end();
        if (!["GET", "POST", "HEAD"].includes(req.method))
          return res.writeHead(405).end();
        if (req.method === "POST" && !allowWrite())
          return res.writeHead(429).end();
        const url = new URL(req.url, "http://localhost");
        const file = url.pathname.slice(1) || "index.html";
        if ((files.has(file) || tiles.has(file)) && req.method !== "POST") {
          res.setHeader("content-type", types[extname(file)] || "text/plain");
          if (req.method === "HEAD") return res.end();
          createReadStream(new URL(file, root))
            .on("error", () => res.destroy())
            .pipe(res);
          return;
        }
        const request = new Request(url, {
          method: req.method,
          headers: req.headers,
          ...(req.method === "POST" ? { body: req, duplex: "half" } : {}),
        });
        const response =
          (await api?.(request, room)) ?? (await room.api(request));
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch {
        if (!res.headersSent) res.writeHead(400);
        res.end();
      }
    },
  );
  http.maxConnections = 128;
  http.on("upgrade", (req, sock, head) => {
    if (
      stopping ||
      req.url !== "/play" ||
      !originOK(req) ||
      sessions.size >= 32 ||
      !allowJoin()
    )
      return sock.destroy();
    ws.handleUpgrade(req, sock, head, (socket) => {
      const token = randomBytes(24).toString("base64url");
      let joined = false;
      function detach() {
        if (!sessions.delete(token)) return;
        room.leave(channel);
      }
      const channel = {
        get bufferedAmount() {
          return socket.bufferedAmount;
        },
        send(text) {
          if (!joined) {
            text = JSON.stringify({
              ...JSON.parse(text),
              udp: { port: datagrams.address().port, token },
            });
            joined = true;
          }
          if (socket.readyState === WebSocket.OPEN) socket.send(text);
        },
        close: (code, reason) => socket.close(code, reason),
      };
      sessions.set(token, { channel, socket, seq: 0, allow: quota(100) });
      socket.on("message", (buffer, binary) => {
        if (binary) return socket.close(1003);
        if (!stopping) room.message(channel, buffer.toString());
      });
      socket.once("close", detach);
      socket.on("error", () => {
        detach();
        socket.terminate();
      });
      room.join(channel);
    });
  });
  try {
    datagrams.bind(udpPort, host);
    await once(datagrams, "listening");
    datagrams.on("error", (err) => console.warn("UDP error:", err.code));
    http.listen(port, host);
    await once(http, "listening");
  } catch (err) {
    try {
      datagrams.close();
    } catch {}
    db?.close();
    throw err;
  }
  async function close() {
    if (stopping) return;
    stopping = true;
    const done = once(http, "close");
    http.close();
    for (const { socket } of sessions.values()) socket.terminate();
    const drained = once(ws, "close");
    ws.close();
    const quiet = once(datagrams, "close");
    datagrams.close();
    http.closeAllConnections();
    await Promise.all([done, drained, quiet]);
    db?.close();
  }
  return {
    port: http.address().port,
    udpPort: datagrams.address().port,
    room,
    close,
  };
}
if (import.meta.main) {
  const server = await start({
    host: process.env.HOST,
    port: Number(process.env.PORT ?? 8080),
    udpPort: process.env.UDP_PORT ? Number(process.env.UDP_PORT) : undefined,
    dbPath: process.env.DB_PATH,
  });
  console.log("Listening on TCP", server.port, "and UDP", server.udpPort);
  for (const sig of ["SIGINT", "SIGTERM"])
    process.once(sig, () => server.close());
}
