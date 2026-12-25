// What you log is never lost: offline, a closed app, two phones, signing out, a full phone, two tabs.
// Real pages against the real document routes (tests/sync-server.mjs). Run: node tests/sync.mjs [text in a test's name]
// All tests at once would take minutes: the file starts itself 4 times and shares them out.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { startServer } from "./sync-server.mjs";
import { edit, undo } from "../src/admin-data.js";
import { init } from "../src/db.js";
const { chromium } = createRequire(import.meta.url)("playwright");

import { spawn } from "node:child_process";
const only = process.argv[2], part = process.env.SYNC_PART;
if (!only && part === undefined) {
  const codes = await Promise.all([0, 1, 2, 3].map((n) => new Promise((res) => spawn(process.execPath, ["--no-warnings", process.argv[1]], { stdio: "inherit", env: { ...process.env, SYNC_PART: String(n) } }).on("exit", res))));
  process.exit(codes.some((c) => c !== 0) ? 1 : 0);
}
let nth = 0;
const fails = [], b = await chromium.launch();
const PROFILE = { sex: "m", age: 30, h: 170, w: 70, goal: "keep", act: "mid", at: 1 };
const sets = (kg, ...reps) => reps.map((r) => ({ kg, reps: r }));
let S, open = [];
// a phone: its own storage, signed in as uid
async function phone(uid = "u1", seed) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addCookies([{ name: "who", value: uid, url: S.url }]);
  const ph = { ctx, errs: [], async start(wait = true) {
    if (ph.p) await ph.p.close();
    const p = ph.p = await ctx.newPage();
    p.on("pageerror", (e) => ph.errs.push(e.message));
    await p.goto(S.url + "/"); await p.waitForFunction(() => typeof cloudLoad === "function" && typeof renderHome === "function" && typeof gsRefresh === "function");
    if (wait) await p.waitForFunction(() => /ครบแล้ว|ซิงก์แล้ว|All sent|Synced/.test(document.getElementById("sync").textContent), null, { timeout: 8000 });
    return p; },
    net: async (on) => { await ctx.setOffline(!on); },
    ev: (f, a) => ph.p.evaluate(f, a) };
  await ctx.addInitScript((s) => { try { if (!localStorage.getItem("lang")) localStorage.setItem("lang", "th"); if (s && !document.cookie.includes("seeded=1")) { document.cookie = "seeded=1; path=/"; for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } } catch (e) {} }, { uid, ...(seed || {}) });
  open.push(ph); return ph;
}
const eat = (ph, id, on = true, day) => ph.ev(([id, on, day]) => { const d = day || TODAY; food[d] = food[d] || { done: {}, tags: {} }; const D = DAY; DAY = d; food[d].done[id] = on; save("mealcheck", food); DAY = D; }, [id, on, day]);
const addLog = (ph, prog, ex, date) => ph.ev(([prog, ex, date]) => { logs = logs.filter((l) => !(l.date === (date || TODAY) && l.prog === prog)); logs.push({ date: date || TODAY, prog, ex, names: Object.fromEntries(Object.keys(ex).map((k) => [k, "Ex " + k])), pn: "Prog " + prog }); logs.sort((a, c) => a.date.localeCompare(c.date)); save("gymlog", logs); }, [prog, ex, date]);
const today = (ph) => ph.ev(() => TODAY);
const settle = async (ph, ms = 1600) => { await ph.p.waitForTimeout(ms); };
const until = async (f, what, ms = 9000) => { const t0 = Date.now(); for (;;) { let v; try { v = await f(); } catch (e) { v = false; } if (v) return v; if (Date.now() - t0 > ms) throw new Error("never happened: " + what); await new Promise((r) => setTimeout(r, 100)); } };
const line = (ph) => ph.ev(() => { const e = document.getElementById("net-line"); return e && !e.hidden ? e.textContent.trim() : ""; });
const row = (ph) => ph.ev(() => document.getElementById("sync").textContent);
const claimsSent = async (ph) => /ครบแล้ว|ซิงก์แล้ว/.test(await row(ph));
async function tc(name, fn) {
  if (only ? !name.includes(only) : nth++ % 4 !== +part) return;
  S = await startServer(); open = [];
  for (const u of ["u1", "u2"]) S.seed(u, "settings", { profile: PROFILE, unit: "kg", scheme: 4, restCfg: {} });
  try { await fn(); const e = open.flatMap((p) => p.errs); if (e.length) throw new Error("page errors: " + e.join(" | ")); console.log("ok", name); }
  catch (e) { fails.push(name); console.log("FAIL", name, "→", String(e.message).split("\n").slice(0, 6).join(" / ")); }
  finally { for (const p of open) await p.ctx.close(); S.close(); }
}

/* ---- the four ways data was really lost (review 2026-12-25) ---- */
await tc("1 change to a synced day while offline survives closing the app", async () => {
  const a = await phone(); await a.start(); const d = await today(a);
  await eat(a, "m1"); await until(() => S.doc("u1", "f-" + d)?.done.m1, "first tick reaches the server");
  await a.net(false); await eat(a, "m2"); await eat(a, "m1", false); await settle(a, 1200);
  assert.equal(await claimsSent(a), false, "never 'all sent' while something waits");
  await a.p.close(); a.p = null; await a.net(true); await a.start();
  assert.deepEqual(await a.ev(() => [!!food[TODAY].done.m1, !!food[TODAY].done.m2]), [false, true], "phone keeps the tick and the untick");
  await until(() => { const v = S.doc("u1", "f-" + d).done; return v.m2 && !v.m1; }, "server gets both");
});
await tc("2 a phone left open cannot cut a finished workout of 8 sets to 2", async () => {
  const a = await phone(), z = await phone(); await z.start(); await a.start(); const d = await today(a);
  await z.net(false); await addLog(z, "push", { bench: sets(40, 10, 10) });
  await addLog(a, "push", { bench: sets(40, 10, 10, 9, 9), fly: sets(20, 12, 12, 12, 12) });
  await until(() => S.doc("u1", `g-${d}-push`), "8 sets on the server");
  await z.net(true); await z.ev(() => save("gymlog", logs)); await settle(z, 3000); await z.start(false); await settle(z, 2500);   // the old copy is sent late
  const v = S.doc("u1", `g-${d}-push`).ex; assert.equal(v.bench.length + v.fly.length, 8, "still 8 sets");
  await until(async () => (await z.ev(() => logs.find((l) => l.date === TODAY && l.prog === "push").ex.bench.length)) === 4, "the other phone shows them too");
});
await tc("3 undoing a saved workout asks first", async () => {
  const a = await phone(); await a.start(); await addLog(a, "push", { bench: sets(40, 10, 10) });
  const del = async () => { await a.ev(() => openDoneItem("push")); await a.p.locator('#gen-body [data-dm="del"]').click(); };
  await del(); const ask = a.p.locator("#tx-ask"); assert.ok(await ask.isVisible(), "asks"); assert.match(await ask.textContent(), /ลบ workout/); assert.match(await ask.textContent(), /2 เซ็ต/);
  await ask.locator("[data-keep]").click(); assert.equal(await a.ev(() => logs.length), 1, "keep = still there");
  await del(); await a.p.locator("#tx-ask [data-drop]").click(); assert.equal(await a.ev(() => logs.length), 0, "delete = gone");
  const d = await today(a); await until(() => !S.doc("u1", `g-${d}-push`), "gone on the server");
});
await tc("4 opened while the data call fails, tick, sign out: warned, and nothing is wiped", async () => {
  let down = true; const a = await phone(); S.hook = (q, u) => (down && u.pathname === "/api/docs" ? "drop" : null);
  await a.start(false); await settle(a, 800); await eat(a, "m3"); await settle(a, 1200);
  assert.equal(await claimsSent(a), false); assert.match(await row(a), /รอส่ง 1/);
  await a.ev(() => { location.hash = "more"; }); const out = a.p.locator("[data-logout]"); await out.click(); await out.click();
  const ask = a.p.locator("#tx-ask"); await ask.waitFor({ state: "visible" }); assert.match(await ask.textContent(), /ยังไม่ได้ส่ง 1/);
  await ask.locator("[data-keep]").click(); assert.equal(await a.ev(() => food[TODAY].done.m3), true, "still here");
  down = false; const d = await today(a); await until(() => S.doc("u1", "f-" + d)?.done.m3, "sent once the server answers", 20000);
  await out.click(); await out.click(); await until(() => a.ev(() => localStorage.getItem("uid") === null && !document.getElementById("login").hidden && !/m3/.test(localStorage.getItem("mealcheck") || "")), "signed out and cleared");
});

/* ---- what the person sees ---- */
await tc("5 the line: only while something is wrong, counts sets, goes away by itself", async () => {
  const a = await phone(); await a.start(); assert.equal(await line(a), "", "nothing when all is well");
  await a.net(false); await until(async () => /ไม่มีเน็ต/.test(await line(a)), "offline line"); assert.match(await line(a), /ใช้ต่อได้/);
  await addLog(a, "push", { bench: sets(40, 10, 10) }); await until(async () => /เก็บในเครื่องแล้ว รอส่ง 2 เซ็ต/.test(await line(a)), "2 sets waiting");
  await eat(a, "m1"); await until(async () => /รอส่ง 3 รายการ/.test(await line(a)), "3 items waiting");
  for (const v of ["food", "gym", "stats", "more"]) { await a.ev((v) => { location.hash = v; }, v); await a.p.waitForTimeout(80); assert.ok(await a.p.locator("#net-line").isVisible(), "line on " + v); }
  await a.net(true); await until(async () => (await line(a)) === "" && (await claimsSent(a)), "line gone after sending");
  assert.match(await a.ev(() => document.getElementById("toast").textContent), /ส่งครบแล้ว/);
});
await tc("6 the server answers with errors: waits, tries again, one refused item does not hold the others", async () => {
  let bad = true; const a = await phone(); await a.start(); const d = await today(a);
  S.hook = (q, u) => (bad && q.method === "PUT" && u.pathname.includes("/f-") ? { status: 500 } : null);
  await eat(a, "m1"); await until(async () => /รอส่ง 1/.test(await line(a)), "waiting line"); assert.equal(await claimsSent(a), false);
  bad = false; await until(() => S.doc("u1", "f-" + d), "sent by itself", 15000);
  S.hook = (q, u) => (q.method === "PUT" && u.pathname.includes("/f-") ? { status: 413 } : null);
  await eat(a, "m2"); await addLog(a, "push", { bench: sets(40, 10) }); await until(() => S.doc("u1", `g-${d}-push`), "the workout is sent all the same"); assert.equal(await claimsSent(a), false);
});
await tc("7 phone storage full: never says it is kept on the phone", async () => {
  const a = await phone(); await a.start(); await a.net(false);
  await a.ev(() => { const o = Storage.prototype.setItem; window.__full = true; Storage.prototype.setItem = function (k, v) { if (window.__full) throw new DOMException("full", "QuotaExceededError"); return o.call(this, k, v); }; });
  await eat(a, "m1"); await until(async () => (await line(a)) !== "" && /เก็บไม่ได้/.test(await line(a)), "says it could not be kept"); assert.doesNotMatch(await line(a), /เก็บในเครื่องแล้ว/);
  await a.net(true); const d = await today(a); await until(() => S.doc("u1", "f-" + d)?.done.m1, "sent all the same");
});

