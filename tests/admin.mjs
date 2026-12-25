// The owner's page on the server: who gets in, what it shows, what it can change and undo, the feature switches, and that community
// is gone while its old rows stay. Runs the REAL Worker (src/worker.js) on an in-memory database. Run: node --no-warnings tests/admin.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import worker from "../src/worker.js";
import { init } from "../src/db.js";
import { remind } from "../src/reminders.js";
import { SWITCHES } from "../src/switches.js";
import { d1 } from "./sync-server.mjs";
import { CID, token } from "./google-stub.mjs";

const O = "https://wg.test", DAY = 864e5, NOW = Date.now(), db = d1(), out = [];
const env = { DB: db, TEST_SITE: "", GOOGLE_CLIENT_ID: CID,  ASSETS: { fetch: async (r) => { const u = new URL(r.url).pathname, f = path.resolve("public" + (/\/admin\/?$/.test(u) ? "/admin/index.html" : u)); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response("", { status: 404 }); } } };
const sql = (q, ...a) => db.raw.prepare(q).run(...a), get = (q, ...a) => { const r = db.raw.prepare(q).get(...a); return r && { ...r }; };
let ip = 0;
const jar = () => { let c = ""; const f = async (p, body, o = {}) => { ip++;   // an address of its own each time: the rate limit is not what is tested here
    const r = await worker.fetch(new Request(O + p, { method: o.method || (body === undefined ? "GET" : "POST"), headers: { ...(body === undefined ? {} : { "content-type": "application/json", Origin: O }), cookie: c, "CF-Connecting-IP": "10.0." + (ip >> 8) + "." + (ip & 255), ...o.h }, ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }) }), env, {});
    const sc = r.headers.get("set-cookie"); if (sc) c = sc.split(";")[0]; const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {} return { s: r.status, j, t, h: r.headers }; };
  return f; };
// the server knows email + password on the test site only
const onTest = async (f) => { env.TEST_SITE = "1"; try { return await f(); } finally { env.TEST_SITE = ""; } };
const test = async (n, f) => { try { await f(); console.log("ok", n); } catch (e) { out.push(n); console.log("FAIL", n, "→", String(e.message).split("\n").slice(0, 8).join(" ")); } };
const join = async (n) => { const j = jar(), r = await onTest(() => j("/api/auth/signup", { email: n + "@ex.com", password: "password-" + n, name: n })); assert.equal(r.s, 200, n); const me = (await j("/api/auth/status")).j.me; j.id = me.id; return j; };
await init(env);
const boss = await join("boss"), min = await join("min"), out1 = jar();
let tick = 1e6; const put = (j, id, v) => sql("INSERT OR REPLACE INTO udocs VALUES (?,?,?,?)", j.id, id, JSON.stringify(v), ++tick), doc = (j, id) => JSON.parse(get("SELECT value FROM udocs WHERE uid=? AND id=?", j.id, id).value);
const person = async (j) => (await boss("/api/admin/person", { uid: j.id })).j;
const edit = (j, d, ...ch) => boss("/api/admin/edit", { uid: j.id, what: "ทดสอบ", doc: d, changes: ch.map(([path, from, to]) => ({ path, from, to })) });

