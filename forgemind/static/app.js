"use strict";
// All server text is inserted with textContent, never as HTML.
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
let token = sessionStorage.getItem("token") || "";
const say = text => { $("message").textContent = text; };

function signedOut(text) {
  token = ""; sessionStorage.removeItem("token");
  $("app").hidden = true; $("login").hidden = false;
  $("out").replaceChildren(); $("docs").replaceChildren(); $("q").value = "";
  say(text || "");
}

async function api(path, opts = {}) {
  const headers = token ? {Authorization: "Bearer " + token} : {};
  const res = await fetch(path, {...opts, headers});
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { signedOut("Your session ended. Sign in again."); }
  if (!res.ok) { const err = new Error(data.error || res.statusText); err.data = data; throw err; }
  return data;
}

const guard = fn => async event => {
  if (event) event.preventDefault();
  say("");
  try { await fn(); } catch (e) { say(e.message); }
};

async function refresh() {
  const {documents} = await api("/api/documents");
  $("docs").replaceChildren(...documents.map(d => {
    const li = el("li", d.title + (d.groups.length ? " [" + d.groups.join(", ") + "]" : ""));
    const b = el("button", "Delete");
    b.type = "button";
    b.onclick = guard(async () => {
      if (!confirm("Delete " + d.title + "?")) return;
      await api("/api/documents/" + d.id, {method: "DELETE"});
      await refresh();
    });
    li.append(b);
    return li;
  }));
}

async function start() {
  const me = await api("/api/me");
  $("who").textContent = `${me.user} (${me.role}) at ${me.tenant}`;
  $("uploader").hidden = me.role === "viewer";
  $("admin").hidden = me.role !== "admin";
  showMfa(me.mfa);
  if (me.role === "admin") await loadUsers();
  $("login").hidden = true; $("app").hidden = false;
  await refresh();
}

$("login").onsubmit = guard(async () => {
  const body = JSON.stringify({tenant: $("tenant").value.trim(), user: $("user").value.trim(), password: $("password").value, code: $("code").value});
  token = "";
  let result;
  try {
    result = await api("/api/login", {method: "POST", body});
  } catch (e) {
    if (e.data && e.data.mfa_required) { $("code").hidden = false; $("code").focus(); }
    throw e;
  }
  token = result.token; sessionStorage.setItem("token", token);
  $("password").value = ""; $("code").value = ""; $("code").hidden = true;
  await start();
});

$("logout").onclick = guard(async () => { await api("/api/logout", {method: "POST"}); signedOut("Signed out."); });

$("ask").onclick = guard(async () => {
  $("out").replaceChildren(el("div", "Thinking…", "card"));
  try {
    const r = await api("/api/ask", {method: "POST", body: JSON.stringify({question: $("q").value})});
    const nodes = [el("div", r.answer, "card")];
    r.sources.forEach(s => nodes.push(el("div", `[${s.n}] ${s.title}\n${s.snippet}`, "card")));
    const d = document.createElement("details");
    d.append(el("summary", "Agent trace"), el("div", r.trace.map(t => JSON.stringify(t)).join("\n"), "card"));
    $("out").replaceChildren(...nodes, d);
  } catch (e) { $("out").replaceChildren(); throw e; }
});

$("upload").onclick = guard(async () => {
  const f = $("file").files[0];
  if (!f) throw new Error("Choose a file first");
  const qs = new URLSearchParams({filename: f.name, groups: $("groups").value});
  const {job_id} = await api("/api/documents?" + qs, {method: "POST", body: f});
  say("Processing " + f.name + "…");
  for (let i = 0; i < 90; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const job = await api("/api/jobs/" + job_id);
    if (job.status === "failed") throw new Error(job.error);
    if (job.status === "done") { say(f.name + " added."); return refresh(); }
  }
  say("Still processing. Reload the page later.");
});

$("change").onclick = guard(async () => {
  await api("/api/password", {method: "POST", body: JSON.stringify({current: $("current").value, new: $("new").value})});
  $("current").value = ""; $("new").value = "";
  signedOut("Password changed. Sign in again.");
});

function showMfa(on) {
  $("mfastate").textContent = on ? "Two-step sign-in is ON." : "Two-step sign-in is OFF. Turn it on to protect your account.";
  $("mfaon").hidden = !on; $("mfaoff").hidden = on; $("mfasetup").hidden = true; $("mfastart").hidden = false;
}
$("mfastart").onclick = guard(async () => {
  const r = await api("/api/mfa/setup", {method: "POST"});
  $("mfakey").textContent = r.secret.match(/.{1,4}/g).join(" ");
  $("mfasetup").hidden = false; $("mfastart").hidden = true;
});
$("mfaconfirm").onclick = guard(async () => {
  await api("/api/mfa/enable", {method: "POST", body: JSON.stringify({code: $("mfacode").value})});
  $("mfacode").value = ""; showMfa(true); say("Two-step sign-in is on. Wait for the next code the next time you sign in.");
});
$("mfadisable").onclick = guard(async () => {
  await api("/api/mfa/disable", {method: "POST", body: JSON.stringify({password: $("mfapass").value, code: $("mfaoffcode").value})});
  $("mfapass").value = ""; $("mfaoffcode").value = ""; showMfa(false);
});

async function loadUsers() {
  const {users} = await api("/api/users");
  $("users").replaceChildren(...users.map(u => {
    const li = el("li", `${u.name}: ${u.role}${u.groups.length ? " [" + u.groups.join(", ") + "]" : ""}${u.active ? "" : " (disabled)"}${u.mfa ? " (2-step)" : ""}`);
    const act = (label, patch, ask) => {
      const b = el("button", label); b.type = "button";
      b.onclick = guard(async () => {
        if (ask && !confirm(ask)) return;
        await api("/api/users/" + encodeURIComponent(u.name), {method: "PATCH", body: JSON.stringify(patch)});
        await loadUsers();
      });
      li.append(b);
    };
    act(u.active ? "Disable" : "Enable", {active: !u.active}, u.active ? "Disable " + u.name + " and sign them out?" : "");
    if (u.mfa) act("Reset 2-step", {mfa_reset: true}, "Turn off two-step sign-in for " + u.name + "?");
    return li;
  }));
}
$("adduser").onclick = guard(async () => {
  const groups = $("ngroups").value.split(",").map(g => g.trim()).filter(Boolean);
  await api("/api/users", {method: "POST", body: JSON.stringify({name: $("nname").value.trim(), password: $("npass").value, role: $("nrole").value, groups})});
  $("nname").value = ""; $("npass").value = ""; $("ngroups").value = "";
  say("User added. Give them the temporary password and ask them to change it.");
  await loadUsers();
});

if (token) guard(start)();