/* ---- two phones ---- */
for (const first of ["a", "b"]) await tc(`8 two phones offline at once, ${first} comes back first: both keep everything`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); const d = await today(a);
  await eat(a, "m1"); await until(() => S.doc("u1", "f-" + d), "base day"); await z.start();
  await a.net(false); await z.net(false);
  await eat(a, "m2"); await eat(a, "m1", false); await eat(z, "m3"); await addLog(a, "push", { bench: sets(40, 10, 10) }); await addLog(z, "push", { fly: sets(20, 12) }); await addLog(z, "pull", { row: sets(50, 8) });
  await a.ev(() => { BODY.push({ d: "2026-01-01", kg: 70 }); save("body", BODY); }); await z.ev(() => { BODY.push({ d: "2026-01-02", kg: 71 }); save("body", BODY); restCfg.bench = 120; save("restcfg", restCfg); });
  const [x, y] = first === "a" ? [a, z] : [z, a]; await x.net(true); await until(() => claimsSent(x), "first sent"); await y.net(true); await until(() => claimsSent(y), "second sent");
  await x.start(); await y.start();
  const want = { m1: false, m2: true, m3: true };
  for (const ph of [a, z]) assert.deepEqual(await ph.ev(() => ({ f: { m1: !!food[TODAY].done.m1, m2: !!food[TODAY].done.m2, m3: !!food[TODAY].done.m3 }, push: Object.keys(logs.find((l) => l.prog === "push").ex).sort(), pull: logs.filter((l) => l.prog === "pull").length, body: BODY.map((r) => r.d).sort(), rest: restCfg.bench })), { f: want, push: ["bench", "fly"], pull: 1, body: ["2026-01-01", "2026-01-02"], rest: 120 });
  assert.deepEqual(S.doc("u1", "body").list.length, 2);
});
for (const pick of ["other", "mine"]) await tc(`9 same exercise written differently on two phones: asks, keeps the one picked (${pick})`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); const d = await today(a), id = `g-${d}-push`;
  await z.net(false); await addLog(z, "push", { bench: sets(45, 8, 8), fly: sets(20, 12) });
  await addLog(a, "push", { bench: sets(40, 10, 10, 9), dip: sets(0, 9) }); await until(() => S.doc("u1", id), "a sent");
  await z.net(true); const pk = z.p.locator("#gen-body [data-pick]"); await pk.first().waitFor({ state: "visible", timeout: 9000 });
  assert.equal(S.doc("u1", id).ex.bench.length, 3, "nothing overwritten while asking"); assert.equal(await claimsSent(z), false);
  assert.match(await z.p.locator("#gen-body").textContent(), /สองเครื่องจดไม่เหมือนกัน/); assert.equal(await pk.count(), 2);
  assert.equal(await z.p.locator('#gen-body [data-pick][aria-checked="true"]').getAttribute("data-pick"), "other", "the longer one is picked beforehand");
  // closed without an answer → still waiting, tap the line to get the question back
  await z.p.locator("#gen-body [data-gen-close]").click(); await until(async () => /ไม่เหมือนกัน/.test(await line(z)), "line keeps saying so"); await z.p.locator("#net-line").click();
  await z.p.locator(`#gen-body [data-pick="${pick}"]`).click(); await z.p.locator("#gen-body [data-use]").click();
  await until(() => claimsSent(z), "sent after the answer"); const v = S.doc("u1", id).ex;
  assert.deepEqual(Object.keys(v).sort(), ["bench", "dip", "fly"], "the other exercises are put together"); assert.deepEqual(v.bench, pick === "other" ? sets(40, 10, 10, 9) : sets(45, 8, 8));
  await a.start(); assert.deepEqual(await a.ev(() => logs.find((l) => l.prog === "push").ex.bench.length), pick === "other" ? 3 : 2);
});
await tc("10 one phone deletes a workout, the other changed it: kept", async () => {
  const a = await phone(), z = await phone(); await a.start(); await addLog(a, "push", { bench: sets(40, 10) }); const d = await today(a), id = `g-${d}-push`; await until(() => S.doc("u1", id), "sent"); await z.start();
  await a.net(false); await a.ev(() => openDoneItem("push")); await a.p.locator('#gen-body [data-dm="del"]').click(); await a.p.locator("#tx-ask [data-drop]").click();
  await addLog(z, "push", { bench: sets(40, 10, 9) }); await until(() => S.doc("u1", id).ex.bench.length === 2, "edit sent");
  await a.net(true); await until(() => claimsSent(a), "a settled"); assert.equal(S.doc("u1", id).ex.bench.length, 2); assert.equal(await a.ev(() => logs.length), 1, "back on the phone that deleted it");
  // the other order: deleted on the server first, edited offline → the edit is kept
  await z.start(); await z.net(false); await addLog(z, "push", { bench: sets(42, 10, 9, 8) }); await a.start(); await a.ev(() => openDoneItem("push")); await a.p.locator('#gen-body [data-dm="del"]').click(); await a.p.locator("#tx-ask [data-drop]").click();
  await until(() => !S.doc("u1", id), "deleted"); await z.net(true); await until(() => S.doc("u1", id)?.ex.bench.length === 3, "the edit is kept");
});
await tc("11 a delete made offline is remembered after closing", async () => {
  const a = await phone(); await a.start(); await addLog(a, "push", { bench: sets(40, 10) }); const d = await today(a), id = `g-${d}-push`; await until(() => S.doc("u1", id), "sent");
  await a.net(false); await a.ev(() => openDoneItem("push")); await a.p.locator('#gen-body [data-dm="del"]').click(); await a.p.locator("#tx-ask [data-drop]").click(); await settle(a, 1000);
  await a.p.close(); a.p = null; await a.net(true); await a.start(); assert.equal(await a.ev(() => logs.length), 0); await until(() => !S.doc("u1", id), "deleted on the server");
});
await tc("12 a meal ticked from Telegram while the app is open is kept, and shows when coming back", async () => {
  const a = await phone(); await a.start(); const d = await today(a); await eat(a, "m1"); await until(() => S.doc("u1", "f-" + d), "sent");
  await S.eat("u1", d, "m2"); await eat(a, "m3"); await until(() => { const v = S.doc("u1", "f-" + d).done; return v.m1 && v.m2 && v.m3; }, "three ticks on the server");
  await until(() => a.ev(() => food[TODAY].done.m2 === true), "the app has it");
  await S.eat("u1", d, "m4"); await a.ev(() => { window.dispatchEvent(new Event("focus")); syncBack(true); }); await until(() => a.ev(() => food[TODAY].done.m4 === true), "loaded when coming back");
});
await tc("13 programs, meal plan, profile change on different phones: each part keeps its own change", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); await a.net(false); await z.net(false);
  await a.ev(() => { PROGS.push.name = "Push NEW"; saveProgs(); }); await z.ev(() => { PROGS.pull.name = "Pull NEW"; saveProgs(); PROFILE = { ...PROFILE, w: 81 }; save("profile", PROFILE); MP = { meals: JSON.parse(JSON.stringify(MEALS)), k: 1999, p: 150 }; mpApply(); save("mealplan", MP); });
  await a.net(true); await until(() => claimsSent(a), "a"); await z.net(true); await until(() => claimsSent(z), "z"); await a.start();
  for (const ph of [a, z]) assert.deepEqual(await ph.ev(() => [PROGS.push.name, PROGS.pull.name, PROFILE.w, MP.k]), ["Push NEW", "Pull NEW", 81, 1999]);
});
await tc("14 a running workout: sets ticked on this phone stay when the other phone sends something else", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start();
  await a.ev(() => { draft = { prog: "push", day: TODAY, started: 1, ex: { "chest-press": [{ kg: 40, reps: 10, ok: true }, { kg: 40, reps: "", ok: false }] } }; save("gymdraft", draft); });
  await until(() => S.doc("u1", "settings").draft?.ex?.["chest-press"]?.[0]?.ok, "draft sent");
  await z.ev(() => { restCfg.x = 99; save("restcfg", restCfg); }); await until(() => S.doc("u1", "settings").restCfg.x === 99, "z sent");
  assert.ok(S.doc("u1", "settings").draft.ex["chest-press"][0].ok, "z did not wipe the running workout");
  await a.ev(() => { draft.ex["chest-press"][1] = { kg: 40, reps: 9, ok: true }; save("gymdraft", draft); }); await until(() => S.doc("u1", "settings").draft.ex["chest-press"][1].ok, "second set sent"); assert.equal(S.doc("u1", "settings").restCfg.x, 99);
  await a.start(); assert.equal(await a.ev(() => draft.ex["chest-press"].filter((r) => r.ok).length), 2);
});
await tc("15 nothing is swapped under an open sheet or editor", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start();
  await a.ev(() => openGen("x", "<p>open</p>")); const d = await today(a); await eat(z, "m1"); await until(() => S.doc("u1", "f-" + d), "z sent");
  await eat(a, "m2"); await settle(a, 2500); assert.equal(await a.ev(() => !!food[TODAY].done.m1), false, "waits while the sheet is open"); assert.ok(S.doc("u1", "f-" + d).done.m1, "and does not overwrite");
  await a.ev(() => closeGen()); await until(() => { const v = S.doc("u1", "f-" + d).done; return v.m1 && v.m2; }, "both after closing"); await a.ev(() => syncBack(true)); await until(() => claimsSent(a), "level");
  await a.ev(() => { txBegin("pm"); PROGS.push.name = "HALF DONE"; txTouch("progs"); restCfg.q = 1; save("restcfg", restCfg); }); await until(() => S.doc("u1", "settings").restCfg?.q === 1, "sent"); assert.notEqual(S.doc("u1", "settings").progs.push.name, "HALF DONE", "an edit that is not saved is not sent");
});

/* ---- accounts, tabs, first start, old pages ---- */
await tc("16 opening with the data call down does not start the first-run setup for a person who has a plan", async () => {
  let down = true; S.hook = (q, u) => (down && u.pathname === "/api/docs" ? { status: 500 } : null); S.seed("u1", "settings", { profile: PROFILE, unit: "lb", scheme: 4, progs: { mine: { name: "Mine", ex: [{ id: "bench", n: "Bench", s: 3, r: "8-12", u: "kg" }], loc: "gym" } }, progsRev: 5 });
  const a = await phone(); await a.start(false); await settle(a, 1500); assert.ok(await a.ev(() => document.getElementById("onb").hidden), "no setup"); down = false;
  await until(() => a.ev(() => !!PROGS.mine && unit === "lb"), "their plan arrives", 20000); await settle(a, 1500); assert.ok(S.doc("u1", "settings").progs.mine, "still on the server");
  await a.start(); assert.equal(await a.ev(() => unit), "lb");
});
await tc("17 another account on this phone: unsent items of the first are not mixed in, and it asks before clearing", async () => {
  const a = await phone("u1"); await a.start(); await a.net(false); await eat(a, "m1"); await settle(a, 1000); await a.p.close(); a.p = null; await a.net(true);
  await a.ctx.addCookies([{ name: "who", value: "u2", url: S.url }]); await a.start(false); const ask = a.p.locator("#tx-ask"); await ask.waitFor({ state: "visible" }); assert.match(await ask.textContent(), /ยังไม่ได้ส่ง 1/);
  assert.equal(S.env.DB.raw.prepare("SELECT COUNT(*) n FROM udocs WHERE uid = 'u2'").get().n, 1, "u2 untouched while asking"); await ask.locator("[data-drop]").click();
  await until(() => a.ev(() => localStorage.getItem("uid") === "u2" && !Object.keys((food[TODAY] || {}).done || {}).length), "cleared for the second account"); await settle(a, 1500); const d = await today(a); assert.equal(S.doc("u2", "f-" + d), null, "nothing of u1 in u2");
});
await tc("18 a page of the first account left open cannot write into the second", async () => {
  const a = await phone("u1"); await a.start(); await a.ctx.addCookies([{ name: "who", value: "u2", url: S.url }]); await eat(a, "m5"); await settle(a, 2500); const d = await today(a); assert.equal(S.doc("u2", "f-" + d), null);
});
await tc("19 two tabs of one browser keep each other's changes", async () => {
  const a = await phone(); const p1 = await a.start(); const p2 = await a.ctx.newPage(); await p2.goto(S.url + "/"); await p2.waitForFunction(() => /ครบแล้ว|ซิงก์แล้ว/.test(document.getElementById("sync").textContent));
  const tick = (p, id) => p.evaluate((id) => { food[TODAY].done[id] = true; save("mealcheck", food); }, id); const d = await today(a);
  await tick(p1, "m1"); await until(() => S.doc("u1", "f-" + d)?.done.m1, "tab 1"); await tick(p2, "m2"); await until(() => { const v = S.doc("u1", "f-" + d).done; return v.m1 && v.m2; }, "tab 2 added");
  await p1.close(); await p2.close(); a.p = null; await a.start(); assert.deepEqual(await a.ev(() => [food[TODAY].done.m1, food[TODAY].done.m2]), [true, true]); await settle(a, 1200); assert.ok(S.doc("u1", "f-" + d).done.m1);
});
await tc("20 first start after the update: the server copy as before, plus what only this phone has", async () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); S.seed("u1", "f-" + d, { date: d, done: { m1: true }, tags: {} }); S.seed("u1", "g-2026-01-01-push", { date: "2026-01-01", prog: "push", ex: { bench: sets(50, 5) } });
  const a = await phone("u1", { mealcheck: { [d]: { done: { m2: true }, tags: {} } }, gymlog: [{ date: "2026-01-01", prog: "push", ex: { bench: sets(40, 5) } }, { date: "2026-01-02", prog: "pull", ex: { row: sets(40, 5) } }] }); await a.start();
  assert.deepEqual(await a.ev(() => [Object.keys(food[TODAY].done).sort().join(), logs.length, logs[0].ex.bench[0].kg]), ["m1,m2", 2, 50]); await until(() => S.doc("u1", "g-2026-01-02-pull") && S.doc("u1", "f-" + d).done.m2, "the phone's own go up");
});
await tc("21 an old open page (sends no version) still saves, and the new app takes it in", async () => {
  const a = await phone(); await a.start(); const d = await today(a); await eat(a, "m1"); await until(() => S.doc("u1", "f-" + d), "sent");
  await fetch(`${S.url}/api/docs/f-${d}`, { method: "PUT", headers: { cookie: "who=u1", "content-type": "application/json" }, body: JSON.stringify({ date: d, done: { m1: true, m9: true }, tags: {} }) });
  await eat(a, "m2"); await until(() => { const v = S.doc("u1", "f-" + d).done; return v.m1 && v.m2 && v.m9; }, "all three");
});
await tc("22 the answer to a save is lost on the way: no question, no double", async () => {
  const a = await phone(); await a.start(); const d = await today(a), id = `g-${d}-push`; let drop = true; S.after = (q, u) => (drop && q.method === "PUT" && u.pathname.includes("/g-") ? ((drop = false), "drop") : null);
  await addLog(a, "push", { bench: sets(40, 10) }); await until(() => S.doc("u1", id), "stored"); await addLog(a, "push", { bench: sets(45, 10, 9) }); await until(async () => (await claimsSent(a)) && S.doc("u1", id).ex.bench.length === 2, "second version sent", 15000);
  assert.ok(await a.ev(() => document.getElementById("gen-sheet").hidden), "no question"); assert.equal(S.doc("u1", id).ex.bench[0].kg, 45);
});
await tc("23 undo takes back only this tap, not what came in from the other phone", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); const d = await today(a);
  await a.ev(() => { userAt = Date.now(); undoMs = 20000; logs.push({ date: TODAY, prog: "legs", ex: { squat: [{ kg: 60, reps: 5 }] } }); save("gymlog", logs); }); await until(() => S.doc("u1", `g-${d}-legs`), "sent");
  await addLog(z, "pull", { row: sets(50, 8) }); await until(() => S.doc("u1", `g-${d}-pull`), "z sent"); await a.ev(() => syncBack(true)); await until(() => a.ev(() => logs.some((l) => l.prog === "pull")), "a has it");
  await a.ev(() => undoRun()); assert.deepEqual(await a.ev(() => logs.map((l) => l.prog)), ["pull"]); await until(() => !S.doc("u1", `g-${d}-legs`), "undone on the server"); assert.ok(S.doc("u1", `g-${d}-pull`));
});
await tc("24 the line does not move what is being pressed", async () => {
  const a = await phone(); await a.start(); await a.ev(() => { location.hash = "more"; }); await a.p.waitForTimeout(300);
  const y = () => a.ev(() => document.querySelector("#v-more [data-act=\"io\"]").getBoundingClientRect().top);
  await a.ev(() => document.querySelector("#v-more [data-act=\"io\"]").scrollIntoView({ block: "start" })); await a.p.waitForTimeout(500); const y0 = await y(); assert.ok(await a.ev(() => appScroll().scrollTop > 0), "scrolled");
  await a.ev(() => window.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); await a.net(false); await eat(a, "m1"); await a.p.waitForTimeout(700); assert.equal(await y(), y0, "held while a finger is down");
  await a.ev(() => window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }))); await until(async () => /รอส่ง/.test(await line(a)), "then shown"); await a.p.waitForTimeout(200); assert.ok(Math.abs((await y()) - y0) < 2, `scrolled content stays put (${y0} → ${await y()})`);
});

