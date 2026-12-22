// Account credentials stay in the platform authenticator. Agent keys are
// held only until copied, the panel closes, or the 60-second timer fires.
const validHandle = /^[a-z][a-z0-9_-]{2,23}$/;
function el(tag,text="") {
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}
async function requestAccount(prefix,action,fields={},signal) {
  const options={cache:"no-store",credentials:"same-origin",redirect:"error",signal};
  if(action) Object.assign(options,{
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,...fields})
  });
  const response=await fetch(prefix+"/account",options);
  if(!response.ok) {
    const message=response.status===409 ? "That handle is already taken." :
      response.status===429 ? "Too many attempts. Try again later." :
      response.status===401 ? "Sign in again to continue." :
      action==="login" ? "Check the handle and try again." : "Account unavailable. Try again.";
    throw new Error(message,{cause:response.status});
  }
  return response.status===204 ? {} : response.json();
}

export function accountUI(refresh,prefix="") {
  const api=(...args)=>requestAccount(prefix,...args);
  const root=el("div"), toggle=el("button","Account · Passkey"), panel=el("div");
  const controls=el("div"), note=el("div");
  root.style.marginBottom="8px";
  panel.style.cssText="max-height:36dvh;overflow:auto;padding:6px 0;line-height:1.45;font-size:13px";
  controls.style.cssText="display:grid;gap:7px";
  note.setAttribute("role","status");
  note.style.color="var(--mint)";
  panel.append(controls,note);
  root.append(toggle,panel);
  toggle.type="button";
  toggle.setAttribute("aria-expanded","false");
  panel.hidden=true;
  let lifetime, secret, timer, busy=false;

  function clearKey() {
    secret=undefined;
    clearTimeout(timer);
  }
  function close() {
    lifetime?.abort();
    clearKey();
    busy=false;
    panel.hidden=true;
    controls.replaceChildren();
    note.textContent="";
    toggle.setAttribute("aria-expanded","false");
  }
  function message(text,error=false) {
    note.style.color=error?"#ffab90":"var(--mint)";
    note.textContent=text;
    note.scrollIntoView({block:"nearest"});
  }
  async function run(task) {
    if(busy)return;
    const {signal}=lifetime;
    busy=true;
    controls.inert=true;
    message("Working…");
    try {
      await task(signal);
    } catch(error) {
      if(signal.aborted)return;
      if(error.cause===401) signedOut();
      message(Number.isInteger(error.cause) ? error.message :
        error.name==="NotAllowedError" ? "Permission declined or timed out. Try again." :
        error.name==="InvalidStateError" ? "This passkey already exists. Try signing in." :
        "Couldn’t finish. Check your connection and try again.",true);
    } finally {
      if(!signal.aborted){
        busy=false;
        controls.inert=false;
      }
    }
  }
  function button(text,task) {
    const b=el("button",text);
    b.type="button";
    b.onclick=()=>run(task);
    b.style.cssText="font-size:13px;padding:6px;min-width:0";
    return b;
  }
  function pair(...items) {
    const row=el("div");
    row.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:6px";
    row.append(...items);
    return row;
  }
  function signedOut(){
    clearKey();
    toggle.textContent="Account · Passkey";
    const input=el("input");
    input.placeholder="Public handle";
    input.setAttribute("aria-label","Public handle");
    input.autocomplete="username";
    input.autocapitalize="none";
    input.spellcheck=false;
    input.maxLength=24;
    input.style.cssText="box-sizing:border-box;width:100%;font-size:16px;padding:10px;border:1px solid var(--edge);background:#0a1018;color:white;border-radius:8px;user-select:text";
    const authenticate=action=>async signal=>{
      const handle=input.value.trim().toLowerCase();
      if(!validHandle.test(handle)){
        message("Use 3–24 characters. Start with a letter and use a–z, 0–9, _ or -.",true);
        return;
      }
      const optionsJSON=await api(action,{handle},signal);
      signal.throwIfAborted();
      const web=globalThis.SimpleWebAuthnBrowser;
      const credential=await (action==="register" ? web.startRegistration : web.startAuthentication)({optionsJSON});
      signal.throwIfAborted();
      const result=await api("verify",{credential},signal);
      signal.throwIfAborted();
      signedIn(result.handle);
      refresh();
    };
    const login=button("Sign in",authenticate("login"));
    input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();login.click();}};
    controls.replaceChildren(el("div","Use a passkey to link future contributions to your public handle."),input,
      pair(login,button("Create account",authenticate("register"))));
    message("");
  }
  function signedIn(handle){
    if(!validHandle.test(handle)||typeof handle!=="string")throw Error();
    clearKey();
    toggle.textContent="@"+handle+" · Account";
    const credits=el("a","View public contributions ↗");
    credits.href=prefix+"/credits?handle="+encodeURIComponent(handle);
    credits.target="_blank";
    credits.rel="noopener noreferrer";
    credits.style.color="var(--mint)";
    const logout=button("Sign out",async signal=>{
      await api("logout",{},signal);
      signal.throwIfAborted();
      signedOut();
      refresh();
    });
    function confirm(action) {
      return ()=>{
        const create=action==="token";
        const warning=create?"This replaces any existing key. Store the new key in your agent’s secret settings. Never paste it into chat.":"Agents using this key will lose access immediately.";
        controls.replaceChildren(el("div",warning),pair(button("Cancel",()=>signedIn(handle)),
          button(create?"Generate key":"Revoke now",async signal=>{
            const result=await api(action,{},signal);
            signal.throwIfAborted();
            if(!create){
              signedIn(handle);
              message("Agent key revoked.");
              return;
            }
            if(!result.token||typeof result.token!=="string")throw Error();
            secret=result.token;
            timer=setTimeout(()=>{
              signedIn(handle);
              message("Copy window closed. Generate a replacement if needed.");
            },60000);
            controls.replaceChildren(el("div","Copy within 60 seconds and save in your agent’s secret settings."),button("Copy private key",async current=>{
              if(!secret||!navigator.clipboard){
                message("Clipboard unavailable. Revoke this key if unused.",true);
                return;
              }
              await navigator.clipboard.writeText(secret);
              current.throwIfAborted();
              signedIn(handle);
              message("Copied. Save as a secret before copying anything else.");
            }),button("Done",()=>signedIn(handle)));
            message("");
          })));
        message("");
      };
    }
    controls.replaceChildren(credits,el("div","One private agent key links future contributions to @"+handle+"."),
      pair(button("New agent key",confirm("token")),button("Revoke key",confirm("revoke"))),logout);
    message("");
  }
  toggle.onclick=()=>{
    if(!panel.hidden){close();return;}
    lifetime=new AbortController();
    root.closest("dialog")?.addEventListener("close",close,{once:true,signal:lifetime.signal});
    panel.hidden=false;
    toggle.setAttribute("aria-expanded","true");
    run(async signal=>{
      const [account]=await Promise.all([api(null,{},signal),import("./passkeys.js")]);
      signal.throwIfAborted();
      if(account?.handle){signedIn(account.handle);return;}
      if(!globalThis.SimpleWebAuthnBrowser?.browserSupportsWebAuthn()){
        message("Use a browser with passkey support to sign in.",true);
        return;
      }
      signedOut();
    });
  };
  return root;
}
