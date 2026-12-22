import {
  generateRegistrationOptions, generateAuthenticationOptions,
  verifyRegistrationResponse, verifyAuthenticationResponse,
} from "@simplewebauthn/server";

const production = "https://opensociety.opencivilization.workers.dev";
const challengeLife = 300, sessionLife = 7 * 86400;
const encode = bytes => btoa(String.fromCharCode(...bytes))
  .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const hash = async key => encode(new Uint8Array(await crypto.subtle.digest(
  "SHA-256", new TextEncoder().encode(key),
)));
const valid = key => typeof key === "string" && /^[A-Za-z0-9_-]{43}$/.test(key);

function context(req) {
  const { origin, hostname, protocol } = new URL(req.url);
  if (origin !== production &&
      !(["localhost", "127.0.0.1"].includes(hostname) && ["http:", "https:"].includes(protocol))) return null;
  if (req.headers.has("origin") && req.headers.get("origin") !== origin) return null;
  const secure = protocol === "https:";
  const prefix = (secure ? "__Host-" : "") + (new URL(req.url).pathname.startsWith("/frontier/")?"valley_":"os_");
  const cookies = (req.headers.get("cookie") || "").split(/;\s*/);
  return {
    origin, hostname,
    read: name => cookies.find(c => c.startsWith(prefix + name + "="))?.split("=")[1],
    write: (name, value, age) =>
      prefix + name + "=" + value + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + age +
      (secure ? "; Secure" : ""),
  };
}

function reply(body, status = 200, cookies = []) {
  const headers = new Headers({ "cache-control": "no-store" });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return Response.json(body, { status, headers });
}
const bad = (error, status = 400) => reply({error}, status);

export class Accounts {
  constructor(sql) {
    this.sql = sql;
    sql("CREATE TABLE IF NOT EXISTS accounts(handle TEXT PRIMARY KEY, credential TEXT UNIQUE NOT NULL, publicKey TEXT NOT NULL, counter INTEGER NOT NULL, agentKey TEXT UNIQUE)");
    sql("CREATE TABLE IF NOT EXISTS passkey_pending(id TEXT PRIMARY KEY, handle TEXT, action TEXT, challenge TEXT, origin TEXT, expires INTEGER)");
    sql("CREATE TABLE IF NOT EXISTS passkey_sessions(id TEXT PRIMARY KEY, handle TEXT, origin TEXT, expires INTEGER)");
    for (const table of ["passkey_pending", "passkey_sessions"])
      sql("CREATE INDEX IF NOT EXISTS "+table+"_expiry ON "+table+"(expires)");
  }

  async session(ctx) {
    const key = ctx.read("session");
    if (!valid(key)) return null;
    return this.sql("SELECT id,handle FROM passkey_sessions WHERE id=? AND origin=? AND expires>?",
      await hash(key),ctx.origin,Date.now())[0] || null;
  }

  async identify(req) {
    const ctx = context(req);
    if (!ctx) return null;
    if (req.headers.has("authorization")) {
      const key = /^Bearer (os_[\w-]{43})$/i.exec(req.headers.get("authorization"))?.[1];
      if (!key) return null;
      return this.sql("SELECT handle FROM accounts WHERE agentKey=?",await hash(key))[0]?.handle ?? null;
    }
    return (await this.session(ctx))?.handle ?? null;
  }