/* ---- found by the review of this change ---- */
const work = (n, o = {}) => ({ prog: "push", started: 5, ex: { "chest-press": Array.from({ length: n }, (_, i) => ({ kg: 40, reps: 10 - i, ok: true })) }, ...o }), nowDay = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const ticked = (ph) => ph.ev(() => { const s = dayStash[TODAY], n = (d) => Object.values((d && d.ex) || {}).flat().filter((r) => r.ok).length; return Math.max(n(draft), n(s && s.draft)); }), sentSets = () => Object.values(S.doc("u1", "settings").draft?.ex || {}).flat().filter((r) => r.ok).length;
for (const n of [0, 1]) await tc(`26 first start after the update: a running workout of 3 sets stays (the server has ${n})`, async () => {
  const day = nowDay(); S.seed("u1", "settings", { profile: PROFILE, unit: "kg", scheme: 4, restCfg: {}, draft: n ? work(n, { day }) : { prog: "push" } });
  const a = await phone("u1", { gymdraft: work(3, { day }), profile: PROFILE, scheme: "4" }); await a.start(); assert.equal(await ticked(a), 3); await until(() => sentSets() === 3, "all 3 on the server");
});
for (const close of [false, true]) await tc(`27 a save is stored but its answer lost, then corrected${close ? " after closing the app" : ""}: the correction stands, no question`, async () => {
  const a = await phone(); await a.start(); const d = await today(a), f = "f-" + d, g = `g-${d}-push`; await eat(a, "m0"); await addLog(a, "pull", { row: sets(40, 10) }); await until(() => S.doc("u1", f) && S.doc("u1", `g-${d}-pull`), "base");
  let lose = true; S.after = (q) => (lose && q.method === "PUT" ? { status: 502 } : null);
  await eat(a, "m1"); await addLog(a, "push", { bench: sets(40, 10) }); await addLog(a, "pull", { row: sets(45, 10) }); await until(() => S.doc("u1", f).done.m1, "stored, answer lost"); await until(async () => /รอส่ง/.test(await line(a)), "phone thinks it waits");
  lose = "first"; S.hook = (q, u) => (lose && u.pathname === "/api/docs" ? { status: 500 } : null); S.after = null; await until(async () => S.doc("u1", g) && S.doc("u1", `g-${d}-pull`).ex.row[0].kg === 45, "the others stored too", 15000).catch(() => {});
  await a.net(false); await eat(a, "m1", false); await addLog(a, "push", { bench: sets(42, 10) }); await addLog(a, "pull", { row: sets(40, 10) }); await settle(a, 1000); lose = false;
  if (close) { await a.p.close(); a.p = null; } await a.net(true); if (close) await a.start(false); await until(() => claimsSent(a), "all sent", 20000); await settle(a, 600);
  assert.equal(!!S.doc("u1", f).done.m1, false, "unticked stays unticked"); assert.equal(S.doc("u1", g).ex.bench[0].kg, 42); assert.equal(S.doc("u1", `g-${d}-pull`).ex.row[0].kg, 40); assert.ok(await a.ev(() => document.getElementById("gen-sheet").hidden), "no question");
});
await tc("28 signing out while a load hangs: the fresh tick is asked about, and nothing says all sent", async () => {
  const a = await phone(); await a.start(); let hang = true; S.hook = async (q, u) => { if (hang && u.pathname === "/api/docs") while (hang) await new Promise((r) => setTimeout(r, 50)); return null; };
  await a.ev(() => { syncBack(true); }); await a.p.waitForTimeout(300); await eat(a, "m1"); await a.p.waitForTimeout(100); assert.equal(await claimsSent(a), false, "row");
  await a.ev(() => { location.hash = "more"; }); const out = a.p.locator("[data-logout]"); await out.click(); await out.click(); const ask = a.p.locator("#tx-ask"); await ask.waitFor({ state: "visible", timeout: 9000 }); assert.match(await ask.textContent(), /ยังไม่ได้ส่ง 1/);
  await ask.locator("[data-keep]").click(); hang = false; const d = await today(a); await until(() => S.doc("u1", "f-" + d)?.done.m1, "sent");
});
for (const go of ["drop", "keep"]) await tc(`29 account switch answered (${go}) while a load is on its way: the two accounts stay apart`, async () => {
  const a = await phone("u1"); await a.start(); await a.net(false); await eat(a, "m1"); await settle(a, 900); await a.p.close(); a.p = null; await a.net(true); const d = nowDay(); S.seed("u2", "f-" + d, { date: d, done: { m7: true }, tags: {} });
  await a.ctx.addCookies([{ name: "who", value: "u2", url: S.url }]); S.hook = (q, u) => (u.pathname === "/api/logout" ? { status: 500 } : null); await a.start(false); const ask = a.p.locator("#tx-ask"); await ask.waitFor({ state: "visible" });
  S.page = 1500; await a.ev(() => { syncBack(true); syncBack(true); }); await ask.locator(`[data-${go}]`).click(); await a.p.waitForTimeout(1200); S.page = 0;
  assert.ok(!S.doc("u2", "f-" + d).done.m1, "nothing of the first account in the second"); await a.p.waitForLoadState(); const mine = () => a.ev(() => localStorage.getItem("mealcheck") || "");
  if (go === "keep") { await a.p.locator("#tx-ask").waitFor({ state: "visible" }); assert.match(await mine(), /m1/); assert.doesNotMatch(await mine(), /m7/); assert.equal(await a.ev(() => localStorage.getItem("uid")), "u1"); }
  else { await until(async () => /m7/.test(await mine()), "the second account's own data"); assert.doesNotMatch(await mine(), /m1/); await settle(a); assert.ok(!S.doc("u2", "f-" + d).done.m1); }
});
await tc("30 looking at another day on one phone does not end the workout on the other; throwing it away does", async () => {
  const a = await phone(), z = await phone(); await a.start(); await a.ev((w) => { draft = { ...w, day: TODAY }; picked = true; cur = "push"; save("gymdraft", draft); }, work(2)); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2);
  const look = (day) => z.ev((n) => { const d = new Date(TODAY + "T12:00:00"); d.setDate(d.getDate() - n); DAY = dkey(d); dayDraft(); renderAll(); }, day);
  await look(1); await settle(z); assert.equal(sentSets(), 2, "still on the server"); assert.equal(await claimsSent(z), true); await a.ev(() => syncBack(true)); await settle(a); assert.equal(await ticked(a), 2, "still on the first phone");
  await a.ev(() => { const r = Object.values(draft.ex)[0]; r.push({ kg: 40, reps: 7, ok: true }); save("gymdraft", draft); }); await until(() => sentSets() === 3, "third set"); await z.ev(() => syncBack(true)); await settle(z); await look(0); await settle(z); assert.equal(await ticked(z), 3, "back to today: with the new set"); assert.equal(sentSets(), 3);
  await z.ev(() => cancelProg()); await until(() => sentSets() === 0, "thrown away"); await a.ev(() => syncBack(true)); await until(async () => (await ticked(a)) === 0, "gone there too"); await settle(a); assert.equal(sentSets(), 0, "and does not come back");
});
await tc("31 a running workout on two phones, each with an exercise of its own: Finish saves both", async () => {
  const a = await phone(), z = await phone(); await a.start(); await a.ev((w) => { draft = { ...w, day: TODAY }; picked = true; cur = "push"; save("gymdraft", draft); }, work(1)); await until(() => sentSets() === 1, "sent"); await z.start(); await a.net(false); await z.net(false);
  const add = (ph, id) => ph.ev((id) => { draft.extra = [...(draft.extra || []), { id, n: id.toUpperCase(), s: 3, r: "8-12", u: "kg" }]; draft.ex[id] = [{ kg: 20, reps: 9, ok: true }]; save("gymdraft", draft); }, id); await add(a, "xa"); await add(z, "xz");
  await a.net(true); await until(() => claimsSent(a), "a"); await z.net(true); await until(() => claimsSent(z), "z"); assert.deepEqual(await z.ev(() => { commitDraft(TODAY, "push", true); return Object.keys(logs[0].ex).sort(); }), ["chest-press", "xa", "xz"]);
});
await tc("32 deleting the workout a question is about answers the question", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); const d = await today(a), id = `g-${d}-push`; await z.net(false); await addLog(z, "push", { bench: sets(45, 8, 8) }); await addLog(a, "push", { bench: sets(40, 10, 10, 9) }); await until(() => S.doc("u1", id), "a sent");
  await z.net(true); await z.p.locator("#gen-body [data-pick]").first().waitFor({ state: "visible" }); await z.ev(() => { closeGen(); openDoneItem("push"); }); await z.p.locator('#gen-body [data-dm="del"]').click(); await z.p.locator("#tx-ask [data-drop]").click();
  await until(() => !S.doc("u1", id), "deleted"); await until(async () => (await line(z)) === "" && (await claimsSent(z)), "no dead line"); assert.equal(await z.ev(() => logs.length), 0);
});
await tc("33 undo of a program change keeps what the other phone changed since", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start();
  await a.ev(() => { userAt = Date.now(); undoMs = 20000; undoLoud("x"); PROGS.push.name = "AI"; SCHED = { active: "s1", plans: [{ id: "s1", name: "AI plan", days: {} }] }; saveProgs(); save("sched", SCHED); }); await until(() => S.doc("u1", "settings").progs?.push.name === "AI", "sent"); await z.ev(() => syncBack(true)); await until(() => z.ev(() => PROGS.push.name === "AI"), "z has it");
  await z.ev(() => { PROGS.pull.name = "Z"; saveProgs(); }); await until(() => S.doc("u1", "settings").progs.pull.name === "Z", "z sent"); await a.ev(() => syncBack(true)); await until(() => a.ev(() => PROGS.pull.name === "Z"), "a has it");
  await a.ev(() => undoRun()); assert.deepEqual(await a.ev(() => [PROGS.push.name === "AI", PROGS.pull.name, SCHED ? SCHED.plans.length : 0]), [false, "Z", 0]); await until(() => S.doc("u1", "settings").progs.push.name !== "AI", "undone on the server"); assert.equal(S.doc("u1", "settings").progs.pull.name, "Z");
});
await tc("34 the sign-up form stays as it is when coming back to the page", async () => {
  S.extra = { testSite: true };   // the form is on the test site only
  const a = await phone(); await a.ctx.clearCookies(); await a.start(false); await until(() => a.ev(() => !!document.getElementById("acct-email")), "sign-in form"); await a.ev(() => acctSetMode("signup"));
  await a.ev(() => { window.dispatchEvent(new Event("online")); document.dispatchEvent(new Event("visibilitychange")); }); await settle(a, 900); assert.equal(await a.ev(() => acctMode), "signup");
});
for (const other of [false, true]) await tc(`35 the server refuses with 403 (${other ? "other account" : "a firewall"}): no endless reloading`, async () => {
  S.hook = (q, u) => (u.pathname === "/api/docs" ? { status: 403, body: { error: other ? "other account" : "blocked" } } : null); const a = await phone(); let n = 0; await a.start(false); a.p.on("framenavigated", () => n++); await settle(a, 3000); assert.ok(n <= 1, `reloaded ${n} times`);
  await eat(a, "m1"); assert.equal(await a.ev(() => food[TODAY].done.m1), true); await until(async () => /รอส่ง 1/.test(await line(a)), "says it waits");
});
await tc("36 a refused item, a full phone with a workout put aside, and the first start without a load are all said", async () => {
  const a = await phone(); await a.start(); S.hook = (q, u) => (q.method === "PUT" && u.pathname.includes("/f-") ? { status: 413 } : null); await eat(a, "m2"); await until(async () => /รอส่ง 1/.test(await line(a)), "line for a refused item"); S.hook = null; await eat(a, "m3"); await until(async () => (await line(a)) === "", "gone when it is accepted");
  await a.ev((w) => { const d = new Date(TODAY + "T12:00:00"); d.setDate(d.getDate() - 1); DAY = dkey(d); draft = { ...w, day: DAY }; picked = true; cur = "push"; save("gymdraft", draft); const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "draftstash") throw new DOMException("full", "QuotaExceededError"); return o.call(this, k, v); }; DAY = TODAY; dayDraft(); renderAll(); }, work(2));
  await until(async () => /เก็บไม่ได้.*2 เซ็ต/.test(await line(a)), "put aside, no room"); assert.match(await row(a), /2 เซ็ต/);
  S.hook = (q, u) => (u.pathname === "/api/docs" ? { status: 500 } : null); const z = await phone("u1", { gymlog: [{ date: "2026-01-02", prog: "pull", ex: { row: sets(40, 5) } }] }); await z.start(false); await settle(z, 900); await z.ev(() => { location.hash = "more"; }); const out = z.p.locator("[data-logout]"); await out.click(); await out.click();
  const ask = z.p.locator("#tx-ask"); await ask.waitFor({ state: "visible", timeout: 9000 }); assert.match(await ask.textContent(), /อาจมีรายการที่ยังไม่ได้ส่ง/); await ask.locator("[data-keep]").click();
});
await tc("37 deleting today's workout from its own sheet says what is lost", async () => {
  const a = await phone(); await a.start(); await addLog(a, "push", { bench: sets(40, 10, 10) }); await a.ev(() => { location.hash = "gym"; renderAll(); }); await a.p.waitForTimeout(400);
  await a.p.locator('#v-gym [data-twcard="push"]').first().click({ position: { x: 20, y: 20 } });
  await a.p.locator("[data-twu]").click(); assert.match(await a.p.locator("#tx-ask").textContent(), /2 เซ็ต จะหาย/); await a.p.locator("#tx-ask [data-keep]").click(); assert.equal(await a.ev(() => logs.length), 1);
});