const CALLS = [["overview"], ["person", { uid: min.id }], ["edit", { uid: min.id, what: "x", doc: "name", changes: [{ path: ["name"], from: "min", to: "hacked" }] }], ["undo", { id: "e1" }], ["switch", { key: "signup", on: false }], ["reports"], ["nothing"]];
await test("no owner known yet: nobody gets in, neither to the page nor to a call", async () => {
  for (const j of [out1, boss, min]) { for (const [p, b] of CALLS) assert.ok([401, 403].includes((await j("/api/admin/" + p, b)).s), p); assert.ok([401, 403].includes((await j("/admin")).s)); }
});
sql("INSERT INTO config (k, v) VALUES ('LEGACY_OWNER', ?)", boss.id);
await test("signed out: 401, somebody else: 403, on every call, and nothing changed", async () => {
  for (const [p, b] of CALLS) { assert.equal((await out1("/api/admin/" + p, b)).s, 401, p); assert.equal((await min("/api/admin/" + p, b)).s, 403, p); }
  assert.equal(get("SELECT name FROM users WHERE id=?", min.id).name, "min"); assert.equal(get("SELECT COUNT(*) n FROM config WHERE k LIKE 'SW%'").n, 0); assert.equal(get("SELECT COUNT(*) n FROM admin_edits").n, 0);
});
await test("the page and every file under it: refused with a plain page, never stored, never in a frame", async () => {
  for (const p of ["/admin", "/admin/", "/admin/index.html", "/admin/admin.js", "/admin/admin.css", "/ADMIN/admin.js"]) {
    const a = await out1(p), b = await min(p); assert.deepEqual([a.s, b.s], [401, 403], p); assert.match(b.t, /หน้านี้เปิดได้เฉพาะเจ้าของแอป/); assert.doesNotMatch(a.t + b.t, /<script/);
    for (const r of [a, b]) { assert.equal(r.h.get("cache-control"), "no-store"); assert.match(r.h.get("content-security-policy"), /frame-ancestors 'none'/); } }
  assert.doesNotMatch((await out1("/admin")).t, /เว็บทดสอบ/);
});
await test("a request made by another site with the owner's cookie is refused", async () => {
  const b = { key: "signup", on: false };
  for (const h of [{ Origin: "https://evil.test" }, { Origin: "null" }, { Origin: "" }, { "content-type": "text/plain" }, { "content-type": "application/x-www-form-urlencoded" }]) assert.equal((await boss("/api/admin/switch", b, { h })).s, 403, JSON.stringify(h));
  assert.equal((await boss("/api/admin/switch", undefined)).s, 404, "a GET changes nothing"); assert.equal((await boss("/api/admin/switch", "{")).s, 400); assert.equal((await boss("/api/admin/switch", "null")).s, 400); assert.equal((await boss("/api/admin/edit", "x".repeat(60001))).s, 413);
  assert.equal(get("SELECT COUNT(*) n FROM config WHERE k LIKE 'SW%'").n, 0);
});

const D = (n) => new Date(NOW - n * DAY + 7 * 3600e3).toISOString().slice(0, 10);
await test("where people stop: each step, broken data, and who is not counted", async () => {
  const mk = (id, ago, o = {}) => { sql("INSERT INTO users (id, email, name, pw, created) VALUES (?,?,?,?,?)", id, o.noway ? null : id + "@ex.com", id, o.noway ? null : "x", NOW - ago * DAY); return { id }; };
  const P = { weight: 60 }, set = (d) => ({ profile: P, draft: d });
  const want = { s0: 0, s1: 1, s2: 2, s2b: 2, s3: 3, s3live: 3, s3off: 3, s4: 4, s4cardio: 4, hist: 1, empty: 1, broken: 0, badDraft: 1 };
  const U = Object.fromEntries(Object.keys(want).map((k) => [k, mk(k, 10)])); mk("noway", 50, { noway: 1 }); mk("fresh", 1);
  put(U.s1, "settings", set({})); put(U.s2, "settings", set({ started: 1 })); put(U.s2b, "settings", set({ t0: 5, ex: { a: [{ ok: false, reps: "" }] } })); put(U.s3, "settings", set({ ex: { a: [{ ok: true, reps: 8 }] } }));
  put(U.s3live, "settings", set({ ex: { a: [{ live: { R: [9] } }] } })); put(U.s3off, "settings", set({ off: { a: 1 } })); put(U.s4, "settings", set({})); put(U.s4, "g-" + D(9) + "-push", { date: D(9), prog: "push", ex: { a: [{ kg: 1, reps: 1 }] } });
  put(U.s4cardio, "f-" + D(5), { done: {}, tags: { cx: { c1: { km: 3 } } } }); put(U.hist, "settings", set({ fromHist: 1, t0: 5 })); put(U.empty, "settings", set({})); put(U.empty, "g-" + D(9) + "-x", { ex: {} }); put(U.empty, "f-" + D(9), { done: { m1: true }, tags: { run: false } });
  sql("INSERT INTO udocs VALUES (?,?,?,?)", "broken", "settings", "{oops", 1); sql("INSERT INTO udocs VALUES (?,?,?,?)", "broken", "g-x", "[]", 1); put(U.badDraft, "settings", { profile: P, draft: "text" });
  const r = await boss("/api/admin/overview"); assert.equal(r.s, 200, r.t); const by = Object.fromEntries(r.j.people.map((p) => [p.id, p]));
  assert.deepEqual(Object.fromEntries(Object.keys(want).map((k) => [k, by[k].step])), want);
  assert.deepEqual([by.s4.back, by.s4cardio.back, by.s1.back, by.fresh.back], [false, true, false, null], "came back = something 3 days or more after signing up");
  assert.equal(by.noway.login, false); assert.equal(by[boss.id].owner, true); assert.equal(r.j.people.filter((p) => p.owner).length, 1);
  assert.deepEqual(r.j.switches.map((s) => [s.key, s.on]), [["signup", true], ["push", true], ["telegram", true], ["delete", false], ["easy", false], ["safe", false], ["step", false], ["food", false], ["offline", false]]);
});

