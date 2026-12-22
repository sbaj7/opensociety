import {valley} from "./frontier.js";
import district from "./district.json" with { type: "json" };
import { indexLot } from "./simulation.js";
import { sandbox } from "./sandbox.js";
import wasm from "../node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm";
import { DurableObject } from "cloudflare:workers";
import { Room } from "./room.js";
import world from "../public/world.json" with { type: "json" };
let indexed = false;
export class WorldRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    if (!indexed) {
      district.forEach(indexLot);
      indexed = true;
    }
    ctx.blockConcurrencyWhile(async () => {
      this.room = new Room(
        (query, ...args) => ctx.storage.sql.exec(query, ...args).toArray(),
        await sandbox(wasm),
      );
      if(await ctx.storage.getAlarm()===null){
        this.room.civicTurn();
        await ctx.storage.setAlarm(this.room.society.data.nextTurn);
      }
    });
  }
  async alarm() {
    this.room.civicTurn();
    await this.ctx.storage.setAlarm(this.room.society.data.nextTurn);
  }
  fetch(req) {
    if (new URL(req.url).pathname !== "/play") return this.room.api(req);
    if (req.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response(null, { status: 426 });
    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    socket.addEventListener("message", (e) =>
      this.room.message(socket, e.data),
    );
    for (const event of ["close", "error"])
      socket.addEventListener(event, () => this.room.leave(socket));
    this.room.join(socket);
    return new Response(null, { status: 101, webSocket: client });
  }
}
// The valley has a separate SQLite namespace, alarm and live channel.
export class ValleyRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    ctx.blockConcurrencyWhile(async()=>{
      this.room=new Room((q,...args)=>ctx.storage.sql.exec(q,...args).toArray(),await sandbox(wasm),valley());
      this.room.broadcast=data=>{
        const message=JSON.stringify(data);
        for(const socket of ctx.getWebSockets())try{socket.send(message);}catch{}
      };
      if(await ctx.storage.getAlarm()===null){
        this.room.civicTurn();
        await ctx.storage.setAlarm(this.room.society.nextWake());
      }
    });
  }
  async alarm(){
    this.room.civicTurn();
    await this.ctx.storage.setAlarm(this.room.society.nextWake());
  }
  async fetch(req){
    if(new URL(req.url).pathname!=="/frontier/live"){
      const response=await this.room.api(req);
      if(req.method==="POST"&&response.ok&&new URL(req.url).pathname==="/frontier/society")
        await this.ctx.storage.setAlarm(this.room.society.nextWake());
      return response;
    }
    if(req.headers.get("Upgrade")?.toLowerCase()!=="websocket")return new Response(null,{status:426});
    const [client,socket]=Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(socket);
    return new Response(null,{status:101,webSocket:client});
  }
  webSocketMessage(){}
  webSocketClose(socket,code,reason){try{socket.close()}catch{}}
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.headers.has("Origin") && req.headers.get("Origin") !== u.origin)
      return new Response(null, { status: 403 });
    const frontier=u.pathname.startsWith("/frontier/");
    if (!frontier &&
      ![
        "/account","/credits","/works","/society",
        "/api",
        "/api/mcp",
        "/play",
        "/health",
        "/extensions",
        "/world",
      ].includes(u.pathname)
    )
      return new Response(null, { status: 404 });
    if (req.method === "POST" || u.pathname === "/play" || u.pathname === "/frontier/live") {
      const { success } = await env.LIMIT.limit({
        key: req.headers.get("cf-connecting-ip") || "local",
      });
      if (!success) return new Response(null, { status: 429 });
    }
    if(frontier)return env.VALLEYS.getByName("valley-01").fetch(req);
    return env.WORLDS.getByName(world.id).fetch(req);
  },
};