const begin = (ph, w, back = 0) => ph.ev(([w, back]) => { const d = new Date(TODAY + "T12:00:00"); d.setDate(d.getDate() - back); DAY = dkey(d); if (back) dayDraft(); draft = { ...w, day: DAY }; cur = w.prog; picked = true; save("gymdraft", draft); renderAll(); }, [w, back]);
const goDay = (ph, back) => ph.ev((n) => { const d = new Date(TODAY + "T12:00:00"); d.setDate(d.getDate() - n); DAY = dkey(d); dayDraft(); renderAll(); }, back);
await tc("38 today's workout put aside for one of yesterday: the other phone's new sets stay", async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, work(3)); await until(() => sentSets() === 3, "3 sent"); await z.start(); assert.equal(await ticked(z), 3);
  await begin(a, { prog: "pull", started: 1, t0: 9, ex: { row: [{ kg: 50, reps: 8, ok: true }] } }, 1); await settle(a);
  await z.ev(() => { const r = Object.values(draft.ex)[0]; r.push({ kg: 40, reps: 4, ok: true }, { kg: 40, reps: 3, ok: true }); save("gymdraft", draft); }); await settle(z, 2500);
  await a.ev(() => { draft.ex.row.push({ kg: 50, reps: 7, ok: true }); save("gymdraft", draft); }); await settle(a); assert.match(await row(a), /ยังไม่ได้กดจบ 2 เซ็ต/, "yesterday's one is on this phone only, and it says so");
  await a.ev(() => { PROGS.pull.ex = [{ id: "row", n: "Row", s: 3, r: "8", u: "kg" }]; commitDraft(DAY, "pull", true); }); await settle(a); await z.ev(() => syncBack(true)); await settle(z);
  assert.equal(await ticked(z), 5, "all five on the other phone"); assert.equal(sentSets(), 5); await goDay(a, 0); await a.ev(() => syncBack(true)); await settle(a); assert.equal(await ticked(a), 5); assert.equal(await a.ev(() => logs.filter((l) => l.prog === "pull").length), 1);
});
await tc("39 the other phone finished today's workout and began another while this one looked at yesterday", async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, work(2)); await until(() => sentSets() === 2, "sent"); await z.start(); await goDay(a, 1); await settle(a, 1000);
  await z.ev(() => commitDraft(TODAY, "push", true)); await begin(z, { prog: "pull", started: 1, t0: 9, ex: { "lat-pulldown": [{ kg: 50, reps: 8, ok: true }] } }); await until(() => S.doc("u1", "settings").draft?.prog === "pull", "second one sent"); await a.ev(() => syncBack(true)); await settle(a); await goDay(a, 0); await settle(a, 500);
  assert.deepEqual(await a.ev(() => [cur, draft.prog, Object.values(draft.ex).flat().filter((r) => r.ok).length, logs.length]), ["pull", "pull", 1, 1], "the workout on screen is the one being saved");
});
await tc("40 the same tick made and taken back here, then made on the other phone: it is theirs, and stays", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); const d = await today(a); await a.net(false); await eat(a, "m1"); await settle(a, 1200); await a.ev(() => { delete food[TODAY].done.m1; save("mealcheck", food); }); await settle(a, 1200);
  await eat(z, "m1"); await until(() => S.doc("u1", "f-" + d)?.done.m1, "z sent"); await a.net(true); await until(() => claimsSent(a), "a sent"); await settle(a); assert.equal(S.doc("u1", "f-" + d).done.m1, true); assert.equal(await a.ev(() => food[TODAY].done.m1), true);
});
await tc("41 the first tick of a day, its answer lost, then taken back: not 'all sent' until the server has it right", async () => {
  const a = await phone(); await a.start(); const d = await today(a), f = "f-" + d; S.after = (q) => (q.method === "PUT" ? { status: 502 } : null); await eat(a, "m1"); await until(() => S.doc("u1", f)?.done.m1, "stored"); await until(async () => /รอส่ง/.test(await line(a)), "waits");
  await a.ev(() => { delete food[TODAY].done.m1; save("mealcheck", food); }); await a.p.waitForTimeout(100); assert.equal(await claimsSent(a), false); S.after = null; await until(() => claimsSent(a), "sent", 15000); assert.equal(!!S.doc("u1", f).done.m1, false);
});
for (const how of ["swiped", "another started"]) await tc(`42 a workout thrown away on one phone does not come back from the other (${how})`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, { ...work(2), t0: 77 }); await until(() => sentSets() === 2, "sent"); await z.start(); if (how === "swiped") await z.ev(() => goEx(1));
  await a.ev((next) => { cancelProg(); if (next) { draft.prog = "pull"; draft.day = TODAY; draft.t0 = 99; draft.started = 1; draft.ex = { "lat-pulldown": [{ kg: 50, reps: 8, ok: true }] }; picked = true; cur = "pull"; save("gymdraft", draft); } }, how !== "swiped"); const left = () => (S.doc("u1", "settings").draft?.ex?.["chest-press"] || []).filter((r) => r.ok).length; await until(() => left() === 0, "gone on the server");
  await z.ev(() => syncBack(true)); await settle(z); await z.ev(() => { restCfg.q = 1; save("restcfg", restCfg); }); await until(() => S.doc("u1", "settings").restCfg.q === 1, "z sent"); assert.equal(left(), 0, "stays gone"); assert.equal(await z.ev(() => ((draft.ex || {})["chest-press"] || []).filter((r) => r.ok).length), 0);
});
await tc("43 both phones replaced the same exercise by something else: Finish saves the sets of both", async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, { ...work(0), t0: 5, ex: { other: [{ kg: 1, reps: 1, ok: true }] }, extra: [{ id: "other", n: "Other", s: 1, r: "1", u: "kg" }] }); await until(() => sentSets() === 1, "sent"); await z.start(); await a.net(false); await z.net(false);
  const swap = (ph, id) => ph.ev((id) => { draft.swap = { prog: "push", map: { "chest-press": { id, n: id, s: 3, r: "8", u: "kg" } } }; draft.ex[id] = [{ kg: 20, reps: 9, ok: true }]; save("gymdraft", draft); }, id); await swap(a, "ra"); await swap(z, "rz");
  await a.net(true); await until(() => claimsSent(a), "a"); await z.net(true); await until(() => claimsSent(z), "z"); assert.deepEqual(await z.ev(() => { commitDraft(TODAY, "push", true); return Object.keys(logs[0].ex).sort(); }), ["other", "ra", "rz"]);
});
await tc("44 not signed in and no answer from the server: never says it is kept", async () => {
  const a = await phone(); await a.ctx.addInitScript(() => localStorage.removeItem("uid")); S.hook = () => ({ status: 500 }); await a.start(false); await eat(a, "m1"); await until(async () => /ยังไม่ได้เข้าสู่ระบบ/.test(await line(a)), "says so"); assert.doesNotMatch(await line(a), /เก็บในเครื่องแล้ว/);
});
await tc("45 a tick made while signing out is not wiped", async () => {
  const a = await phone(); await a.start(); let hold = true; S.hook = async (q, u) => { if (u.pathname === "/api/logout") while (hold) await new Promise((r) => setTimeout(r, 40)); return null; };
  await a.ev(() => { location.hash = "more"; }); const out = a.p.locator("[data-logout]"); await out.click(); await out.click(); await until(() => S.log.includes("POST /api/logout"), "signing out"); await eat(a, "m1"); hold = false;
  await until(() => a.ev(() => !document.getElementById("login").hidden), "signed out"); await a.ctx.addCookies([{ name: "who", value: "u1", url: S.url }]); await a.start(false); const d = await today(a); await until(() => S.doc("u1", "f-" + d)?.done.m1, "sent at the next sign-in");
});

// one save in five is stored but its answer never arrives
const loseAnswers = (q) => { S.after = (r) => (r.method === "PUT" && (q = (q * 16807) % 2147483647) % 5 === 0 ? { status: 502 } : null); };
/* ---- 100 rounds of bad signal on two phones ---- */
await tc("25 100 rounds, signal cut at random on two phones: 0 lost, 0 wrongly overwritten", async () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pickOf = (l) => l[Math.floor(rnd() * l.length)];
  const a = await phone(), z = await phone(), ph = { a, z }, on = { a: true, z: true }; await a.start(); await z.start(); const days = Array.from({ length: 5 }, (_, i) => `2026-02-0${i + 1}`), want = { food: {}, ex: {} }; loseAnswers(49);
  for (let i = 0; i < 100; i++) {
    const k = pickOf(["a", "z"]), p = ph[k], r = rnd(), day = pickOf(days);
    if (r < 0.25) { on[k] = !on[k]; await p.net(on[k]); }
    else if (r < 0.65) { const id = `${k}${Math.floor(rnd() * 6)}`, v = rnd() < 0.7; await eat(p, id, v, day); (want.food[day] = want.food[day] || {})[id] = v; }
    else if (r < 0.92) { const id = `${k}-ex${Math.floor(rnd() * 4)}`, s = sets(20 + i, 5, 5); await p.ev(([day, id, s]) => { let l = logs.find((l) => l.date === day && l.prog === "push"); if (!l) { l = { date: day, prog: "push", ex: {}, names: {} }; logs.push(l); } l.ex[id] = s; l.names[id] = id; save("gymlog", logs); }, [day, id, s]); (want.ex[day] = want.ex[day] || {})[id] = 20 + i; }
    else { const was = on[k]; if (!was) { await p.net(true); on[k] = true; } await p.start(false); }   // close and open the app
    if (rnd() < 0.3) await p.p.waitForTimeout(rnd() * 900);
    if (!on[k] && (await claimsSent(p)) && (await p.ev(() => syncPending().length))) throw new Error(`round ${i}: says all sent while something waits`);
  }
  for (const k of ["a", "z"]) await ph[k].net(true);
  for (const p of [a, z, a, z]) { await p.start(false); await until(() => claimsSent(p), "all sent", 20000); }
  for (const [day, w] of Object.entries(want.food)) { const v = S.doc("u1", "f-" + day)?.done || {}; for (const [id, x] of Object.entries(w)) assert.equal(!!v[id], x, `${day} meal ${id}`); }
  for (const [day, w] of Object.entries(want.ex)) for (const [id, kg] of Object.entries(w)) assert.equal(S.doc("u1", `g-${day}-push`)?.ex[id]?.[0].kg, kg, `${day} ${id}`);
  const all = await Promise.all([a, z].map((p) => p.ev(() => JSON.stringify([Object.keys(food).filter((d) => d < "2026-03").sort().map((d) => [d, Object.keys(food[d].done).filter((k) => food[d].done[k]).sort()]), logs.map((l) => [l.date, Object.entries(l.ex).map(([k, s]) => k + s[0].kg).sort()]).sort()]))));
  assert.equal(all[0], all[1], "both phones show the same");
});

for (const [start, edits] of [[11], [23], [37], [5, 1], [58, 1]]) await tc(`${edits ? "55 the same while the program is edited, deleted and brought back" : "46 a workout running on two phones, signal cut, app closed, other days looked at, at random"} (${start}): every ticked set is saved`, async () => {
  let seed = start; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pickOf = (l) => l[Math.floor(rnd() * l.length)];
  const a = await phone(), z = await phone(), ph = { a, z }, on = { a: true, z: true }, back = { a: 0, z: 0 }, want = {}, trace = []; loseAnswers(start * 7); await a.start(); await begin(a, { ...work(1), t0: 5 }); await until(() => sentSets() === 1, "sent"); await z.start();
  for (let i = 0; i < 60; i++) {
    const k = pickOf(["a", "z"]), p = ph[k], r = rnd(); let did;
    if (r < 0.2) { on[k] = !on[k]; await p.net(on[k]); did = on[k] ? "net" : "cut"; }
    else if (r < 0.65) { if (back[k]) { await goDay(p, 0); back[k] = 0; } const id = `${k}${Math.floor(rnd() * 3)}`; want[id] = (want[id] || 0) + 1; did = "tick " + id;
      const n = await p.ev(([id, edits]) => { if (edits && Object.keys(PROGS).includes("push") && !PROGS.push.gone) { if (!sessEx().some((e) => e.id === id)) { PROGS.push.ex.push({ id, n: "N " + id, s: 3, r: "8" }); saveProgs(); } } else if (!(draft.extra || []).some((e) => e.id === id)) draft.extra = [...(draft.extra || []), { id, n: id, s: 9, r: "8", u: "kg" }]; const l = draft.ex[id] = (draft.ex[id] || []).filter((r) => r.ok); l.push({ kg: 20, reps: l.length + 1, ok: true }); save("gymdraft", draft); return l.length; }, [id, edits]); if (n !== want[id]) throw new Error(`round ${i}: ${id} has ${n} of ${want[id]} · ${trace.join(", ")}`); }
    else if (r < 0.8) { back[k] = back[k] ? 0 : 1; await goDay(p, back[k]); did = back[k] ? "yesterday" : "today"; }
    else if (r < 0.9) { if (!on[k]) { await p.net(true); on[k] = true; } await p.start(false); back[k] = 0; did = "reopened"; }
    else { await p.ev(() => syncBack(true)); did = "back in the app"; }
    if (edits && rnd() < 0.35) did += " + " + await p.ev(([x, y, first]) => { const P = PROGS.push; if (P && !P.gone && x < 0.25) { const o = { ...PROGS }; delete o.push; PROGS = o; saveProgs(); return "program deleted"; } if (!P || P.gone) { if (x < 0.5) return "-"; PROGS = { ...PROGS, push: { name: "Push A", sub: "", ex: [{ id: first, n: "Chest", s: 3, r: "8" }] } }; saveProgs(); return "program back"; }
      const i = Math.floor(y * P.ex.length), e = P.ex[i]; if (!e) return "-"; P.ex.splice(i, 1); saveProgs(); return "removed " + e.id; }, [rnd(), rnd(), "chest-press"]);
    trace.push(`${k} ${did}`); if (rnd() < 0.4) await p.p.waitForTimeout(rnd() * 1200);
  }
  for (const k of ["a", "z"]) { await ph[k].net(true); if (back[k]) await goDay(ph[k], 0); }
  for (const p of [a, z, a, z]) { await p.start(false); await until(() => claimsSent(p), "all sent", 20000); }
  const got = await a.ev(() => { commitDraft(TODAY, "push", true); if (!logs[0]) return null; window.nm = logs[0].names; return Object.fromEntries(Object.entries(logs[0].ex).map(([k, s]) => [k, s.length])); }); assert.deepEqual(got, { "chest-press": 1, ...want }, trace.join(", "));
  if (edits) assert.ok(await a.ev(() => Object.entries(nm).every(([k, n]) => k === "chest-press" ? /Chest/.test(n) : n === "N " + k || n === k)), "names");
});

