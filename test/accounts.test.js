import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createHash,generateKeyPairSync,randomBytes,sign} from "node:crypto";
import {isoCBOR} from "@simplewebauthn/server/helpers";
import {Accounts} from "../src/accounts.js";

const origin="https://opensociety.opencivilization.workers.dev";
const req=(cookie="",method="POST",headers={})=>new Request(origin+"/account",{method,headers:{origin,cookie,...headers}});
const cookie=r=>r.headers.getSetCookie()[0].split(";")[0];
function setup(t){
  const db=new DatabaseSync(":memory:");
  t.after(()=>db.close());
  const sql=(q,...p)=>db.prepare(q).all(...p);
  return new Accounts(sql);
}

// A test-only authenticator using the platform signer with an ephemeral key.
function authenticator(){
  const {publicKey, privateKey}=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const {x,y}=publicKey.export({format:"jwk"});
  const cose=isoCBOR.encode(new Map([[1,2],[3,-7],[-1,1],
    [-2,new Uint8Array(Buffer.from(x,"base64url"))],[-3,new Uint8Array(Buffer.from(y,"base64url"))]]));
  const id=randomBytes(32);
  const enc=b=>Buffer.from(b).toString("base64url");
  const hash=b=>createHash("sha256").update(b).digest();
  return (challenge,register)=>{
    const data=Buffer.from(JSON.stringify({type:register?"webauthn.create":"webauthn.get",origin,challenge}));
    const auth=Buffer.concat([hash(new URL(origin).hostname),Buffer.from([register?69:5,0,0,0,register?0:1])]);
    const response={clientDataJSON:enc(data)};
    if(register){
      const authData=Buffer.concat([auth,Buffer.alloc(16),Buffer.from([0,id.length]),id,cose]);
      response.attestationObject=enc(isoCBOR.encode(new Map([
        ["fmt","none"],["attStmt",new Map()],["authData",new Uint8Array(authData)]])));
    }else{
      response.authenticatorData=enc(auth);
      response.signature=enc(sign("sha256",Buffer.concat([auth,hash(data)]),privateKey));
    }
    return {id:enc(id),rawId:enc(id),type:"public-key",response,clientExtensionResults:{}};
  };
}
test("passkey registration, logout, login and agent key rotation",async t=>{
  const a=setup(t), device=authenticator(), handle="orchard";
  async function attempt(action){
    const response=await a.api(req(),{action,handle});
    const options=await response.json();
    const credential=device(options.challenge,action==="register");
    return a.api(req(cookie(response)),{action:"verify",credential});
  }
  const registration=await attempt("register");
  assert.deepEqual(await registration.json(),{handle});
  assert.match(registration.headers.getSetCookie()[0],/^__Host-os_session=.*HttpOnly.*SameSite=Strict.*Secure/);
  assert.equal((await a.api(req(),{action:"register",handle})).status,409);
  const session=req(cookie(registration));
  assert.equal(await a.identify(session),handle);
  await a.api(session,{action:"logout"});
  assert.equal(await a.identify(session),null);
  const login=await attempt("login");
  assert.deepEqual(await login.json(),{handle});
  const browser=req(cookie(login));
  async function issue(){
    const {token}=await (await a.api(browser,{action:"token"})).json();
    return req("","GET",{authorization:"Bearer "+token});
  }
  const first=await issue();
  assert.equal(await a.identify(first),handle);
  const second=await issue();
  assert.equal(await a.identify(first),null);
  assert.equal(await a.identify(second),handle);
  await a.api(browser,{action:"revoke"});
  assert.equal(await a.identify(second),null);
});
test("origin, handle format and single-use challenge",async t=>{
  const a=setup(t), start={action:"register",handle:"res-01"};
  assert.equal((await a.api(req("","POST",{origin:"https://example.com"}),start)).status,403);
  assert.equal((await a.api(req(),{...start,handle:"LOUD"})).status,400);
  assert.equal((await a.api(req(),{action:"token"})).status,401);
  const response=await a.api(req(),start);
  const options=await response.json(), device=authenticator();
  assert.equal(options.rp.id,new URL(origin).hostname);
  const verify=credential=>a.api(req(cookie(response)),{action:"verify",credential});
  assert.equal((await verify(device("wrong",true))).status,401);
  assert.equal((await verify(device(options.challenge,true))).status,401);
  assert.deepEqual(await (await a.api(req("","GET"))).json(),{handle:null});
});
