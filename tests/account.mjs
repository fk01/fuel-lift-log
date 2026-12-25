// Sign-in with Google only, and deleting an account: the real Worker code on an in-memory database, Google's keys replaced by our own (google-stub.mjs).
// Run: node --no-warnings tests/account.mjs
import assert from "node:assert/strict";
import { certs, CID, newKey, publicKey, token } from "./google-stub.mjs";
import { d1 } from "./sync-server.mjs";
import worker from "../src/worker.js";

const OTHER = await newKey(), DB = d1(), real = { DB, GOOGLE_CLIENT_ID: CID }, test = { DB, GOOGLE_CLIENT_ID: "", TEST_SITE: "1" };
const sql = (q, ...a) => DB.raw.prepare(q).all(...a).map((r) => ({ ...r })), run = (q, ...a) => DB.raw.prepare(q).run(...a);
const fails = []; let ip = 0;
const tc = async (name, fn) => { try { await fn(); console.log("ok", name); } catch (e) { fails.push(name); console.log("FAIL", name, "→", String(e.message).split("\n").slice(0, 8).join(" / ")); } };
const call = async (path, { env = real, cookie = "", body, method = body ? "POST" : "GET" } = {}) => {
  const r = await worker.fetch(new Request("https://x.test" + path, { method, headers: { "content-type": "application/json", cookie, "CF-Connecting-IP": "ip" + ip++ }, ...(body ? { body: JSON.stringify(body) } : {}) }), env);
  return { s: r.status, j: await r.json().catch(() => null), cookie: (r.headers.get("set-cookie") || "").split(";")[0] };
};
const google = async (claims, o) => call("/api/auth/google", { body: { credential: await token(claims, o) } });
const me = async (cookie) => (await call("/api/auth/status", { cookie })).j.me;
const signIn = async (sub, email) => { const r = await google({ sub, email, name: sub }); assert.equal(r.s, 200); return { cookie: r.cookie, id: (await me(r.cookie)).id }; };
await call("/api/auth/status");   // creates the tables
run("CREATE TABLE tgmsg (uid TEXT NOT NULL, mid TEXT)");   // the real database still has this one
run("CREATE TABLE IF NOT EXISTS admin_edits (id TEXT PRIMARY KEY, uid TEXT NOT NULL, what TEXT NOT NULL, doc TEXT NOT NULL, changes TEXT NOT NULL, at INTEGER NOT NULL, undone INTEGER)");   // comes with the admin page

/* ---- signing in ---- */
await tc("Google: first time makes an account, next time opens the same one", async () => {
  const a = await signIn("g-a", "a@ex.com"), b = await signIn("g-a", "a@ex.com"); assert.equal(a.id, b.id); assert.equal(sql("SELECT * FROM users WHERE gsub = 'g-a'").length, 1);
});
await tc("Google: a changed address stays the same account", async () => { const a = await signIn("g-a", "a@ex.com"); assert.equal((await signIn("g-a", "new@ex.com")).id, a.id); });
await tc("Google: the same address with another Google id never opens the first account", async () => {
  const a = await signIn("g-a", "a@ex.com"), x = await signIn("g-x", "a@ex.com"); assert.notEqual(x.id, a.id); assert.equal((await me(x.cookie)).email, null);
});
await tc("Google: an account with a password under the same address is not joined", async () => {
  const p = await call("/api/auth/signup", { env: test, body: { email: "victim@ex.com", password: "password-1" } }); assert.equal(p.s, 200);
  const g = await signIn("g-v", "victim@ex.com"); assert.notEqual(g.id, (await me(p.cookie)).id); assert.equal(sql("SELECT gsub FROM users WHERE email = 'victim@ex.com'")[0].gsub, null);
});
await tc("Google: an unconfirmed address is not taken over", async () => { const r = await google({ sub: "g-u", email: "u@ex.com", email_verified: false }); assert.equal(r.s, 200); assert.equal((await me(r.cookie)).email, null); });
await tc("Google: two taps at once make one account", async () => {
  const t = await token({ sub: "g-two", email: "two@ex.com" }), r = await Promise.all([1, 2, 3].map(() => call("/api/auth/google", { body: { credential: t } })));
  assert.deepEqual(r.map((x) => x.s), [200, 200, 200]); assert.equal(sql("SELECT * FROM users WHERE gsub = 'g-two'").length, 1);
});
for (const [name, claims, o] of [["for another app", { aud: "other" }], ["not from Google", { iss: "https://evil.example" }], ["expired", { exp: Date.now() / 1000 - 1 }], ["signed by somebody else", {}, { key: OTHER }], ["another algorithm", {}, { alg: "none" }], ["an unknown key", {}, { kid: "nope" }]])
  await tc(`Google: a token ${name} is refused`, async () => { const n = sql("SELECT * FROM users").length, r = await google({ sub: "g-bad", email: "bad@ex.com", ...claims }, o); assert.equal(r.s, 401); assert.equal(r.cookie, ""); assert.equal(sql("SELECT * FROM users").length, n); });