/* ---- the program changes under a running workout: what was ticked stays in a list, and is saved with its name ---- */
const X = "chest-press", server = () => S.doc("u1", "settings"), change = (ph, f, a) => ph.ev(([f, a]) => { (0, eval)("(" + f + ")")(a); saveProgs(); }, [String(f), a]);
const finish = (ph) => ph.ev(() => { const n = logs.length; finishWorkout(); document.getElementById("fin-ok")?.click(); document.querySelector('#cf-sheet:not([hidden]) [data-cf="1"]')?.click(); return new Promise((r) => setTimeout(() => { const l = logs[logs.length - 1]; r(logs.length === n + 1 ? { prog: l.prog, pn: l.pn, names: l.names, ex: Object.fromEntries(Object.entries(l.ex).map(([k, s]) => [k, s.length])) } : null); }, 200)); });
const cards = (ph) => ph.ev(() => { renderGym(); return sessEx().map((e) => e.id); });
for (const how of ["removes it", "swaps it", "removes it from the library too"]) await tc(`47 the other phone ${how} while this one trains it offline: Finish saves the sets, with the name`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); await change(z, () => { PROGS.push.ex.push({ id: "own", n: "My own press", z: "🔩", s: 3, r: "8" }); EXLIB.push({ id: "own", n: "My own press", z: "🔩" }); }); await until(() => server().progs?.push.ex.some((e) => e.id === "own"), "z sent"); await a.ev(() => syncBack(true)); await until(() => a.ev(() => PROGS.push.ex.some((e) => e.id === "own")), "a has it");
  await a.net(false); await begin(a, { ...work(2), t0: 5, ex: { ...work(2).ex, own: [{ kg: 30, reps: 8, ok: true }] } });
  await change(z, (how) => { PROGS.push.ex = how === "swaps it" ? PROGS.push.ex.map((e) => (e.id === "chest-press" ? { id: "nw", n: "New", s: 3, r: "8" } : e)).filter((e) => e.id !== "own") : PROGS.push.ex.filter((e) => e.id !== "chest-press" && e.id !== "own"); if (how.includes("library")) { EXLIB = EXLIB.filter((e) => e.id !== "own"); save("exlib", EXLIB); } }, how); await until(() => !server().progs.push.ex.some((e) => e.id === X), "z sent");
  await a.net(true); await until(() => a.ev(() => !PROGS.push.ex.some((e) => e.id === "own")), "a has the new program"); await until(() => claimsSent(a), "a sent");
  const c = await cards(a); assert.equal(c.filter((i) => i === X || i === "own").length, 2, "both on screen, once each"); assert.ok(await a.ev(() => woProgress().done) === 3, "counted");
  const r = await finish(a); assert.deepEqual([r?.ex, r?.names.own, r?.names[X]], [{ [X]: 2, own: 1 }, "My own press", "Chest Press Machine"]);
});
await tc("48 the other phone, open since before the workout, takes it over and removes the exercise: both phones still have the sets", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); await begin(a, { ...work(2), t0: 5 }); await until(() => sentSets() === 2, "sent"); assert.equal(await ticked(z), 0);
  await change(z, () => { PROGS.push.ex = PROGS.push.ex.filter((e) => e.id !== "chest-press"); }); await until(() => server().progs?.push && !server().progs.push.ex.some((e) => e.id === X), "z sent"); await until(() => claimsSent(z), "z done"); await a.ev(() => syncBack(true)); await until(() => a.ev(() => !PROGS.push.ex.some((e) => e.id === "chest-press")), "a has the new program");
  for (const p of [z, a]) assert.equal((await cards(p)).filter((i) => i === X).length, 1, "on screen"); await settle(a); await settle(z);
  await change(z, () => PROGS.push.ex.push({ id: "chest-press", n: "Chest Press Machine", s: 5, r: "5" })); await until(() => server().progs.push.ex.some((e) => e.id === X), "back in the program"); await a.ev(() => syncBack(true)); await until(() => a.ev(() => PROGS.push.ex.some((e) => e.id === "chest-press")), "a too"); assert.equal((await cards(a)).filter((i) => i === X).length, 1, "back in the program: still once");
  assert.deepEqual((await finish(a))?.ex, { [X]: 2 });
});
await tc("49 replaced for today, then the other phone removes the original: the sets of the replacement are saved, and a half-way Myo-Reps set of a removed one", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); await a.net(false);
  await begin(a, { ...work(1), t0: 5, swap: { prog: "push", map: { [X]: { id: "ry", n: "Today's press", s: 3, r: "8", u: "kg" } } }, ex: { ...work(1).ex, ry: [{ kg: 20, reps: 9, ok: true }], "pec-fly": [{ kg: "", reps: "", ok: false, live: { kg: 10, u: "kg", R: [12, 3], q: { lo: 9, hi: 12, t: 3, m: 5 } } }] } });   // pec-fly: a Myo-Reps set left half way
  await change(z, () => { PROGS.push.ex = PROGS.push.ex.filter((e) => e.id !== "chest-press" && e.id !== "pec-fly"); }); await until(() => server().progs?.push && !server().progs.push.ex.some((e) => e.id === X), "z sent"); await a.net(true); await until(() => a.ev(() => !PROGS.push.ex.some((e) => e.id === "chest-press")), "a has it"); await until(() => claimsSent(a), "a");
  const r = await finish(a); assert.deepEqual([r?.ex, r?.names.ry], [{ [X]: 1, ry: 1, "pec-fly": 1 }, "Today's press"]);
});
for (const day of ["on screen", "put aside", "app closed", "midnight"]) await tc(`50 the other phone deletes the whole program under a running workout (${day}): saved under its name, and the delete stands`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); await a.net(false); await begin(a, { ...work(2), t0: 5 }); if (day === "put aside") await goDay(a, 1);
  await change(z, () => { PROGS.push.name = "My push"; }); await until(() => server().progs?.push.name === "My push", "named"); await change(z, () => { const { push, ...o } = PROGS; pmCommit(o); }); await until(() => !server().progs.push, "deleted");
  await a.net(true); await until(() => a.ev(() => !!PROGS.pull && !localSettings().progs.push), "a has the delete"); await until(() => claimsSent(a), "a sent"); if (day === "app closed") await a.start(); if (day === "put aside") await goDay(a, 0);
  assert.ok(await a.ev(() => { renderAll(); return cur === "push" && picked; }), "still on that workout"); assert.ok((await cards(a)).includes(X), "on screen"); await settle(a, 1200); assert.ok(!server().progs.push, "the delete stands");
  await z.ev(() => syncBack(true)); await until(async () => (await ticked(z)) === 2, "z shows the running workout"); assert.ok(await z.ev(() => { renderAll(); return cur === "push" && picked && sessEx().some((e) => e.id === "chest-press"); }), "z can go on with it");
  const r = day === "midnight" ? await a.ev(() => { TODAY = "2099-01-01"; autoCommitOld(); const l = logs[0]; return l && { prog: l.prog, pn: l.pn, names: l.names, ex: Object.fromEntries(Object.entries(l.ex).map(([k, s]) => [k, s.length])) }; }) : await finish(a);
  assert.deepEqual([r?.ex, r?.prog, r?.pn, r?.names[X]], [{ [X]: 2 }, "push", "Push A", "Chest Press Machine"]); await a.ev(() => renderAll()); assert.deepEqual(await a.ev(() => [Object.keys(PROGS).includes("push"), !!PROGS[cur]]), [false, true], "gone when the workout is over"); await settle(a, 1200); assert.ok(!server().progs.push);
});
await tc("51 an exercise the person removed on purpose does not come back, on either phone, also after closing the app", async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, { ...work(2), t0: 5, extra: [{ id: "xa", n: "XA", s: 3, r: "8", u: "kg" }], ex: { ...work(2).ex, "pec-fly": [{ kg: 9, reps: 9, ok: true }], xa: [{ kg: 5, reps: 5, ok: true }] } }); await until(() => sentSets() === 4, "sent"); await z.start(); assert.equal(await ticked(z), 4);
  await a.ev(() => { PROGS.push.ex = PROGS.push.ex.filter((e) => e.id !== "pec-fly"); saveProgs(); renderGym(); document.getElementById("edit-w").click(); }); const at = await a.ev(() => PROGS.push.ex.findIndex((e) => e.id === "chest-press"));   // pec-fly: gone from the program only, its sets stay. chest-press: removed in the editor, with its sets
  await a.ev((at) => { document.querySelectorAll("#pm-body .pm-row")[at].querySelector("[data-rm]").click(); }, at); await a.p.locator('#cf-sheet [data-cf="1"]').click(); await a.p.locator("#tx-bar [data-tx-save]").click(); await a.ev(() => { document.getElementById("pm-modal").hidden = true; renderGym(); });
  assert.deepEqual((await cards(a)).filter((i) => [X, "pec-fly", "xa"].includes(i)).sort(), ["pec-fly", "xa"]);
  const out = (id) => a.ev((id) => { const i = sessEx().findIndex((e) => e.id === id); document.querySelectorAll("#exs>.ex")[i].querySelector("[data-unextra]").click(); document.querySelector('#cf-sheet [data-cf="1"]').click(); return new Promise((r) => setTimeout(r, 50)); }, id); await out("xa"); await out("pec-fly");
  await until(() => sentSets() === 0, "sent"); await z.ev(() => syncBack(true)); await until(async () => (await ticked(z)) === 0, "z"); for (const p of [a, z]) { await p.start(); assert.deepEqual([(await cards(p)).filter((i) => [X, "pec-fly", "xa"].includes(i)), await ticked(p)], [[], 0]); }
});
await tc("52 undo and a second Replace keep the sets ticked on the replacement", async () => {
  const a = await phone(); await a.start(); await begin(a, { ...work(0), t0: 5, ex: { "pec-fly": [{ kg: 9, reps: 9, ok: true }] } });
  await a.ev(() => { userAt = Date.now(); undoMs = 20000; draft.swap = { prog: "push", map: { "chest-press": { id: "ry", n: "RY", s: 3, r: "8", u: "kg" } } }; save("gymdraft", draft); undoLoud("x"); }); await a.p.waitForTimeout(50);
  await a.ev(() => { userAt = 0; draft.ex.ry = [{ kg: 20, reps: 9, ok: true }]; save("gymdraft", draft); undoRun(); }); assert.deepEqual((await cards(a)).filter((i) => i === "ry" || i === X).sort(), [X, "ry"]); assert.equal((await finish(a))?.names.ry, "RY");
});
for (const next of ["finished", "empty", "second"]) await tc(`53 a discarded workout stays gone after the next one (${next}) on the phone that still had it`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, { ...work(2), t0: 77 }); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2); await z.net(false);
  await a.ev(() => cancelProg()); if (next !== "empty") await begin(a, { prog: "pull", started: 1, t0: 99, off: await a.ev(() => draft.off), ex: { "lat-pulldown": [{ kg: 50, reps: 8, ok: true }] } });
  await a.ev((next) => { if (next === "finished") commitDraft(TODAY, "pull", true); else if (next === "empty") startEmpty(); else cancelProg(); }, next); if (next === "empty") { await a.p.waitForTimeout(200); await a.ev(() => closeLib()); }
  await until(async () => sentSets() === 0 && await claimsSent(a), "a sent"); await settle(a, 1200);
  await z.net(true); await until(() => claimsSent(z), "z sent"); await z.ev(() => { restCfg.q = 1; save("restcfg", restCfg); }); await until(() => server().restCfg.q === 1, "z sent something"); assert.equal(sentSets(), 0, "stays gone"); assert.equal(await ticked(z), 0, "also on z");
});
await tc("54 the answer about a workout put aside only clears that workout, not what is there by now", async () => {
  const a = await phone(); await a.start(); const ask = async () => { await a.ev((w) => { asks.clear(); logs = [{ date: TODAY, prog: "push", ex: { "chest-press": [{ kg: 50, reps: 5 }] }, names: {} }]; DAY = TODAY; picked = false; draft = { prog: "pull" }; dayStash = { [TODAY]: { draft: { ...w, day: TODAY }, cur: "push" } }; stashSafe(TODAY); asks.get("stash:" + TODAY).shown = true; }, { ...work(2), t0: 5 }); }, done = () => a.ev(() => { answer("stash:" + TODAY, asks.get("stash:" + TODAY), { "chest-press": "mine" }); return [[draft, dayStash[TODAY]?.draft].find(draftWork)?.prog, logs[0].ex["chest-press"].length]; });
  await ask(); assert.deepEqual(await done(), [undefined, 2], "the workout asked about is done with");
  await ask(); await a.ev(() => { dayStash[TODAY] = { draft: { prog: "pull", day: TODAY, t0: 9, ex: { "lat-pulldown": [{ kg: 50, reps: 8, ok: true }] } }, cur: "pull" }; }); assert.equal((await done())[0], "pull", "another workout stays");
  await ask(); await a.ev(() => { dayStash[TODAY].draft.ex["pec-fly"] = [{ kg: 9, reps: 9, ok: true }]; }); await done(); assert.ok(await a.ev(() => [logs[0].ex, dayStash[TODAY]?.draft.ex].some((x) => x?.["pec-fly"]?.length === 1)), "ticked more since: still there, or saved by now");
});