const g = "g-2026-12-20-push", f = "f-2026-12-20", mealplan = { k: 1800, p: 90, cur: "mp1", meals: [{ id: "m1", name: "เช้า", k: 500, p: 30 }], saved: [{ id: "mp1", name: "A", k: 1800, p: 90 }, { id: "mp2", name: "B", k: 2200, p: 100 }] };
const seed = () => { sql("DELETE FROM admin_edits"); sql("UPDATE users SET name='min' WHERE id=?", min.id);
  put(min, "settings", { _s: "phone", profile: { name: "min", w: 58 }, mealplan, draft: { ex: { a: [{ ok: true, kg: 5, reps: 5 }] } }, progs: { push: { name: "Push", ex: [{ id: "bp", n: "Bench" }] } }, progsRev: 4 });
  put(min, "body", { list: [{ d: "2026-12-10", kg: 59.2, fat: 20 }, { d: "2026-12-17", kg: 85.5 }] });
  put(min, g, { date: "2026-12-20", prog: "push", ex: { bp: [{ kg: 400, reps: 8 }, { kg: 40, reps: 12, mini: [8, 4], miniKg: [40, 30], myo: { q: 1 }, rir: 1 }] } });
  put(min, f, { done: { m1: true }, tags: {}, tgDone: { m1: 7 }, log: [{ id: "x1", n: "ข้าว", k: "300", p: 9, q: 2 }] }); };