await tc("Google: rubbish is refused", async () => { for (const credential of ["", "x", "x.y.z", 5, null, {}]) assert.equal((await call("/api/auth/google", { body: { credential } })).s, 401); });
await tc("Google: made-up keys do not make us ask Google every time; a new real key is found", async () => {
  const n = certs.asked; for (let i = 0; i < 5; i++) await google({ sub: "g-bad" }, { kid: "made-up" + i }); assert.equal(certs.asked, n);
  certs.keys.unshift(await publicKey(OTHER, "k2"));
  const now = Date.now; Date.now = () => now() + 120e3; try { assert.equal((await google({ sub: "g-a", email: "a@ex.com" }, { key: OTHER, kid: "k2" })).s, 200); } finally { Date.now = now; } assert.equal(certs.asked, n + 1);
});
await tc("real site: no way in or sign-up with a password, and no Face ID", async () => {
  const n = sql("SELECT * FROM users").length, body = { email: "victim@ex.com", password: "password-1" };
  for (const p of ["/api/auth/login", "/api/auth/signup", "/api/passkey/login", "/api/passkey/login/options"]) { const r = await call(p, { body }); assert.equal(r.s, 401, p); assert.equal(r.cookie, "", p); }
  assert.equal((await call("/api/auth/login", { env: { ...real, TEST_SITE: "0" }, body })).s, 401); assert.equal(sql("SELECT * FROM users").length, n);
  const a = await signIn("g-a", "a@ex.com"); for (const p of ["/api/passkey/register", "/api/passkey/register/options", "/api/passkey/list"]) assert.equal((await call(p, { cookie: a.cookie, body })).s, 404, p);
});
await tc("test site: the email form still works", async () => { assert.equal((await call("/api/auth/login", { env: test, body: { email: "victim@ex.com", password: "password-1" } })).s, 200); });

/* ---- deleting ---- */
const turn = (on) => run("INSERT OR REPLACE INTO config (k, v) VALUES ('SW_delete', ?)", JSON.stringify({ on, at: 1 }));
const del = (p, uid = p.id) => call("/api/me/delete", { cookie: p.cookie, body: { uid } });
// something of `u` in every table, tied to `o` (another person) in both directions
function fill(u, o, n) {
  const T = Date.now();
  for (const [t, ...v] of [["udocs", u, "settings", "{}", 1], ["udocs", u, "f-2026-01-01", "{}", 1], ["plans", "plan" + n, u, "week", "T", null, null, null, "{}", 2, 0, 0, T, T], ["likes", u, "plan" + n], ["saves", u, "plan" + n, T], ["follows", u, o, T],
    ["comments", "own" + n, "plan" + n, u, null, "x", 0, T], ["activity", "act" + n, u, "k", "{}", T], ["reports", "rep" + n, u, "user", o, "", 0, T], ["blocks", u, o], ["tg", u, "tid" + n, "chat" + n, "n", "th", "[]", "18:00", T], ["tgcodes", "code" + n, u, T], ["tgmsg", u, "m"], ["admin_edits", "ed" + n, u, "food", "f", "{}", 1, null], ["sent", `${u}-2026-01-01-m1`, T]])
    run(`INSERT INTO ${t} VALUES (${v.map(() => "?").join()})`, ...v);
  run("INSERT INTO subs (endpoint, sub, created, uid) VALUES (?, '{}', 1, ?)", "https://push/" + n, u); run("INSERT INTO creds (id, pk, alg, created, uid) VALUES (?, 'x', 1, 1, ?)", "cred" + n, u);
}
function cross(u, o, nu, no) {   // on each other's things
  const T = Date.now(); run("INSERT INTO likes VALUES (?,?)", u, "plan" + no); run("INSERT INTO saves VALUES (?,?,?)", u, "plan" + no, T);
  run("INSERT INTO comments VALUES (?,?,?,?,?,0,?)", `on-${nu}`, "plan" + no, u, null, "hi", T); run("INSERT INTO comments VALUES (?,?,?,?,?,0,?)", `re-${nu}`, "plan" + no, u, "own" + no, "hi", T);
  run("INSERT INTO reports VALUES (?,?,?,?,?,0,?)", `rp-${nu}`, u, "plan", "plan" + no, "", T); run("INSERT INTO reports VALUES (?,?,?,?,?,0,?)", `rc-${nu}`, u, "comment", "own" + no, "", T);
}
const tables = () => sql("SELECT name FROM sqlite_master WHERE type = 'table'").map((t) => t.name).filter((t) => t !== "gone");
// every value in every table that mentions the id: a new table that is not in src/account.js shows up here
const traces = (id) => tables().flatMap((t) => sql(`SELECT * FROM ${t}`).filter((r) => Object.values(r).some((v) => String(v).includes(id))).map(() => t));
const dump = (id) => JSON.stringify(tables().map((t) => [t, sql(`SELECT * FROM ${t}`).filter((r) => Object.values(r).some((v) => String(v).includes(id)))]));