/* ---- a delete goes to every phone, and only a delete does ---- */
const row1 = (ph, id) => ph.ev((id) => logs.some((l) => logId(l) === id), id), del = (ph, id) => ph.ev((id) => { const l = logs.find((x) => logId(x) === id); logs = logs.filter((x) => x !== l); logGone(l); save("gymlog", logs); }, id);
// every message the page shows, in order
const said = async (ph) => { await ph.ctx.addInitScript(() => { window.__said = []; addEventListener("DOMContentLoaded", () => { const e = document.getElementById("toast"); if (e) new MutationObserver(() => { if (!e.hidden) window.__said.push(e.textContent); }).observe(e, { childList: true }); }); }); return () => ph.ev(() => window.__said.join(" | ")); };
for (const how of ["left open", "closed"]) await tc(`56 a workout deleted on one phone goes away on the other (${how}) and never comes back`, async () => {
  const a = await phone(), z = await phone(), msg = await said(z); await a.start(); await addLog(a, "push", { bench: sets(40, 10) }); await addLog(a, "pull", { row: sets(30, 9) }); const d = await today(a), id = `g-${d}-push`; await until(() => S.doc("u1", id), "sent"); await until(() => claimsSent(a), "all sent"); await z.start(); assert.equal(await z.ev(() => logs.length), 2);
  if (how === "closed") { await z.p.close(); z.p = null; }
  await del(a, id); await until(() => !S.doc("u1", id), "deleted"); if (how === "closed") await z.start(false); else await z.ev(() => syncBack(true));
  await until(async () => !(await row1(z, id)), "gone on the other phone"); await until(async () => /ลบ Prog push วันนี้แล้ว ตามอีกเครื่อง/.test(await msg()), "says so"); await settle(z);
  for (const p of [a, z, a, z]) { await p.start(); await settle(p, 900); assert.deepEqual(await p.ev(() => logs.map((l) => l.prog)), ["pull"]); } assert.equal(S.doc("u1", id), null); assert.equal(await z.ev(() => document.querySelector("#undo-bar:not([hidden])") === null), true);
});
await tc("57 deleted there, changed here meanwhile: kept, said, and back on the first phone", async () => {
  const a = await phone(), z = await phone(), msg = await said(z); await a.start(); await addLog(a, "push", { bench: sets(40, 10) }); const d = await today(a), id = `g-${d}-push`; await until(async () => S.doc("u1", id) && (await claimsSent(a)), "sent"); await z.start(); await z.net(false); await addLog(z, "push", { bench: sets(40, 10, 9) }); await settle(z, 900);
  await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await z.net(true); await z.ev(() => syncBack(true)); await settle(z); assert.equal(await row1(z, id), true); await until(() => S.doc("u1", id)?.ex.bench.length === 2, "sent again"); assert.match(await msg(), /เครื่องนี้แก้ไว้ เลยเก็บไว้/);
  await a.ev(() => syncBack(true)); await until(() => row1(a, id), "back on the first phone");
});
await tc("58 the same program again after a delete, and undo of a delete: the new one stays on both", async () => {
  const a = await phone(), z = await phone(); await a.start(); await addLog(a, "push", { bench: sets(40, 10) }); const d = await today(a), id = `g-${d}-push`; await until(async () => S.doc("u1", id) && (await claimsSent(a)), "sent"); await z.start();
  await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await addLog(a, "push", { bench: sets(60, 5, 5) }); await until(() => S.doc("u1", id), "the new one");
  for (const p of [z, a, z]) { await p.start(); await settle(p, 900); assert.equal(await p.ev((id) => logs.find((l) => logId(l) === id)?.ex.bench[0].kg, id), 60); } assert.equal(S.doc("u1", id).ex.bench.length, 2);
  await del(z, id); await until(() => !S.doc("u1", id), "deleted again, on the other"); await a.ev(() => syncBack(true)); await until(async () => !(await row1(a, id)), "gone here too");
});
await tc("59 a workout moved to another day is not announced as deleted", async () => {
  const a = await phone(), z = await phone(), msg = await said(z); await a.start(); await addLog(a, "push", { bench: sets(40, 10) }); const d = await today(a), id = `g-${d}-push`; await until(async () => S.doc("u1", id) && (await claimsSent(a)), "sent"); await z.start();
  const to = await a.ev(() => { const x = new Date(TODAY + "T12:00:00"); x.setDate(x.getDate() - 2); const n = dkey(x), e = moveHistoryDate(logs[0], n); return e || n; }); await until(() => !S.doc("u1", id) && S.doc("u1", `g-${to}-push`), "moved");
  await z.ev(() => syncBack(true)); await until(async () => !(await row1(z, id)), "old day empty"); assert.deepEqual(await z.ev(() => logs.map((l) => l.date)), [to]); assert.doesNotMatch(await msg(), /ตามอีกเครื่อง/);
});
await tc("60 not known what the server had: a workout is never removed", async () => {
  const d = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), l = { date: d, prog: "push", pn: "P", ex: { bench: sets(40, 10) } }, z = await phone("u1", { gymlog: [l] });
  S.seed("u1", `g-${d}-push`, l); const r = await fetch(`${S.url}/api/docs/g-${d}-push`, { method: "DELETE", headers: { cookie: "who=u1", "x-base": String((await (await fetch(S.url + "/api/docs", { headers: { cookie: "who=u1" } })).json()).find((x) => x.id.startsWith("g-")).updated) } }); assert.equal(r.status, 200); assert.equal(S.doc("u1", `g-${d}-push`), null);
  await z.start(); assert.equal(await z.ev(() => logs.length), 1); await until(() => S.doc("u1", `g-${d}-push`), "sent, as before");
});
await tc("61 a history edit open on the workout deleted there: the edit can be saved", async () => {
  const a = await phone(), z = await phone(); await a.start(); await addLog(a, "push", { "chest-press": sets(40, 10) }); const d = await today(a), id = `g-${d}-push`; await until(async () => S.doc("u1", id) && (await claimsSent(a)), "sent"); await z.start(); await z.ev(() => openHistoryEdit(logs[0]));
  await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await z.ev(() => syncBack(true)); await settle(z); await z.ev(() => { draft.ex["chest-press"][0].reps = 12; save("gymdraft", draft); doSave(); }); await until(() => S.doc("u1", id)?.ex["chest-press"][0].reps === 12, "the edit is on the server"); assert.equal(await row1(z, id), true);
});
await tc("62 finished and deleted on one phone while the other still shows it running: it does not come back", async () => {
  const a = await phone(), z = await phone(), msg = await said(z); await a.start(); const t0 = Date.now() - 6e4; await begin(a, { ...work(2), t0 }); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2); await z.net(false);
  const id = await a.ev(() => logId(commitDraft(TODAY, "push", true))); await until(() => S.doc("u1", id), "finished"); await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await until(() => sentSets() === 0, "no running workout");
  await z.net(true); await z.ev(() => syncBack(true)); await until(async () => (await ticked(z)) === 0, "gone on the other"); await settle(z); assert.equal(sentSets(), 0); assert.match(await msg(), /ลบ .+ วันนี้แล้ว ตามอีกเครื่อง/);
  // the same program started again after the delete is another workout
  await begin(z, { ...work(1), t0: Date.now() }); await until(() => sentSets() === 1, "started again"); await z.ev(() => syncBack(true)); await settle(z); assert.equal(await ticked(z), 1);
});
await tc("63 thrown away here, but the other phone went on with it: its sets stay, round after round", async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, { ...work(2), t0: 77 }); await until(() => sentSets() === 2, "sent"); await z.start(); await z.net(false);
  await z.ev(() => { draft.ex["chest-press"].push({ kg: 40, reps: 3, ok: true }); save("gymdraft", draft); }); await a.ev(() => cancelProg()); await begin(a, { prog: "pull", started: 1, t0: 99, off: await a.ev(() => draft.off), ex: { "lat-pulldown": [{ kg: 50, reps: 8, ok: true }] } }); await until(() => server().draft.prog === "pull", "a's next one");
  await z.net(true); await until(() => claimsSent(z), "z sent"); for (let i = 0; i < 3; i++) for (const p of [a, z]) { await p.ev((i) => { restCfg["r" + i] = 1; save("restcfg", restCfg); return syncBack(true); }, i); await settle(p, 900); assert.equal(await ticked(z), 3, "round " + i); assert.equal(await a.ev(() => draft.prog), "pull"); }
});
await tc("64 the program of the running workout deleted here: gone on the other phone too; an open history edit is not emptied", async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, { ...work(2), t0: 77 }); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2);
  await a.ev(() => { const { push, ...o } = PROGS; pmCommit(o); }); await until(() => sentSets() === 0 && !server().progs?.push, "deleted"); await z.ev(() => syncBack(true)); await until(async () => (await ticked(z)) === 0, "gone there"); await settle(z); assert.equal(sentSets(), 0);
  await addLog(a, "pull", { row: sets(30, 9) }); await a.ev(() => { openHistoryEdit(logs[0]); const { pull, ...o } = PROGS; pmCommit(o); }); assert.equal(await a.ev(() => draft.ex.row?.length), 1); assert.equal(await a.ev(() => { doSave(); return logs[0].ex.row.length; }), 1);
});
await tc("65 several deleted at once: one message with the number", async () => {
  const a = await phone(), z = await phone(), msg = await said(z); await a.start(); for (const k of ["push", "pull", "legs"]) await addLog(a, k, { bench: sets(40, 10) }); await until(async () => S.doc("u1", `g-${await today(a)}-legs`) && (await claimsSent(a)), "sent"); await z.start(); await z.p.close(); z.p = null;
  await a.ev(() => { logs.forEach(logGone); logs = []; save("gymlog", logs); }); await until(() => claimsSent(a), "deleted"); await z.start(); assert.equal(await z.ev(() => logs.length), 0); await until(async () => /ลบ workout 3 ครั้งแล้ว ตามอีกเครื่อง/.test(await msg()), "one message");
});
await tc("80 undo of a delete whose answer got lost: the workout stays, here and on the server", async () => {
  const a = await phone(); await a.start(); await addLog(a, "push", { bench: sets(40, 10) }); const d = await today(a), id = `g-${d}-push`; await until(async () => S.doc("u1", id) && (await claimsSent(a)), "sent");
  S.after = (q) => (q.method === "DELETE" ? "drop" : null); await a.ev((id) => { userAt = Date.now(); undoMs = 20000; const l = logs.find((x) => logId(x) === id); logs = []; logGone(l); save("gymlog", logs); }, id); await until(() => !S.doc("u1", id), "deleted, no answer"); S.after = null;
  await a.ev(() => undoRun()); assert.equal(await row1(a, id), true); await a.ev(() => syncBack(true)); await settle(a); await a.start(); await settle(a, 900); assert.equal(await row1(a, id), true, "still here"); assert.ok(S.doc("u1", id), "and on the server");
});
for (const how of ["closed", "left open"]) for (const end of ["finished and deleted", "thrown away", "program deleted", "went on here"]) await tc(`81 the day is over, the workout was ${end} on one phone (the other ${how})`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, { ...work(2), t0: Date.now() - 6e4 }); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2); const d = await today(a), id = `g-${d}-push`; await z.net(false);
  if (end === "went on here") await z.ev(() => { draft.ex["chest-press"].push({ kg: 40, reps: 3, ok: true }); save("gymdraft", draft); }); if (how === "closed") { await settle(z, 900); S.hook = () => ({ status: 500 }); await z.p.close(); z.p = null; await new Promise((r) => setTimeout(r, 400)); S.hook = null; }   // a closing page must not get one last save out
  if (end === "finished and deleted") { await a.ev(() => commitDraft(TODAY, "push", true)); await until(() => S.doc("u1", id), "finished"); await del(a, id); await until(() => !S.doc("u1", id), "deleted"); } else if (end === "program deleted") await a.ev(() => { const { push, ...o } = PROGS; pmCommit(o); }); else await a.ev(() => cancelProg()); await until(() => sentSets() === 0, "over there");
  const next = Date.now() + 864e5; await z.net(true); if (how === "closed") { await z.ctx.clock.install({ time: next }); await z.start(false); } else await z.ev((n) => { const R = Date; window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + 864e5); } static now() { return R.now() + 864e5; } }; Object.defineProperty(document, "hidden", { value: false, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, next);
  await z.p.waitForTimeout(4000); const keep = end === "went on here"; assert.equal(!!S.doc("u1", id), keep, "on the server"); assert.equal(await row1(z, id), keep, "on the phone"); if (keep) assert.equal(S.doc("u1", id).ex["chest-press"].length, 3);
});
await tc("82 what was kept or deleted can be read: 'all sent' does not take its place", async () => {
  const a = await phone(), z = await phone(); await a.start(); await addLog(a, "push", { bench: sets(40, 10) }); const d = await today(a), id = `g-${d}-push`; await until(async () => S.doc("u1", id) && (await claimsSent(a)), "sent"); await z.start(); await z.net(false); await addLog(z, "push", { bench: sets(40, 10, 9) }); await settle(z, 900);
  await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await z.net(true); await z.ev(() => syncBack(true)); const now = () => z.ev(() => { const e = document.getElementById("toast"); return e.hidden ? "" : e.textContent; }); await until(async () => /เลยเก็บไว้/.test(await now()), "said"); await settle(z, 2000); assert.match(await now(), /เลยเก็บไว้/, "two seconds later"); assert.ok(S.doc("u1", id));
  // the same sets on another day are not a move
  const y = await phone(), msg = await said(y); await a.ev(() => syncBack(true)); await addLog(a, "push", { bench: sets(40, 10, 9) }, "2026-01-02"); await until(async () => S.doc("u1", "g-2026-01-02-push") && (await claimsSent(a)), "both"); await until(() => row1(a, id), "a has it"); await y.start(); await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await y.ev(() => syncBack(true)); await until(async () => /ตามอีกเครื่อง/.test(await msg()), "told");
});
// the next day, on a phone that was closed; the message and what is left are read afterwards
// left open over midnight, then looked at again
const dayOver = (ph) => ph.ev(() => { const R = Date; window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + 864e5); } static now() { return R.now() + 864e5; } }; Object.defineProperty(document, "hidden", { value: false, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
const nextDay = async (ph, days = 1) => { await ph.ctx.clock.install({ time: Date.now() + days * 864e5 }); await ph.start(false); await ph.p.waitForTimeout(3500); }, shut = async (ph) => { await settle(ph, 900); S.hook = () => ({ status: 500 }); await ph.p.close(); ph.p = null; await new Promise((r) => setTimeout(r, 400)); S.hook = null; await ph.net(true); }, press = (ph, n = 1) => ph.ev((n) => { for (let i = 0; i < n; i++) draft.ex["chest-press"].push({ kg: 40, reps: 3 - i, ok: true }); save("gymdraft", draft); }, n);
const W0 = () => ({ ...work(2), t0: Date.now() - 6e4 }), pull = (t0 = 99) => ({ prog: "pull", started: 1, t0, ex: { "lat-pulldown": [{ kg: 50, reps: 8, ok: true }] } });
for (const how of ["deleted", "moved to another day"]) for (const then of ["next day", "next day, another workout on the first phone", "next day, another workout on the first phone, closed at once", "same day, another workout on the first phone"]) await tc(`83 the saved copy ${how} while the same workout is still open here with one more set (${then}): that one stays`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, W0()); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2); await z.net(false); await press(z); await settle(z, 900); const d = await today(a), id = `g-${d}-push`;
  await a.ev(() => commitDraft(TODAY, "push", true)); await until(() => S.doc("u1", id) && claimsSent(a), "finished"); await z.net(true); await z.ev(() => syncBack(true)); await until(() => sentSets() === 3, "z goes on with it"); assert.equal(await z.ev(() => commitDraft(TODAY, "push", true)), false);
  const quick = /at once/.test(then); if (quick) S.hook = (q, u) => (q.method === "PUT" && u.pathname.endsWith("/settings") ? { status: 500 } : null);   // nothing more about the running workout gets out
  if (how === "deleted") await del(z, id); else assert.equal(await z.ev(() => { const x = new Date(TODAY + "T12:00:00"); x.setDate(x.getDate() - 2); return moveHistoryDate(logs[0], dkey(x)) || ""; }), ""); await until(() => !S.doc("u1", id), "deleted"); if (quick) await shut(z); else await until(() => claimsSent(z), "all sent");
  if (/another/.test(then)) { await a.net(false); await a.ev(() => { draft = { prog: "pull" }; }); await begin(a, pull()); await a.net(true); if (/^next/.test(then) && z.p) await shut(z); await a.ev(() => syncBack(true)); await until(() => server().draft.prog === "pull", "a's own one"); await settle(a); }
  if (/^next/.test(then)) { if (z.p) await shut(z); await nextDay(z); assert.equal(await z.ev((id) => logs.find((l) => logId(l) === id)?.ex["chest-press"].length, id), 3, "on the phone"); assert.equal(S.doc("u1", id)?.ex["chest-press"].length, 3, "on the server"); }
  else { for (let i = 0; i < 2; i++) for (const p of [z, a]) { await p.ev(() => syncBack(true)); await settle(p, 900); } assert.equal(await ticked(z), 3); assert.equal(await a.ev(() => draft.prog), "pull"); }
});
for (const end of ["cancelled", "finished and deleted"]) await tc(`84 ${end}, then the same program done again: the old one of a closed phone is not mixed into it`, async () => {
  const a = await phone(), z = await phone(); await a.start(); await begin(a, W0()); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2); const id = `g-${await today(a)}-push`; await shut(z);
  if (end === "cancelled") await a.ev(() => cancelProg()); else { await a.ev(() => commitDraft(TODAY, "push", true)); await until(() => S.doc("u1", id), "finished"); await del(a, id); await until(() => !S.doc("u1", id), "deleted"); }
  await begin(a, { ...work(0), t0: Date.now(), off: await a.ev(() => draft.off), ex: { "chest-press": [{ kg: 60, reps: 5, ok: true }], "pec-fly": [{ kg: 20, reps: 9, ok: true }] } }); await a.ev(() => commitDraft(TODAY, "push", true)); await until(() => S.doc("u1", id), "the new one"); await until(() => claimsSent(a), "all sent"); const { _s, ...was } = S.doc("u1", id), msg = await said(z);
  await nextDay(z); const { _s: _, ...now } = S.doc("u1", id); assert.deepEqual(now, was, "untouched on the server"); assert.deepEqual(await z.ev((id) => logs.filter((l) => logId(l) === id), id), [was]); assert.equal(await z.ev(() => asks.size), 0); assert.doesNotMatch(await msg(), /อีกเครื่อง/);
});
for (const why of ["days later", "saved by the version before this one"]) for (const more of [false, true]) await tc(`85 finished and deleted ${why}, no mark: ${more ? "changed here, kept" : "it does not come back"}`, async () => {
  const a = await phone(), z = await phone(), msg = await said(z); await a.start(); await begin(a, W0()); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2); const id = `g-${await today(a)}-push`; if (more) { await z.net(false); await press(z); } await shut(z);
  await a.ev((old) => { const r = commitDraft(TODAY, "push", true); if (old) { delete r.t0; save("gymlog", logs); } }, why !== "days later"); await until(() => S.doc("u1", id) && claimsSent(a), "finished"); if (why === "days later") { await shut(a); await a.ctx.clock.install({ time: Date.now() + 4 * 864e5 }); await a.start(); }
  await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await until(() => claimsSent(a), "all sent"); assert.deepEqual(server().draft.off ?? [], [], "no mark");
  await nextDay(z, 5); assert.equal(await row1(z, id), more); assert.equal(!!S.doc("u1", id), more); assert.match(await msg(), more ? /เลยเก็บไว้/ : /ตามอีกเครื่อง/);
});
await tc("86 the trace is of an earlier workout of that day: the later one, saved here by itself, stays", async () => {
  const a = await phone(), z = await phone(); await a.start(); await a.net(false); await begin(a, { ...W0(), t0: Date.now() - 9e5 }); await a.ev(() => commitDraft(TODAY, "push", true)); const id = `g-${await today(a)}-push`;
  await z.start(); await begin(z, W0()); await until(() => sentSets() === 2, "z's own one"); await shut(z); await begin(a, pull()); await a.net(true); await until(() => S.doc("u1", id) && server().draft.prog === "pull", "a sent"); await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await until(() => claimsSent(a), "all sent");
  await nextDay(z); assert.equal(await row1(z, id), true); assert.equal(S.doc("u1", id)?.ex["chest-press"].length, 2);
});
for (const what of ["note", "memo"]) for (const then of ["same day", "next day"]) await tc(`87 only a ${what} was written here before it was thrown away there (${then}): kept, and said`, async () => {
  const a = await phone(), z = await phone(), msg = await said(z); await a.start(); await begin(a, W0()); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2); const id = `g-${await today(a)}-push`; await z.net(false);
  await z.ev((w) => { if (w === "note") draft.note = "shoulder"; else draft.memo = { "chest-press": "shoulder" }; save("gymdraft", draft); }, what); if (then === "next day") await shut(z); await a.ev(() => cancelProg()); await until(() => sentSets() === 0, "thrown away");
  if (then === "same day") { await z.net(true); await z.ev(() => syncBack(true)); await settle(z); assert.equal(await ticked(z), 2); assert.equal(sentSets(), 2); assert.match(JSON.stringify(server().draft), /shoulder/); assert.equal((await msg()).split("เลยเก็บไว้").length, 2, "said once: " + await msg()); }
  else { await nextDay(z); assert.match(JSON.stringify(S.doc("u1", id)), /shoulder/); assert.equal(await row1(z, id), true); assert.match(await msg(), /เครื่องนี้แก้ไว้ เลยเก็บไว้/); }
});
await tc("88 a Myo-Reps set left half way, nothing changed here since: thrown away there, gone here too", async () => {
  const a = await phone(), z = await phone(); await a.start(); const w = W0(); w.ex["chest-press"].push({ kg: 40, reps: "", live: { kg: 40, R: [12, 4] } }); await begin(a, w); await until(() => server().draft?.ex?.["chest-press"]?.length === 3, "sent"); await z.start(); assert.equal(await ticked(z), 2); const id = `g-${await today(a)}-push`; await settle(z, 900); await z.net(false);
  await a.ev(() => cancelProg()); await until(() => sentSets() === 0, "thrown away"); await z.net(true); await dayOver(z); await z.p.waitForTimeout(4000); assert.equal(await row1(z, id), false); assert.equal(S.doc("u1", id), null);
});
await tc("89 a saved workout taken back with Undo while the first phone starts another: what was open again stays", async () => {
  const a = await phone(), z = await phone(); await a.start(); await z.start(); await begin(z, W0()); await until(() => sentSets() === 2, "sent"); const id = `g-${await today(z)}-push`; await z.ev(() => { userAt = Date.now(); undoMs = 20000; commitDraft(TODAY, "push", true); }); await until(() => S.doc("u1", id) && sentSets() === 0, "finished"); await z.ev(() => undoRun()); await until(() => !S.doc("u1", id) && sentSets() === 2, "open again"); await until(() => claimsSent(z), "all sent"); await shut(z);
  await a.net(false); await begin(a, pull()); await a.net(true); await a.ev(() => syncBack(true)); await until(() => server().draft.prog === "pull", "a's own one"); await nextDay(z); assert.equal(await row1(z, id), true); assert.equal(S.doc("u1", id)?.ex["chest-press"].length, 2);
});