await test("one person: what is shown, and nothing that is secret", async () => {
  seed(); const r = await boss("/api/admin/person", { uid: min.id }), p = r.j; assert.equal(r.s, 200, r.t);
  assert.deepEqual([p.name, p.targets, p.body[0], p.workouts[0].name, p.workouts[0].ex[0].n, p.workouts[0].ex[0].sets[0]], ["min", { k: 1800, p: 90, min: 0 }, { d: "2026-12-17", kg: 85.5 }, "Push", "Bench", { kg: 400, reps: 8 }]);
  assert.deepEqual(p.food[0], { id: f, date: "2026-12-20", meals: [{ id: "m1", name: "เช้า", done: true }], log: [{ id: "x1", n: "ข้าว ×2", k: 300, p: 9 }] });
  sql("INSERT INTO config (k, v) VALUES ('VAPID_PRIVATE_JWK', 'SECRET-KEY')"); const all = r.t + (await boss("/api/admin/overview")).t; for (const w of ["SECRET-KEY", "salt", "\"pw\"", "gsub", "LEGACY_OWNER"]) assert.equal(all.includes(w), false, w); sql("DELETE FROM config WHERE k='VAPID_PRIVATE_JWK'");
  assert.equal((await boss("/api/admin/person", { uid: "nobody" })).s, 404); put(min, "settings", null); assert.equal((await boss("/api/admin/person", { uid: min.id })).s, 200, "no settings yet"); seed();
});
await test("a correction changes that field only, goes up one version, and is written down", async () => {
  const same = (id, path, from, to, want) => async () => { seed(); const u0 = get("SELECT updated u FROM udocs WHERE uid=? AND id=?", min.id, id).u, was = doc(min, id), r = await edit(min, id, [path, from, to]); assert.equal(r.s, 200, id + path + r.t);
    const now = doc(min, id); delete was._s; want(was); assert.deepEqual(now, was); assert.ok(get("SELECT updated u FROM udocs WHERE uid=? AND id=?", min.id, id).u > u0);
    const e = (await person(min)).edits; assert.deepEqual([e.length, e[0].live, e[0].undone, e[0].changes[0]], [1, true, false, { from, to }]);
    assert.equal((await boss("/api/admin/undo", { id: e[0].id })).s, 200); const back = doc(min, id); seed(); const orig = doc(min, id); delete orig._s; assert.deepEqual(back, orig, "undo puts everything back"); };
  await same("body", ["list", "2026-12-17", "kg"], 85.5, 58.5, (d) => { d.list[1].kg = 58.5; })();
  await same("settings", ["mealplan", "k"], 1800, 1900, (d) => { d.mealplan.k = 1900; d.mealplan.saved[0].k = 1900; })();
  await same(g, ["ex", "bp", 0, "kg"], 400, 40, (d) => { d.ex.bp[0].kg = 40; })();
  await same(g, ["ex", "bp", 1, "kg"], 40, 45, (d) => { d.ex.bp[1].kg = 45; delete d.ex.bp[1].miniKg; })();
  await same(g, ["ex", "bp", 1, "reps"], 12, 10, (d) => { const s = d.ex.bp[1]; s.reps = 10; delete s.mini; delete s.miniKg; delete s.myo; })();
  await same(f, ["done", "m1"], true, false, (d) => { d.done.m1 = false; })();
  await same(f, ["log", "x1", "k"], 300, 320, (d) => { d.log[0].k = "320"; })();
});
await test("several fields at once, both kg and reps of one set: saved together, undone together", async () => {
  seed(); const was = doc(min, g); assert.equal((await edit(min, g, [["ex", "bp", 1, "kg"], 40, 42.5], [["ex", "bp", 1, "reps"], 12, 9], [["ex", "bp", 0, "kg"], 400, 40])).s, 200);
  assert.deepEqual(doc(min, g).ex.bp, [{ kg: 40, reps: 8 }, { kg: 42.5, reps: 9, rir: 1 }]); const e = (await person(min)).edits[0]; assert.equal(e.changes.length, 3); assert.equal((await boss("/api/admin/undo", { id: e.id })).s, 200); assert.deepEqual(doc(min, g), was);
  assert.equal((await boss("/api/admin/undo", { id: e.id })).s, 409, "twice"); assert.equal((await person(min)).edits[0].undone, true);
});
await test("name: the account and the profile, and back", async () => {
  seed(); assert.equal((await edit(min, "name", [["name"], "min", "  มิน "])).s, 200); assert.equal(get("SELECT name FROM users WHERE id=?", min.id).name, "มิน"); assert.equal(doc(min, "settings").profile.name, "มิน"); assert.equal(doc(min, "settings").progsRev, 4);
  const e = (await person(min)).edits[0]; assert.equal(e.live, true); assert.equal((await boss("/api/admin/undo", { id: e.id })).s, 200); assert.equal(get("SELECT name FROM users WHERE id=?", min.id).name, "min"); assert.equal(doc(min, "settings").profile.name, "min");
  for (const v of ["", "  ", "x".repeat(61), 5, null]) assert.equal((await edit(min, "name", [["name"], "min", v])).s, 400); assert.equal((await edit(min, "name", [["name"], "old", "new"])).s, 409);
  sql("UPDATE users SET name=NULL WHERE id=?", min.id); sql("DELETE FROM udocs WHERE uid=? AND id='settings'", min.id); assert.equal((await edit(min, "name", [["name"], "", "มิน"])).s, 200, "an account with no name and no settings"); assert.equal(get("SELECT name FROM users WHERE id=?", min.id).name, "มิน");
});
await test("name changed on the phone while offline (it stands in two places): seen, never overwritten, put back exactly", async () => {
  const names = () => [get("SELECT name FROM users WHERE id=?", min.id).name, doc(min, "settings").profile.name], phone = (n) => put(min, "settings", { ...doc(min, "settings"), profile: { ...doc(min, "settings").profile, name: n } });
  seed(); phone("นก"); assert.equal((await person(min)).name, "นก", "the phone's name is the newer one"); assert.equal((await boss("/api/admin/overview")).j.people.find((p) => p.id === min.id).name, "นก"); assert.equal((await edit(min, "name", [["name"], "min", "Min"])).s, 409); assert.deepEqual(names(), ["min", "นก"]);
  assert.equal((await edit(min, "name", [["name"], "นก", "นกน้อย"])).s, 200); assert.deepEqual(names(), ["นกน้อย", "นกน้อย"]); let e = (await person(min)).edits[0]; assert.deepEqual([e.live, e.changes[0]], [true, { from: "นก", to: "นกน้อย" }]); assert.equal((await boss("/api/admin/undo", { id: e.id })).s, 200); assert.deepEqual(names(), ["min", "นก"]);
  seed(); await edit(min, "name", [["name"], "min", "Min"]); phone("เอง"); e = (await person(min)).edits[0]; assert.equal(e.live, false); assert.equal((await boss("/api/admin/undo", { id: e.id })).s, 409); assert.deepEqual(names(), ["Min", "เอง"]);
  seed(); const st = doc(min, "settings"); delete st.profile.name; put(min, "settings", st); await edit(min, "name", [["name"], "min", "Min"]); await boss("/api/admin/undo", { id: (await person(min)).edits[0].id }); assert.equal("name" in doc(min, "settings").profile, false);
  // the person saves the very same name a moment before: nothing is written down as the owner's
  seed(); const real = db.batch; let n = 0; db.batch = async (l) => { if (n++ === 0) sql("UPDATE users SET name='Min' WHERE id=?", min.id); return real(l); }; try { assert.equal((await edit(min, "name", [["name"], "min", "Min"])).s, 200); } finally { db.batch = real; } assert.deepEqual(names(), ["Min", "Min"]); assert.equal(get("SELECT COUNT(*) n FROM admin_edits").n, 1);
});
await test("a workout deleted on a phone leaves a trace (x-g-…): never listed, never reachable", async () => {
  seed(); put(min, "x-g-2026-12-19-push", 1); const p = await person(min); assert.ok(p.workouts.every((w) => w.id.startsWith("g-"))); assert.equal((await edit(min, "x-g-2026-12-19-push", [["ex", "bp", 0, "kg"], 40, 41])).s, 404); assert.equal(get("SELECT value FROM udocs WHERE uid=? AND id='x-g-2026-12-19-push'", min.id).value, "1"); sql("DELETE FROM udocs WHERE id LIKE 'x-%'");
});
await test("settings that cannot be read do not stand in the way of a name", async () => {
  seed(); sql("UPDATE udocs SET value='[1' WHERE uid=? AND id='settings'", min.id); assert.equal((await edit(min, "name", [["name"], "min", "Min"])).s, 200); assert.equal(get("SELECT value FROM udocs WHERE uid=? AND id='settings'", min.id).value, "[1"); assert.equal((await boss("/api/admin/undo", { id: (await person(min)).edits[0].id })).s, 200); assert.equal(get("SELECT name FROM users WHERE id=?", min.id).name, "min"); seed();
});
await test("many corrections of one person: the page still opens with a handful of reads", async () => {
  seed(); for (let i = 0; i < 32; i++) await edit(min, "body", [["list", "2026-12-17", "kg"], i ? 50 + (i - 1) / 10 : 85.5, 50 + i / 10]); const real = db.prepare; let n = 0; db.prepare = (q) => { n++; return real(q); }; try { const p = await person(min); assert.equal(p.edits.length, 30); assert.deepEqual(p.edits.map((e) => e.live).slice(0, 2), [true, false]); } finally { db.prepare = real; } assert.ok(n < 20, n + " reads"); seed();
});
await test("values that cannot be true are refused, also when typed into the request itself", async () => {
  seed(); const before = JSON.stringify([doc(min, g), doc(min, "body"), doc(min, f), doc(min, "settings")]);
  for (const [d, p, from, vs] of [["body", ["list", "2026-12-17", "kg"], 85.5, [999, 19, "58", null, NaN, true, {}, -5]], ["settings", ["mealplan", "k"], 1800, [-1, 10001, 1800.5, "2000"]], [g, ["ex", "bp", 0, "kg"], 400, [-1, 1001, "40", [1]]], [g, ["ex", "bp", 0, "reps"], 8, [1000, 2.5, -1]], [f, ["done", "m1"], true, [1, "no", null]], [f, ["log", "x1", "p"], 9, [1001, "9"]]])
    for (const v of vs) assert.equal((await edit(min, d, [p, from, v])).s, 400, d + JSON.stringify(v));
  // one good and one bad: neither is saved
  assert.equal((await edit(min, g, [["ex", "bp", 0, "kg"], 400, 40], [["ex", "bp", 1, "kg"], 40, 9999])).s, 400);
  assert.equal(JSON.stringify([doc(min, g), doc(min, "body"), doc(min, f), doc(min, "settings")]), before); assert.equal(get("SELECT COUNT(*) n FROM admin_edits").n, 0);
});
await test("nothing else can be reached: running workout, programs, dates, ids, other documents", async () => {
  seed(); const all = () => JSON.stringify(db.raw.prepare("SELECT * FROM udocs ORDER BY uid, id").all()), before = all();
  for (const [d, p] of [["settings", ["draft", "ex"]], ["settings", ["progsRev"]], ["settings", ["mealplan", "meals"]], ["settings", ["mealplan", "__proto__"]], ["settings", ["profile", "name"]], [g, ["date"]], [g, ["prog"]], [g, ["ex", "bp", 9, "kg"]], [g, ["ex", "bp", 0, "rir"]], [g, ["ex", "__proto__", 0, "kg"]], [g, ["ex", "constructor", 0, "kg"]], [g, ["ex", "bp", "length", "kg"]],
    ["body", ["list", "2026-12-17", "d"]], ["body", ["list", "2020-01-01", "kg"]], [f, ["tgDone", "m1"]], [f, ["log", "x1", "id"]], [f, ["log", "nope", "k"]], [f, ["done", "a b"]], [f, ["done", "__proto__"]], [f, ["done", "constructor"]], ["f-2020-01-01", ["done", "m1"]], ["users", ["pw"]], ["config", ["v"]], [g, null], [g, "ex"]]) assert.equal((await edit(min, d, [p, null, 5])).s, 404, d + JSON.stringify(p));
  for (const b of [{}, { uid: min.id }, { uid: min.id, doc: g }, { uid: min.id, doc: g, changes: [] }, { uid: min.id, doc: g, changes: [null] }, { uid: min.id, doc: 5, changes: [1] }, { uid: "nobody", doc: "name", changes: [{ path: ["name"], from: "a", to: "b" }] }]) assert.ok([400, 404].includes((await boss("/api/admin/edit", b)).s), JSON.stringify(b));
  assert.equal(all(), before); assert.equal({}.polluted, undefined);
});
await test("changed on the phone meanwhile: the page is told, the phone's value stays; undo leaves it alone too", async () => {
  seed(); put(min, "body", { list: [{ d: "2026-12-17", kg: 57 }] }); assert.equal((await edit(min, "body", [["list", "2026-12-17", "kg"], 85.5, 58.5])).s, 409); assert.equal(doc(min, "body").list[0].kg, 57);
  assert.equal((await edit(min, "body", [["list", "2026-12-17", "kg"], 57, 58.5])).s, 200); put(min, "body", { list: [{ d: "2026-12-17", kg: 58 }] }); const e = (await person(min)).edits[0]; assert.equal(e.live, false); assert.equal((await boss("/api/admin/undo", { id: e.id })).s, 409); assert.equal(doc(min, "body").list[0].kg, 58);
  sql("DELETE FROM udocs WHERE uid=? AND id='body'", min.id); assert.equal((await person(min)).edits[0].live, false, "deleted there");
});
await test("a phone saving at the very same moment: both changes are kept", async () => {
  seed(); const real = db.batch; let n = 0; db.batch = async (l) => { if (n++ === 0) put(min, "body", { list: [{ d: "2026-12-10", kg: 60 }, { d: "2026-12-17", kg: 85.5 }] }); return real(l); };
  try { assert.equal((await edit(min, "body", [["list", "2026-12-17", "kg"], 85.5, 58.5])).s, 200); } finally { db.batch = real; }
  assert.equal(n, 2); assert.deepEqual(doc(min, "body").list.map((b) => b.kg), [60, 58.5]); assert.equal(get("SELECT COUNT(*) n FROM admin_edits").n, 1, "written down once");
  seed(); n = 0; db.batch = async (l) => { if (n++ === 0) put(min, "settings", { ...doc(min, "settings"), unit: "lb" }); return real(l); };
  try { assert.equal((await edit(min, "name", [["name"], "min", "มิน"])).s, 200); } finally { db.batch = real; } assert.deepEqual([doc(min, "settings").unit, doc(min, "settings").profile.name, get("SELECT COUNT(*) n FROM admin_edits").n], ["lb", "มิน", 1]);
});