await tc("delete: refused while the switch is off, and nothing goes", async () => {
  const p = await signIn("g-off", "off@ex.com"), was = dump(p.id); assert.equal((await me(p.cookie)).del, "off"); const r = await del(p); assert.deepEqual([r.s, r.j.error], [403, "off"]); assert.equal(dump(p.id), was); turn(false); assert.equal((await del(p)).s, 403); assert.equal(dump(p.id), was);
});
await tc("delete: only signed in, only the own account, only by POST", async () => {
  turn(true); const p = await signIn("g-p", "p@ex.com"), q = await signIn("g-q", "q@ex.com"); assert.equal((await me(p.cookie)).del, "on");
  assert.equal((await call("/api/me/delete", { body: { uid: q.id } })).s, 401); assert.equal((await del(p, q.id)).s, 403); assert.equal((await del(p, null)).s, 403);
  assert.equal((await call("/api/me/delete", { cookie: p.cookie, body: [] })).s, 403); assert.equal((await call("/api/me/delete", { cookie: p.cookie })).s, 404);
  assert.ok(await me(p.cookie)); assert.ok(await me(q.cookie));
});
await tc("delete: the account that runs the app cannot be deleted", async () => {
  const o = await signIn("g-owner", "owner@ex.com"); run("INSERT OR REPLACE INTO config VALUES ('LEGACY_OWNER', ?)", o.id);
  try { assert.equal((await me(o.cookie)).del, "owner"); const r = await del(o); assert.deepEqual([r.s, r.j.error], [403, "owner"]); assert.ok(await me(o.cookie)); } finally { run("DELETE FROM config WHERE k = 'LEGACY_OWNER'"); }
});
await tc("delete: every trace goes, in every table; the other person keeps everything of their own", async () => {
  const a = await signIn("g-del", "del@ex.com"), b = await signIn("g-stay", "stay@ex.com"), a2 = await signIn("g-del", "del@ex.com");
  fill(b.id, "somebody", "B"); run("UPDATE plans SET likes = 1 WHERE id = 'planB'");
  const before = dump(b.id);
  fill(a.id, b.id, "A"); cross(a.id, b.id, "A", "B"); cross(b.id, a.id, "B", "A"); run("INSERT INTO follows VALUES (?,?,1)", b.id, a.id); run("INSERT INTO blocks VALUES (?,?)", b.id, a.id); run("INSERT INTO reports VALUES ('ru', ?, 'user', ?, '', 0, 1)", b.id, a.id); run("UPDATE plans SET likes = 2 WHERE id = 'planB'");
  // the seeding covers all tables that can hold a person's data, so a table added later has to be added here and in src/account.js
  const none = ["docs", "config", "challenges"]; assert.deepEqual(tables().filter((t) => !none.includes(t) && !traces(a.id).includes(t)), []);
  // what others answered to A on B's plan, and a report about it, are not A's
  const T = Date.now(); for (const [id, u] of [["ansB", b.id], ["ansC", "carl"]]) run("INSERT INTO comments VALUES (?,'planB',?,'on-A','y',0,?)", id, u, T); run("INSERT INTO reports VALUES ('repC', 'carl', 'comment', 'ansC', '', 0, 1)");
  const r = await del(a); assert.equal(r.s, 200); assert.match(r.cookie, /=$/);
  assert.deepEqual(sql("SELECT id, parent, body FROM comments WHERE id LIKE 'ans%' ORDER BY id"), [{ id: "ansB", parent: null, body: "y" }, { id: "ansC", parent: null, body: "y" }]); assert.equal(sql("SELECT * FROM reports WHERE id = 'repC'").length, 1); run("DELETE FROM comments WHERE id LIKE 'ans%'"); run("DELETE FROM reports WHERE id = 'repC'");
  assert.deepEqual(traces(a.id), []); assert.deepEqual(sql("SELECT uid FROM gone").map((x) => x.uid), [a.id]);
  for (const x of ["planA", "ownA", "g-del", "del@ex.com"]) assert.deepEqual(traces(x), [], x);
  assert.equal(dump(b.id), before);
  for (const c of [a.cookie, a2.cookie]) { assert.equal(await me(c), null); assert.equal((await call("/api/docs", { cookie: c })).s, 401); }
  assert.equal((await del(a)).s, 401, "twice");
});
await tc("delete: the reminder marks of an id that starts the same are kept", async () => {
  const a = await signIn("g-pre", "pre@ex.com"); run("INSERT INTO sent VALUES (?, 1)", a.id + "x-2026-01-01-m1"); assert.equal((await del(a)).s, 200); assert.equal(sql("SELECT * FROM sent WHERE key = ?", a.id + "x-2026-01-01-m1").length, 1); run("DELETE FROM sent");
});
await tc("status tells a phone that its account was deleted, and only then", async () => {
  const g = sql("SELECT uid FROM gone")[0].uid, b = await signIn("g-stay", "stay@ex.com"), ask = async (was, cookie) => (await call("/api/auth/status?was=" + encodeURIComponent(was), { cookie })).j;
  assert.equal((await ask(g)).gone, true); assert.equal((await ask(g, b.cookie)).gone, true); assert.equal((await ask(g, b.cookie)).me.id, b.id);
  for (const w of ["", "nobody", b.id, "' OR 1=1 --"]) assert.equal("gone" in (await ask(w)), false, w); assert.equal("gone" in (await call("/api/auth/status")).j, false);
});
await tc("a save, a session or a reminder that lands just after the delete opens nothing and is swept away; others are not touched", async () => {
  const a = await signIn("g-late", "late@ex.com"), b = await signIn("g-stay", "stay@ex.com"); assert.equal((await del(a)).s, 200); const was = dump(b.id);
  fill(a.id, b.id, "L"); run("INSERT INTO sessions (th, uid, created, last) SELECT 'late', ?, 1, 1", a.id);
  // the session row of a deleted account: same token hash as the old cookie
  const { createHash } = await import("node:crypto"); run("INSERT INTO sessions VALUES (?,?,?,?)", createHash("sha256").update(a.cookie.split("=")[1]).digest("base64url"), a.id, Date.now(), Date.now()); assert.equal((await call("/api/docs", { cookie: a.cookie })).s, 401);
  run("INSERT INTO udocs VALUES ('orphan', 'settings', '{}', 1)");
  const jobs = []; await worker.scheduled({ scheduledTime: Date.parse("2026-01-01T20:00:00Z") }, real, { waitUntil: (p) => jobs.push(p) }); await Promise.all(jobs);   // 03:00 in Thailand: no reminder is due
  assert.deepEqual(traces(a.id), []); assert.equal(dump(b.id), was); assert.equal(sql("SELECT * FROM udocs WHERE uid = 'orphan'").length, 1, "never whoever is not in users");
});
await tc("the same Google account can start again, empty", async () => {
  const n = await signIn("g-del", "del@ex.com"); assert.equal((await call("/api/docs", { cookie: n.cookie })).j.length, 0); assert.equal(sql("SELECT * FROM gone WHERE uid = ?", n.id).length, 0); assert.equal((await me(n.cookie)).email, "del@ex.com");
});
await tc("delete works in a database that lacks a table", async () => { run("DROP TABLE tgmsg"); run("DROP TABLE saves"); const a = await signIn("g-less", "less@ex.com"); assert.equal((await del(a)).s, 200); assert.equal(await me(a.cookie), null); });

if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
console.log("account: all passed");