/* ---- the backup file ---- */
const RICH = (day) => ({ food: { [day]: { done: { m1: true }, tags: { run: true, runData: { km: 5, sec: 1500 } }, log: [{ id: "z", n: "กล้วย", k: 90, p: 1 }] } }, gymLogs: [{ date: day, prog: "push", pn: "Push ของฉัน", ex: { bench: sets(40, 10, 9) }, names: { bench: "Bench" }, loc: "gym" }, { date: "2026-01-05", prog: "c-own", pn: "ขา", ex: { squat: sets(80, 5) }, names: { squat: "Squat" } }] });
const bkFile = (ph) => ph.ev(() => BK.make(bkNow()));
const bkOpenFile = async (ph, text, name = "f.json") => { await ph.ev(() => { userAt = Date.now(); show("more"); }); await ph.p.click('[data-act="io"]'); await ph.p.setInputFiles("#import-file", { name, mimeType: "application/json", buffer: Buffer.from(text) }); };
const bkGo = async (ph, way) => { await ph.p.waitForSelector("[data-bk-go]", { timeout: 12000 }); if (way) await ph.p.click(`[data-v="${way}"]`); await ph.p.click("[data-bk-go]"); };
const yes = (ph) => ph.p.click("#tx-ask [data-drop]");
const all = (ph) => ph.ev(() => { const { exportedAt, ...r } = JSON.parse(BK.make(bkNow())); return r; });
const fillPhone = async (ph) => ph.ev((day) => { logs = [{ date: "2026-01-05", prog: "c-own", pn: "ขา", ex: { squat: [{ kg: 80, reps: 5 }] }, names: { squat: "Squat" } }, { date: day, prog: "push", pn: "Push", ex: { bench: [{ kg: 40, reps: 10 }] }, names: { bench: "Bench" } }]; save("gymlog", logs); MP = { meals: MEALS_DEF.slice(0, 3), run: EXTRAS_DEF.run, bad: EXTRAS_DEF.bad, k: 2000, p: 130 }; mpApply(); save("mealplan", MP); food[day] = { done: { m1: true, "x-run": true }, tags: { run: true }, log: [{ id: "z", n: "กล้วย", k: 90, p: 1 }] }; save("mealcheck", food); BODY = [{ d: day, kg: 58.4 }]; save("body", BODY); PROGS.push.name = "Push ของฉัน"; PROGS["c-own"] = { name: "ขา", sub: "", loc: PROGS.push.loc, days: [2], ex: [{ id: "squat", n: "Squat", s: 5, r: "5", z: "🔩" }] }; saveProgs(); PROFILE = { ...PROFILE, w: 61 }; save("profile", PROFILE); }, "2026-01-07");
await tc("90 save a file, import it on another account: everything is there, and stays after opening again", async () => {
  const a = await phone(), z = await phone("u2"); await a.start(); await fillPhone(a); await until(() => claimsSent(a), "sent"); const want = await all(a); await z.start(); await bkOpenFile(z, await bkFile(a)); await bkGo(z, "same"); await yes(z); await until(async () => (await z.ev(() => logs.length)) === 2, "in"); await until(() => claimsSent(z), "sent"); assert.deepEqual(await all(z), want); await z.start(); await settle(z, 800); assert.deepEqual(await all(z), want, "after opening again"); assert.ok(S.doc("u2", "g-2026-01-05-c-own"));
});
await tc("91 a file from before (no places, no version of the programs): programs come in, nothing else is lost", async () => {
  const a = await phone(); await a.start(); await a.ev(() => { BODY = [{ d: "2026-01-01", kg: 60 }]; save("body", BODY); }); const locs = await a.ev(() => JSON.stringify(LOCS)); await until(() => claimsSent(a), "sent");
  const old = { exportedAt: "2026-01-08T00:00:00Z", weightUnitStored: "kg", displayUnit: "kg", ...RICH("2026-01-07"), programs: { push: { name: "Push ของฉัน", sub: "", loc: "nowhere", ex: [{ id: "bench", n: "Bench", s: 4, r: "6", z: "🔩" }] } }, exerciseLibrary: [{ id: "bench", n: "Bench", z: "🔩", s: 4, r: "6" }], restSettings: { bench: 120 } };
  await bkOpenFile(a, JSON.stringify(old)); await bkGo(a, "same"); await yes(a); await until(async () => (await a.ev(() => logs.length)) === 2, "in"); await until(() => claimsSent(a), "sent"); await a.start(); await settle(a, 800);
  assert.deepEqual(await a.ev(() => [PROGS.push.name, PROGS.push.ex.map((e) => [e.id, e.s, e.r]), PROGS.push.loc === LOCS[0].id, JSON.stringify(LOCS), BODY.length, PROFILE.w]), ["Push ของฉัน", [["bench", 4, "6"]], true, locs, 1, 70]); assert.equal(server().scheme, 4);
});
await tc("92 'add what is missing' leaves what is here alone; a second time there is nothing to add", async () => {
  const a = await phone(); await a.start(); await fillPhone(a); await until(() => claimsSent(a), "sent"); const f = JSON.parse(await bkFile(a)); f.gymLogs[0].ex.squat[0].kg = 999; f.gymLogs.push({ date: "2025-12-01", prog: "push", ex: { bench: sets(30, 10) } }); f.profile.w = 200;
  const was = await all(a); await bkOpenFile(a, JSON.stringify(f)); await bkGo(a); await until(async () => (await a.ev(() => logs.length)) === 3, "in"); const now = await all(a); assert.deepEqual({ ...now, gymLogs: now.gymLogs.slice(1) }, was); await until(() => S.doc("u1", "g-2025-12-01-push"), "sent");
  await bkOpenFile(a, JSON.stringify(f)); await bkGo(a); await a.p.waitForFunction(() => /มีครบแล้ว/.test(document.getElementById("toast").textContent)); assert.deepEqual(await all(a), now);
});
await tc("93 'same as the file': says what is lost, 'not yet' changes nothing, then it is gone on the other phone too, and Undo brings it back", async () => {
  const a = await phone(), z = await phone(); await a.start(); await fillPhone(a); await until(() => claimsSent(a), "sent"); await z.start(); const f = JSON.parse(await bkFile(a)); f.gymLogs = f.gymLogs.slice(1); f.food = {}; const was = await all(a);
  await bkOpenFile(a, JSON.stringify(f)); await a.p.waitForSelector("[data-bk-go]"); assert.match(await a.p.textContent('[data-v="same"]'), /workout 1 ครั้ง และ อาหาร 1 วัน ที่ไม่มีในไฟล์จะหาย/); await bkGo(a, "same"); await a.p.click("#tx-ask [data-keep]"); assert.deepEqual(await all(a), was);
  await bkGo(a, "same"); await a.p.click("#tx-ask [data-drop]"); await until(() => !S.doc("u1", "g-2026-01-05-c-own"), "deleted on the server"); await until(() => claimsSent(a), "sent"); await z.ev(() => syncBack(true)); await until(async () => (await z.ev(() => logs.length)) === 1, "on z"); assert.equal(await z.ev(() => !!food["2026-01-07"]?.done?.m1), false);
  await a.p.click("[data-undo]"); await until(() => S.doc("u1", "g-2026-01-05-c-own"), "back"); await until(() => claimsSent(a), "sent"); await a.start(); await settle(a, 800); assert.deepEqual(await all(a), was);
});
await tc("94 a wrong file, no room, no network, a workout running: nothing changes, and it says why", async () => {
  const a = await phone(); await a.start(); await fillPhone(a); await until(() => claimsSent(a), "sent"); const was = await all(a), f = JSON.parse(await bkFile(a)), told = () => a.ev(() => document.getElementById("toast").textContent);
  await bkOpenFile(a, '{"name":"something else"}'); await until(async () => /ไม่ใช่ไฟล์สำรอง/.test(await told()), "refused"); await a.ev(() => closeGen()); f.gymLogs = [{ date: "2025-01-01", prog: "push", ex: { bench: sets(1, 1) } }];
  await a.ev(() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "bktry") throw new Error("full"); return realSet.call(this, k, v); }; }); await bkOpenFile(a, JSON.stringify(f)); await bkGo(a); await until(async () => /เครื่องเต็ม/.test(await told()), "full"); assert.deepEqual(await all(a), was); await a.ev(() => { Storage.prototype.setItem = realSet; closeGen(); });
  await a.net(false); await bkOpenFile(a, JSON.stringify(f)); await a.p.waitForSelector("[data-bk-go]", { timeout: 12000 }); assert.equal(await a.p.isDisabled('[data-v="same"]'), true); assert.match(await a.p.textContent('[data-v="same"]'), /ต้องต่อเน็ต/); await bkGo(a); await until(async () => (await a.ev(() => logs.length)) === 3, "filled offline"); await a.net(true); await until(() => S.doc("u1", "g-2025-01-01-push"), "sent once there is a network", 15000); await until(() => claimsSent(a), "all");
  await begin(a, work(2)); await a.ev(() => { userAt = Date.now(); }); await a.p.evaluate(() => show("more")); await a.p.click('[data-act="io"]'); assert.match(await a.p.textContent("#gen-body"), /ยังไม่จบจะไม่อยู่ในไฟล์/); await a.ev(() => closeGen()); f.gymLogs.push({ date: "2025-01-02", prog: "push", ex: { bench: sets(1, 1) } }); await bkOpenFile(a, JSON.stringify(f)); await a.p.waitForSelector("[data-bk-go]"); assert.match(await a.p.textContent('[data-v="same"]'), /ค้างอยู่ก่อน/); await bkGo(a); await until(async () => (await a.ev(() => logs.length)) === 4, "filled"); assert.equal(await ticked(a), 2, "the running workout is still there");
});
await tc("95 a large file: 300 workouts all arrive although the server takes them in portions", async () => {
  const a = await phone(); await a.start(); let n = 0, left = 120; S.hook = (q, u) => (q.method === "PUT" && u.pathname.includes("/docs/") ? (left-- > 0 ? null : { status: 429 }) : null); const gymLogs = Array.from({ length: 300 }, (_, i) => ({ date: new Date(Date.UTC(2025, 0, 1) + i * 864e5).toISOString().slice(0, 10), prog: "push", ex: { bench: sets(40, 10, 9, 8) }, names: { bench: "Bench" } }));
  await a.ev(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...x) => st(f, ms === 16000 ? 600 : ms, ...x); }); await bkOpenFile(a, JSON.stringify({ ...JSON.parse(await bkFile(a)), gymLogs })); await bkGo(a); const have = () => gymLogs.filter((l) => S.doc("u1", `g-${l.date}-push`)).length;
  await until(() => have() >= 110 && left < 0, "first portion", 20000); assert.equal(await claimsSent(a), false); assert.ok(left > -8, "stops at the first refusal, does not hammer: " + left); left = 1000; await until(() => have() === 300, "all", 30000); await until(() => claimsSent(a), "says so"); void n;
});
await tc("97 'same as the file' asks also when only a new program or a changed day would go, and Undo brings kg / lb back too", async () => {
  const a = await phone(); await a.start(); await fillPhone(a); await until(() => claimsSent(a), "sent"); const f = JSON.parse(await bkFile(a)); f.displayUnit = "lb"; await a.ev(() => { PROGS.legs = { ...PROGS["c-own"], name: "Legs" }; saveProgs(); food["2026-01-07"].log.push({ id: "y", n: "ข้าว", k: 700, p: 9 }); save("mealcheck", food); }); await until(() => claimsSent(a), "sent"); const was = await all(a);
  await bkOpenFile(a, JSON.stringify(f)); await a.p.waitForSelector("[data-bk-go]"); const s = await a.p.textContent('[data-v="same"]'); assert.match(s, /โปรแกรม 1 โปรแกรม ที่ไม่มีในไฟล์จะหาย/); assert.match(s, /ที่แก้หลังบันทึกไฟล์ 2 รายการ กลับเป็นตามไฟล์/); await bkGo(a, "same"); await a.p.click("#tx-ask [data-keep]"); assert.deepEqual(await all(a), was);
  await bkGo(a, "same"); await a.p.click("#tx-ask [data-drop]"); await until(async () => (await a.ev(() => unit)) === "lb" && !(await a.ev(() => PROGS.legs)), "as in the file"); await a.p.click("[data-undo]"); await settle(a, 500); assert.deepEqual(await all(a), was);
  await a.ev(() => { PROFILE = null; save("profile", null); }); await until(() => claimsSent(a), "sent"); await bkOpenFile(a, JSON.stringify(f)); await bkGo(a); await until(() => a.ev(() => !!PROFILE), "profile in"); await a.p.click("[data-undo]"); assert.equal(await a.ev(() => PROFILE), null, "no profile before: none after Undo");
});
await tc("98 a damaged meal plan in the file: the app still opens and still sends", async () => {
  const a = await phone(); await a.start(); await bkOpenFile(a, JSON.stringify({ app: "weightgram", version: 2, mealPlan: { k: 2000, meals: [{ name: "x", k: 500 }, { id: 7 }], run: {}, bad: { name: 5 } }, profile: { w: 60 }, programs: { push: { name: "P" }, z: {} }, schedule: { plans: [{ id: 1 }] }, places: [{ id: "q" }] })); await bkGo(a, "same"); await settle(a, 500); if (await a.p.isVisible("#tx-ask [data-drop]")) await a.p.click("#tx-ask [data-drop]"); await settle(a, 1200);
  await a.start(); for (const v of ["home", "gym", "food", "stats", "more"]) { await a.ev((v) => show(v), v); await settle(a, 200); } await a.ev(() => { food[TODAY].tags.run = true; food[TODAY].tags.bad = true; DAY = TODAY; renderFood(); }); await addLog(a, "push", { bench: sets(1, 1) }, "2026-01-03"); await until(() => S.doc("u1", "g-2026-01-03-push"), "still sends");
});
await tc("96 a tampered file cannot run anything", async () => {
  const a = await phone(); await a.start(); const x = '<img src=x onerror="window.HACKED=1">', f = JSON.parse(await bkFile(a)); f.exportedAt = x; f.food = { "2026-01-07": { done: { [x]: true, m1: true }, tags: { run: true, runData: { km: x, sec: x } }, log: [{ id: x, n: x, k: x, p: x }], swap: { m1: { name: x, k: x, p: x, items: [x] } } } }; f.gymLogs = [{ date: "2026-01-07", prog: "push", pn: x, dur: x, loc: x, note: x, names: { bench: x }, ex: { bench: [{ kg: x, reps: 5, mini: [x] }] } }]; f.body = [{ d: "2026-01-07", kg: 60, fat: x, mm: x }]; f.displayUnit = x;
  f.programs = { push: { name: x, sub: x, icon: x, goal: x, loc: x, days: [x, 1], ex: [{ id: "bench", n: x, z: x, r: x, s: x, note: x, u: x, gif: "javascript:1", link: "javascript:window.HACKED=1" }] } }; f.exerciseLibrary = f.programs.push.ex; f.places = [{ id: "gym", name: x, icon: x, map: "javascript:1", dbMax: x, eq: [x], act: [x], types: [x] }]; f.profile = { sex: x, age: x, h: 170, w: 60, goal: x, act: x }; f.mealPlan = { name: x, k: x, p: x, meals: [{ id: "m1", name: x, time: x, k: x, p: x, items: [x] }] }; f.schedule = { active: x, plans: [{ id: x, name: x, n: x, slots: [x] }] }; f.recovery = { chest: x }; f.restSettings = { bench: x };
  await bkOpenFile(a, JSON.stringify(f)); await bkGo(a, "same"); await settle(a, 1500); if (await a.p.isVisible("#tx-ask [data-drop]")) await a.p.click("#tx-ask [data-drop]"); await settle(a, 1000);
  for (const v of ["home", "gym", "food", "stats", "more"]) { await a.ev((v) => { try { show(v); } catch (e) {} }, v); await settle(a, 300); } await a.ev(() => openSheet("push")); await settle(a, 300); await a.start(); await settle(a, 500); assert.equal(await a.ev(() => window.HACKED), undefined); assert.equal(await a.ev(() => document.querySelectorAll('img[src="x"]').length), 0);
});
await tc("99 an easy workout finished and deleted on one phone goes away on the other under its own name", async () => {
  const a = await phone(), z = await phone(), msg = await said(z); await a.start(); const t0 = Date.now() - 6e4; await a.ev(() => { PROGS.free = { name: "ออกแบบอิสระ", sub: "", ex: [] }; }); await begin(a, { ...work(2), prog: "free", extra: [{ id: "chest-press", n: "Chest Press", z: "x", s: 2, r: "10-12" }], t0, easy: 1, pn: "แบบง่าย ครั้งที่ 1" }); await until(() => sentSets() === 2, "sent"); await z.start(); assert.equal(await ticked(z), 2); await z.net(false);
  const id = await a.ev(() => logId(commitDraft(TODAY, "free", true))); await until(() => S.doc("u1", id), "finished"); assert.equal(S.doc("u1", id).easy, 1); assert.equal(S.doc("u1", id).t0, t0); await del(a, id); await until(() => !S.doc("u1", id), "deleted"); await until(() => sentSets() === 0, "no running workout");
  await z.net(true); await z.ev(() => syncBack(true)); await until(async () => (await ticked(z)) === 0, "gone on the other"); await settle(z); assert.match(await msg(), /ลบ แบบง่าย ครั้งที่ 1 วันนี้แล้ว ตามอีกเครื่อง/);
});