await test("switch: sign-ups closed, people with an account still get in, and the app is told", async () => {
  for (const b of [{ key: "signup" }, { key: "nope", on: false }, { key: "constructor", on: false }, { key: "signup", on: "false" }, { on: false }]) assert.equal((await boss("/api/admin/switch", b)).s, 400, JSON.stringify(b));
  assert.equal((await out1("/api/auth/status")).j.off, undefined); const r = await boss("/api/admin/switch", { key: "signup", on: false }); assert.equal(r.s, 200); assert.deepEqual([r.j.switches[0].on, r.j.switches[0].at > 0, r.j.switches[1].on], [false, true, true]);
  const g = async (sub) => jar()("/api/auth/google", { credential: await token({ sub, email: sub + "@ex.com" }) });
  const s = await g("g-new"); assert.deepEqual([s.s, s.j.error], [403, "signups closed"]); assert.equal(get("SELECT 1 x FROM users WHERE gsub='g-new'"), undefined); sql("UPDATE users SET gsub='g-min' WHERE id=?", min.id);
  assert.equal((await g("g-min")).s, 200, "somebody with an account"); assert.deepEqual((await out1("/api/auth/status")).j.off, ["signup"]);
  await onTest(async () => { const n = jar(), b = { email: "new@ex.com", password: "password-n", name: "N" }; assert.equal((await n("/api/auth/signup", b)).s, 403); assert.equal((await n("/api/auth/login", { email: "min@ex.com", password: "password-min" })).s, 200); });
  await boss("/api/admin/switch", { key: "signup", on: true }); assert.equal((await g("g-new")).s, 200);
});
await test("switches: reminders on the phone and in Telegram, each on and off", async () => {
  env.__conf = null; const real = fetch, hits = []; sql("INSERT INTO config (k, v) VALUES ('TELEGRAM_BOT_TOKEN', '1:T'), ('APP_ORIGIN', ?), ('TG_HOOK_V', '2')", O);
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]), dh = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), b64 = (u) => Buffer.from(u).toString("base64url");
  sql("INSERT INTO config (k, v) VALUES ('VAPID_PUBLIC_KEY', ?), ('VAPID_PRIVATE_JWK', ?), ('VAPID_SUBJECT', 'mailto:a@ex.com')", b64(await crypto.subtle.exportKey("raw", kp.publicKey)), JSON.stringify(await crypto.subtle.exportKey("jwk", kp.privateKey)));
  const sub = async (j, n) => j("/api/push/subscribe", { endpoint: "https://push.test/" + n, keys: { p256dh: b64(await crypto.subtle.exportKey("raw", dh.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } });
  globalThis.fetch = async (u) => { u = String(u.url || u); hits.push(u.startsWith("https://push.test/") ? "push:" + u.slice(18) : /send(Message|Photo)$/.test(u) ? "tg" : "other"); return new Response(JSON.stringify({ ok: true, result: {} }), { status: u.startsWith("https://push") ? 201 : 200 }); };
  try {
    seed(); for (const [j, n] of [[boss, "boss"], [min, "min"]]) assert.equal((await sub(j, n)).s, 200); sql("INSERT INTO tg (uid, tid, chat, lang, days, time, created) VALUES (?, '42', '42', 'th', '[]', '18:00', 1)", min.id);
    // min: Telegram and the phone; boss: the phone only. Breakfast of the default menu, 08:00 in Bangkok, a different day each time
    put(min, "settings", { profile: { name: "min" } }); let d = 0; const run = async () => { hits.length = 0; await remind(env, Date.UTC(2027, 0, 10 + d++, 1, 0)); return hits.filter((h) => h !== "other").sort(); }, sw = (key, on) => boss("/api/admin/switch", { key, on });
    assert.deepEqual(await run(), ["push:boss", "tg"], "all on: Telegram replaces the phone for that account");
    await sw("telegram", false); assert.deepEqual(await run(), ["push:boss", "push:min"], "Telegram off: the phone instead"); assert.equal((await min("/api/tg/code", {})).s, 503); assert.equal((await min("/api/tg/test", {})).s, 503); assert.deepEqual([(await min("/api/tg")).j.off, (await min("/api/tg")).j.linked], [true, true], "the link stays");
    await sw("push", false); assert.deepEqual(await run(), [], "both off"); assert.equal((await sub(boss, "boss2")).s, 503); assert.equal((await boss("/api/push/test", {})).s, 503); assert.deepEqual((await min("/api/auth/status")).j.off, ["push", "telegram"]);
    await sw("telegram", true); assert.deepEqual(await run(), ["tg"], "phones off: Telegram only"); await sw("push", true); assert.deepEqual(await run(), ["push:boss", "tg"], "on again: nobody has to subscribe again");
    const hook = await jar()("/api/tg/webhook", { message: {} }); assert.equal(hook.s, 401, "the webhook still wants its secret");
  } finally { globalThis.fetch = real; }
});
await test("new features: the platform's setting counts until the owner has pressed the switch, then the owner's; the app hears it", async () => {
  const st = async () => (await min("/api/auth/status")).j, sw = (key, on) => boss("/api/admin/switch", { key, on }); env.FEATURES = "safe,step"; assert.deepEqual((await st()).features, ["step", "safe"]); assert.equal((await st()).off, undefined, "a closed new feature is not 'paused'");
  await sw("easy", true); await sw("safe", false); assert.deepEqual((await st()).features, ["step", "easy"]); env.FEATURES = ""; assert.deepEqual((await st()).features, ["easy"]);
  env.FEATURES = "step,safe,easy,food,offline"; assert.deepEqual((await st()).features, ["step", "easy", "food", "offline"], "all open on the platform; safe stays as the owner pressed it"); await sw("offline", false); assert.deepEqual((await st()).features, ["step", "easy", "food"]); env.FEATURES = "";
  await sw("delete", true); assert.equal((await st()).me.del, "on"); await sw("delete", false); assert.equal((await st()).me.del, "off"); assert.equal((await min("/api/me/delete", { uid: min.id })).s, 403); assert.equal((await st()).off, undefined);
  sql("DELETE FROM config WHERE k LIKE 'SW%'");
});
await test("kcal target: never under the app's own minimum while that switch is on", async () => {
  await boss("/api/admin/switch", { key: "safe", on: true }); const K = (to, from = 1800) => edit(min, "settings", [["mealplan", "k"], from, to]);
  seed(); assert.equal((await person(min)).targets.min, 1200); assert.equal((await K(1199)).s, 400); assert.equal((await K(1200)).s, 200);
  seed(); put(min, "settings", { ...doc(min, "settings"), profile: { sex: "m", age: 30 } }); assert.equal((await person(min)).targets.min, 1500); assert.equal((await K(1400)).s, 400);
  put(min, "settings", { ...doc(min, "settings"), profile: { sex: "m", age: 16 } }); assert.equal((await person(min)).targets.min, 0); await boss("/api/admin/switch", { key: "safe", on: false }); seed(); assert.equal((await K(900)).s, 200); seed(); sql("DELETE FROM config WHERE k LIKE 'SW%'");
});
await test("switches: every one has its words, and a broken row counts as the default", async () => {
  for (const [k, s] of Object.entries(SWITCHES)) for (const x of ["name", "about", "off"]) assert.ok(s[x], k + x); sql("INSERT OR REPLACE INTO config (k, v) VALUES ('SW_push', '{oops')"); assert.equal((await boss("/api/admin/overview")).j.switches[1].on, true); sql("DELETE FROM config WHERE k='SW_push'");
});

