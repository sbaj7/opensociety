import {valley} from "./src/frontier.js";
import { sandbox } from "./src/sandbox.js";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { extname } from "node:path";
import { WebSocketServer } from "ws";
import { Room } from "./src/room.js";
const db = new DatabaseSync(process.env.DB_PATH || "world.sqlite");
db.exec("PRAGMA journal_mode=WAL");
const room = new Room(
  (sql, ...args) => db.prepare(sql).all(...args),
  await sandbox(),
);
const valleyDB = new DatabaseSync(process.env.VALLEY_DB_PATH || (process.env.DB_PATH?process.env.DB_PATH+".valley.sqlite":"valley.sqlite"));
const valleyRoom=new Room((q,...a)=>valleyDB.prepare(q).all(...a),await sandbox(),valley());
valleyRoom.civicTurn();
setInterval(()=>valleyRoom.civicTurn(),1000).unref();
room.civicTurn();
setInterval(()=>room.civicTurn(),1000).unref();
const files = new Set(readdirSync("public")),
  types = {
    ".js": "text/javascript",
    ".html": "text/html",
    ".css": "text/css",
    ".json": "application/json",
  };
const originOk = (req) =>
  !req.headers.origin ||
  req.headers.origin === "http://" + req.headers.host ||
  req.headers.origin === "https://" + req.headers.host;
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (!originOk(req)) {
      res.writeHead(403).end();
      return;
    }
    const file = url.pathname==="/nyc"?"nyc.html":url.pathname.slice(1)||"index.html";
    if (files.has(file) || /^tiles\/-?\d+\/-?\d+\.json$/.test(file)) {
      res.setHeader("Content-Type", types[extname(file)] || "text/plain");
      res.end(readFileSync("public/" + file));
      return;
    }
    const response = await (url.pathname.startsWith("/frontier/")?valleyRoom:room).api(
      new Request(url, {
        method: req.method,
        headers: req.headers,
        ...(req.method === "POST" ? { body: req, duplex: "half" } : {}),
      }),
    );
    const headers=Object.fromEntries(response.headers);
    const cookies=response.headers.getSetCookie();
    if(cookies.length)headers["set-cookie"]=cookies;
    res.writeHead(response.status,headers);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(400).end();
  }
});
const ws = new WebSocketServer({ noServer: true, maxPayload: 128 });
server.on("upgrade", (req, socket, head) => {
  if(req.url==="/frontier/live"&&originOk(req))return ws.handleUpgrade(req,socket,head,s=>{
    valleyRoom.clients.set(s,{});
    s.on("close",()=>valleyRoom.clients.delete(s));
    s.on("error",()=>valleyRoom.clients.delete(s));
  });
  if (req.url !== "/play" || !originOk(req)) return socket.destroy();
  ws.handleUpgrade(req, socket, head, (s) => {
    s.on("message", (data) => room.message(s, data.toString()));
    s.on("close", () => room.leave(s));
    s.on("error", () => room.leave(s));
    room.join(s);
  });
});
server.listen(
  Number(process.env.PORT || 8080),
  process.env.HOST || "127.0.0.1",
  () => console.log("World ready on", server.address().port),
);