/* ---- the owner corrects something on the admin page (src/admin-data.js) while a phone has its own copy ---- */
const owner = async (doc, ...ch) => { await init(S.env); return edit(S.env, "u1", { what: "t", doc, changes: ch.map(([path, from, to]) => ({ path, from, to })) }); };
const KG = (d) => ["list", d, "kg"], B = [{ d: "2026-12-01", kg: 60 }, { d: "2026-12-10", kg: 85.5 }];
await tc("71 a corrected weight reaches an open phone, stays after its next save, and so does undoing it", async () => {
  S.seed("u1", "body", { list: B }); const a = await phone(); await a.start(); const kg = () => a.ev(() => BODY.find((x) => x.d === "2026-12-10").kg); assert.equal(await kg(), 85.5);
  assert.equal(await owner("body", [KG("2026-12-10"), 85.5, 58.5]), "ok"); await a.ev(() => syncBack(true)); await until(async () => (await kg()) === 58.5, "phone shows it");
  await a.ev(() => { BODY.push({ d: "2026-12-12", kg: 58 }); save("body", BODY); }); await until(() => S.doc("u1", "body").list.length === 3, "saved"); assert.deepEqual(S.doc("u1", "body").list.map((x) => x.kg), [60, 58.5, 58]);
  const id = S.env.DB.raw.prepare("SELECT id FROM admin_edits").get().id; assert.equal(await undo(S.env, id), "ok"); await a.ev(() => syncBack(true)); await until(async () => (await kg()) === 85.5, "back on the phone"); assert.equal(S.doc("u1", "body").list.length, 3);
});
await tc("72 corrected while the phone was offline with something of its own to send: both are kept", async () => {
  S.seed("u1", "body", { list: B }); const a = await phone(); await a.start(); await a.net(false); await a.ev(() => { BODY.push({ d: "2026-12-12", kg: 58 }); save("body", BODY); }); await settle(a, 1200);
  assert.equal(await owner("body", [KG("2026-12-10"), 85.5, 58.5]), "ok"); await a.net(true); await until(() => S.doc("u1", "body").list.length === 3, "sent"); await until(() => claimsSent(a), "all sent"); await a.start();
  assert.deepEqual([S.doc("u1", "body").list.map((x) => x.kg), await a.ev(() => BODY.map((x) => x.kg))], [[60, 58.5, 58], [60, 58.5, 58]]);
});
await tc("73 targets corrected in the middle of a workout: no ticked set is lost, the new target arrives", async () => {
  S.seed("u1", "settings", { ...S.doc("u1", "settings"), mealplan: { k: 1800, p: 90, cur: "mp1", saved: [{ id: "mp1", name: "A", k: 1800, p: 90 }], meals: [{ id: "m1", name: "A", time: "08:00", k: 500, p: 30, items: [] }] } });
  const a = await phone(); await a.start(); await begin(a, { ...work(2), t0: 5 }); await until(() => sentSets() === 2, "sent"); await a.net(false); await a.ev((X) => { draft.ex[X].push({ kg: 50, reps: 5, ok: true }); save("gymdraft", draft); }, X); const n = await ticked(a);
  assert.equal(await owner("settings", [["mealplan", "k"], 1800, 2000]), "ok"); await a.net(true); await until(() => sentSets() === n, "the set ticked offline"); await a.ev(() => syncBack(true));
  await until(async () => (await a.ev(() => MP.k)) === 2000, "new target"); await a.ev(() => mpTouch()); await settle(a, 1200); const m = S.doc("u1", "settings").mealplan; assert.deepEqual([m.k, m.saved[0].k, await ticked(a), n], [2000, 2000, 3, 3]);
});
// the message is there but "ส่งครบแล้ว" takes its place at once (known since PR 513, not part of this)
await tc("74 a workout deleted offline and corrected meanwhile comes back whole, and the phone says so", async () => {
  const a = await phone(); await a.start(); const d = await today(a), id = `g-${d}-push`; await addLog(a, "push", { bench: sets(400, 10, 10) }); await until(() => S.doc("u1", id), "sent"); await a.net(false);
  await a.ev(() => { logs = logs.filter((l) => { const it = l.prog === "push"; if (it) logGone(l); return !it; }); save("gymlog", logs); }); await settle(a, 800); assert.equal(await owner(id, [["ex", "bench", 0, "kg"], 400, 40]), "ok");
  await a.ev(() => { window.said = []; const f = toast; toast = (m, ...r) => { said.push([Math.round(performance.now()), m]); return f(m, ...r); }; });
  await a.net(true); await until(() => a.ev(() => said.some(([, m]) => m.includes("เลยยังไม่ลบ"))), "the phone says so"); await until(() => claimsSent(a), "settled"); await settle(a, 800);
  const want = [{ kg: 40, reps: 10 }, { kg: 400, reps: 10 }]; assert.deepEqual([S.doc("u1", id).ex.bench, await a.ev(() => logs.find((l) => l.prog === "push")?.ex.bench)], [want, want]);
});

await b.close();
console.log(fails.length ? `${fails.length} FAILED: ${fails.join(" · ")}` : "sync: all passed"); process.exit(fails.length ? 1 : 0);