await test("community is gone, its old rows are still there", async () => {
  sql("INSERT INTO plans (id, uid, kind, title, data, created, updated) VALUES ('s12345', ?, 'meal', 'T', '{}', 1, 1)", min.id); sql("INSERT INTO comments (id, pid, uid, body, created) VALUES ('c12345', 's12345', ?, 'hi', 1)", min.id); sql("INSERT INTO follows VALUES (?, ?, 1)", boss.id, min.id);
  for (const [p, b, method] of [["/api/plans"], ["/api/plans/s12345"], ["/api/plans/s12345", undefined, "DELETE"], ["/api/plans/s12345/comments"], ["/api/comments/c12345", undefined, "DELETE"], ["/api/people"], ["/api/people/" + min.id], ["/api/feed"], ["/api/me/privacy", { acts: false }, "PUT"], ["/api/report", {}]]) assert.equal((await min(p, b, { method })).s, 404, p);
  assert.deepEqual([(await boss("/api/admin/reports")).s, (await boss("/api/admin/hide", { kind: "plan", id: "s12345" })).s], [404, 404]);
  assert.deepEqual(["plans", "comments", "follows"].map((t) => get(`SELECT COUNT(*) n FROM ${t}`).n), [1, 1, 1]);
  assert.equal((await min("/api/me/profile", { name: "มิน", bio: "x" }, { method: "PUT" })).s, 200); assert.equal((await min("/api/auth/status")).j.me.name, "มิน");
});
console.log(out.length ? `${out.length} failed: ${out.join(" · ")}` : "all passed"); process.exit(out.length ? 1 : 0);