  async api(req, body) {
    const ctx = context(req);
    if (!ctx) return bad("Invalid origin",403);
    if (req.method === "GET") return reply({handle:await this.identify(req)});
    if (req.method !== "POST") return bad("Unsupported method",405);
    if (req.headers.get("origin") !== ctx.origin || req.headers.has("authorization"))
      return bad("Use the same-origin browser session",403);
    const { action,handle } = body || {};
    if (action === "register" || action === "login") {
      if (typeof handle !== "string" || !/^[a-z][a-z0-9_-]{2,23}$/.test(handle))
        return bad("Use 3–24 lowercase letters, digits, _ or - starting with a letter.");
      const account = this.sql("SELECT credential FROM accounts WHERE handle=?",handle)[0];
      if (action === "register" && account) return bad("Handle taken",409);
      if (action === "login" && !account) return bad("Unknown handle",404);
      const options = account ? await generateAuthenticationOptions({
        rpID:ctx.hostname,userVerification:"required",allowCredentials:[{id:account.credential}],
      }) : await generateRegistrationOptions({
        rpID:ctx.hostname,rpName:"opensociety",userName:handle,
        authenticatorSelection:{residentKey:"required",userVerification:"required"},
      });
      const key = random(), id = await hash(key);
      const old = ctx.read("challenge");
      if (valid(old)) this.sql("DELETE FROM passkey_pending WHERE id=?",await hash(old));
      this.sql("DELETE FROM passkey_pending WHERE expires<=?",Date.now());
      this.sql("DELETE FROM passkey_sessions WHERE expires<=?",Date.now());
      this.sql("INSERT INTO passkey_pending VALUES(?,?,?,?,?,?)",
        id,handle,action,options.challenge,ctx.origin,Date.now()+challengeLife*1000);
      return reply(options,200,[ctx.write("challenge",key,challengeLife)]);
    }
    if (action === "verify") return this.verify(ctx,body.credential);
    const session = await this.session(ctx);
    if (action === "logout") {
      if (session) this.sql("DELETE FROM passkey_sessions WHERE id=?",session.id);
      const pending = ctx.read("challenge");
      if (valid(pending)) this.sql("DELETE FROM passkey_pending WHERE id=?",await hash(pending));
      return reply({handle:null},200,[ctx.write("session","",0),ctx.write("challenge","",0)]);
    }
    if (!session) return bad("Sign in first",401);
    if (action === "token" || action === "revoke") {
      const token = action === "token" ? "os_"+random() : null;
      const digest = token && await hash(token);
      const changed = this.sql("UPDATE accounts SET agentKey=? WHERE handle=? AND EXISTS (SELECT 1 FROM passkey_sessions WHERE id=? AND expires>?) RETURNING handle",
        digest,session.handle,session.id,Date.now());
      if (!changed.length) return bad("Sign in first",401);
      return reply(token ? {token} : {revoked:true});
    }
    return bad("Unknown action");
  }

  async verify(ctx,response) {
    const key = ctx.read("challenge");
    if (!valid(key)) return bad("Start a new passkey request",401);
    // Consume before verification so concurrent requests cannot reuse a challenge.
    const pending = this.sql("DELETE FROM passkey_pending WHERE id=? AND origin=? AND expires>? RETURNING *",
      await hash(key),ctx.origin,Date.now())[0];
    if (!pending) return bad("Start a new passkey request",401);
    const {handle,action,challenge} = pending;
    const options = {response,expectedOrigin:ctx.origin,expectedRPID:ctx.hostname,
      expectedChallenge:challenge,requireUserVerification:true};
    try {
      if (action === "register") {
        const result = await verifyRegistrationResponse(options);
        if (!result.verified) return bad("Registration failed",401);
        const {id,publicKey,counter} = result.registrationInfo.credential;
        const added = this.sql("INSERT OR IGNORE INTO accounts(handle,credential,publicKey,counter) VALUES(?,?,?,?) RETURNING handle",
          handle,id,btoa(String.fromCharCode(...publicKey)),counter);
        if (!added.length) return bad("Handle or credential taken",409);
      } else {
        const account = this.sql("SELECT * FROM accounts WHERE handle=?",handle)[0];
        if (account?.credential !== response?.id) return bad("Wrong passkey",401);
        const result = await verifyAuthenticationResponse({...options,credential:{
          id:account.credential,publicKey:Uint8Array.from(atob(account.publicKey),c=>c.charCodeAt(0)),counter:account.counter,
        }});
        if (!result.verified) return bad("Login failed",401);
        const updated = this.sql("UPDATE accounts SET counter=? WHERE handle=? AND counter=? RETURNING handle",
          result.authenticationInfo.newCounter,handle,account.counter);
        if (!updated.length) return bad("Retry login",409);
      }
    } catch {
      return bad("Passkey verification failed",401);
    }
    const old = await this.session(ctx);
    const fresh = random(), id = await hash(fresh);
    if (old) this.sql("DELETE FROM passkey_sessions WHERE id=?",old.id);
    this.sql("INSERT INTO passkey_sessions VALUES(?,?,?,?)",id,handle,ctx.origin,Date.now()+sessionLife*1000);
    return reply({handle},200,[ctx.write("session",fresh,sessionLife),ctx.write("challenge","",0)]);
  }
}
