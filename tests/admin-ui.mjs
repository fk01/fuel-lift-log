// The owner's page in a real browser, on the real Worker with an in-memory database: the main ways through it, a wrong value, a change made
// meanwhile, no connection, typed-in HTML, the test strip; and what everybody else sees in the app when something is switched off.
// Run: node --no-warnings tests/admin-ui.mjs [folder for screenshots]
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import worker from "../src/worker.js";
import { init } from "../src/db.js";
import { d1 } from "./sync-server.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const shots = process.argv[2], out = [], db = d1(), types = { js: "text/javascript", css: "text/css", html: "text/html", woff2: "font/woff2", png: "image/png", json: "application/json", jpg: "image/jpeg" };
const file = (u) => { let f = path.resolve("public" + decodeURIComponent(u)); if (!path.extname(f)) f = path.join(f, "index.html"); return fs.existsSync(f) ? new Response(fs.readFileSync(f), { headers: { "content-type": types[path.extname(f).slice(1)] || "text/plain" } }) : new Response("", { status: 404 }); };
const env = { DB: db, TEST_SITE: "", ASSETS: { fetch: async (r) => file(new URL(r.url).pathname) } };
let O = "", ip = 0;
const srv = http.createServer(async (q, r) => {
  const ch = []; for await (const c of q) ch.push(c); const u = new URL(q.url, O);
  const res = /^\/(api|admin)(\/|$)/.test(u.pathname) ? await worker.fetch(new Request(u, { method: q.method, headers: { ...q.headers, "CF-Connecting-IP": "10.1." + (++ip >> 8) + "." + (ip & 255) }, ...(ch.length ? { body: Buffer.concat(ch) } : {}) }), env, {}) : file(u.pathname);
  r.writeHead(res.status, Object.fromEntries(res.headers)); r.end(Buffer.from(await res.arrayBuffer()));
});
await new Promise((d) => srv.listen(0, "127.0.0.1", d)); O = `http://127.0.0.1:${srv.address().port}`;
await init(env);
const sql = (q, ...a) => db.raw.prepare(q).run(...a), get = (q, ...a) => db.raw.prepare(q).get(...a), DAY = 864e5, NOW = Date.now(), D = (n) => new Date(NOW - n * DAY + 7 * 3600e3).toISOString().slice(0, 10);
let tick = 1000; const put = (uid, id, v) => sql("INSERT OR REPLACE INTO udocs VALUES (?,?,?,?)", uid, id, JSON.stringify(v), ++tick), doc = (uid, id) => JSON.parse(get("SELECT value FROM udocs WHERE uid=? AND id=?", uid, id).value);
const join = async (n, ago, name = n) => { env.TEST_SITE = "1"; const r = await fetch(O + "/api/auth/signup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: n + "@ex.com", password: "password-1", name }) }); env.TEST_SITE = "";
  const id = get("SELECT id FROM users WHERE email=?", n + "@ex.com").id; sql("UPDATE users SET gsub=?, created=? WHERE id=?", "g-" + n, NOW - ago * DAY, id); return { id, cookie: r.headers.get("set-cookie").split(";")[0] }; };
const P = { sex: "f", age: 28, h: 160, w: 58, goal: "keep", act: "mid", at: 1, name: "มิน" };
const boss = await join("boss", 100, "เจ้าของ"), min = await join("min", 20, "มิน"), nok = await join("nok", 12, "นก"), evil = await join("evil", 9, '<img src=x onerror="window.hacked=1">'), ton = await join("ton", 1, "ต้น");
sql("INSERT INTO config (k, v) VALUES ('LEGACY_OWNER', ?)", boss.id);
const g = `g-${D(3)}-push`, seed = () => {
  put(min.id, "settings", { profile: P, scheme: 4, mealplan: { k: 1800, p: 90, cur: "a", saved: [{ id: "a", name: "A", k: 1800, p: 90 }], meals: [{ id: "m1", name: "มื้อเช้า", time: "08:00", k: 500, p: 30, items: [] }] }, progs: { push: { name: "Push", ex: [{ id: "bp", n: "Bench Press" }] } } });
  put(min.id, "body", { list: [...Array(33)].map((_, i) => ({ d: D(40 - i), kg: 58 })).concat({ d: D(2), kg: 85.5 }) }); put(min.id, g, { date: D(3), prog: "push", ex: { bp: [{ kg: 400, reps: 10 }, { kg: 40, reps: 9 }] } });
  put(min.id, "f-" + D(1), { done: { m1: true }, tags: {}, log: [{ id: "x1", n: "ข้าวมันไก่", k: 600, p: 25 }] }); }; seed();
put(nok.id, "settings", { profile: { ...P, name: "นก" } }); put(evil.id, "settings", { profile: { ...P, name: '<img src=x onerror="window.hacked=1">' } }); put(boss.id, "settings", { profile: { ...P, name: "เจ้าของ" }, scheme: 4 });

const b = await chromium.launch(); let page, errs = [];
const open = async (who, url, size = { width: 375, height: 812 }) => { if (page) await page.context().close(); const c = await b.newContext({ viewport: size, deviceScaleFactor: shots ? 2 : 1, hasTouch: true }); if (who) { const [n, v] = who.cookie.split("="); await c.addCookies([{ name: n, value: v, url: O }]); }
  await c.addInitScript((uid) => { try { if (uid) localStorage.setItem("uid", uid); if (!localStorage.getItem("lang")) localStorage.setItem("lang", "th"); } catch (e) {} }, who && who.id); page = await c.newPage(); page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/status of (401|403|409|400|503)|ERR_INTERNET|Failed to load resource/.test(m.text())) errs.push(m.text()); }); await page.goto(O + url); return page; };
let sn = 0; const shot = async (n) => { if (shots) { await page.waitForTimeout(250); await page.screenshot({ path: `${shots}/${String(++sn).padStart(2, "0")}-${n}.png` }); } };
const tc = async (n, f) => { errs = []; sql("DELETE FROM config WHERE k LIKE 'SW%'"); try { await f(); assert.deepEqual(errs, []); console.log("ok", n); } catch (e) { out.push(n); console.log("FAIL", n, "→", String(e.message).split("\n").slice(0, 7).join(" / ")); await page?.screenshot({ path: "/tmp/admin-ui-fail.png" }).catch(() => {}); } };
const T = (s) => page.locator(s), text = () => page.evaluate(() => document.body.innerText), sees = (s) => page.waitForFunction((s) => document.body.innerText.includes(s), s, { timeout: 5000 }), val = (doc_, f) => f(doc(min.id, doc_));

await tc("the owner's way in: More › หน้าแอดมิน; nobody else has the row", async () => {
  await open(boss, "/#more"); await T("[data-admin]").waitFor(); await T("[data-admin]").scrollIntoViewIfNeeded(); await shot("row"); assert.match(await T("[data-admin]").innerText(), /หน้าแอดมิน\s+คนใหม่ ข้อมูล เปิดปิดฟีเจอร์/); await T("[data-admin]").click(); await page.waitForURL("**/admin"); await sees("กดเริ่มเล่น"); await shot("overview");
  await open(min, "/#more"); await T("[data-logout]").waitFor(); assert.equal(await T("[data-admin]").count(), 0);
});
await tc("where new people stop → who they are → one person → correct a weight → undo", async () => {
  await open(boss, "/admin"); await sees("2 คนตั้งแผนแล้วยังไม่กดเริ่มเล่น"); assert.doesNotMatch(await text(), /เว็บทดสอบ/); await T("button.step.most").click(); await sees("นก"); assert.doesNotMatch(await text(), /ต้น|เจ้าของ/); await shot("stopped"); await page.getByText("ดูทุกคน").click(); await sees("5 คน"); assert.equal(await page.evaluate(() => window.hacked), undefined);
  await T("#q").fill("มิน"); await sees("1 คน"); await T(".list a.row").click(); await sees("Workout ที่เล่นจบ"); await sees("แสดง 30 รายการล่าสุด"); await shot("person");
  await page.getByRole("button", { name: "85.5 kg" }).click(); const i = page.getByLabel("น้ำหนักตัว kg"), save = page.getByRole("button", { name: "บันทึก" }); assert.ok(await save.isDisabled()); for (const bad of ["999", "abc", "-3", ""]) { await i.fill(bad); await save.click(); await sees("น้ำหนักตัว kg ใส่ตัวเลข 20 ถึง 400"); } await shot("wrong");
  assert.equal(val("body", (d) => d.list.at(-1).kg), 85.5); await i.fill("58.5"); await save.click(); await sees("บันทึกแล้ว"); assert.equal(val("body", (d) => d.list.at(-1).kg), 58.5); await sees("85.5 เป็น 58.5"); await T("[data-undo]").scrollIntoViewIfNeeded(); await shot("log"); await T("[data-undo]").click(); await sees("ย้อนกลับแล้ว"); assert.equal(val("body", (d) => d.list.at(-1).kg), 85.5);
});
await tc("every other thing that can be corrected: name, targets, a set, a tick, a food entry", async () => {
  seed(); await open(boss, "/admin#p-" + min.id); const go = async (row, f) => { await sees("ข้อมูลหลัก"); await page.getByRole("button", { name: row }).first().click(); await f(); await page.getByRole("button", { name: "บันทึก" }).click(); await sees("บันทึกแล้ว"); await page.waitForFunction(() => !document.querySelector("form")); };
  await go("ชื่อที่แสดงในแอป", () => page.getByLabel("ชื่อ", { exact: true }).fill("มินนี่")); assert.equal(get("SELECT name FROM users WHERE id=?", min.id).name, "มินนี่");
  await go("เป้าต่อวัน", () => page.getByLabel("พลังงาน kcal").fill("1900")); assert.equal(val("settings", (d) => d.mealplan.k), 1900); await go("Push", async () => { await page.getByLabel("Bench Press เซ็ต 1 kg").fill("40"); await shot("workout"); }); assert.deepEqual(val(g, (d) => d.ex.bp.map((s) => s.kg)), [40, 40]);
  await go("ติ๊กแล้ว 1 มื้อ", async () => { await page.getByRole("switch", { name: "มื้อเช้า กินแล้ว" }).click(); await page.getByLabel("โปรตีน g").fill("30"); await shot("food"); }); const f = doc(min.id, "f-" + D(1)); assert.deepEqual([f.done.m1, f.log[0].p], [false, 30]); assert.equal(await T("[data-undo]").count(), 4);
});
await tc("a comma stays in a name; a blank set reads as empty in the log; a slow answer for somebody else does not take over", async () => {
  seed(); put(min.id, g, { date: D(3), prog: "push", ex: { bp: [{ kg: "", reps: 10 }] } }); await open(boss, "/admin#p-" + min.id); await page.getByRole("button", { name: "ชื่อที่แสดงในแอป" }).click(); await page.getByLabel("ชื่อ", { exact: true }).fill("มิน, PT"); await page.getByRole("button", { name: "บันทึก" }).click(); await sees("มิน, PT"); await sees("บันทึกแล้ว"); assert.equal(get("SELECT name FROM users WHERE id=?", min.id).name, "มิน, PT");
  await page.getByRole("button", { name: "Push" }).click(); await page.getByLabel("Bench Press เซ็ต 1 kg").fill("40"); await page.getByRole("button", { name: "บันทึก" }).click(); await sees("ว่าง เป็น 40"); await T('.tabs a[href="#people"]').click(); await sees("5 คน"); assert.match(await text(), /มิน, PT/);
  await page.route("**/api/admin/person", async (r) => { if (r.request().postData().includes(min.id)) await new Promise((d) => setTimeout(d, 700)); await r.continue(); }); await page.evaluate((id) => { location.hash = "p-" + id; }, min.id); await page.waitForTimeout(50); await page.evaluate((id) => { location.hash = "p-" + id; }, nok.id); await sees("nok@ex.com"); await page.waitForTimeout(1000); assert.match(await text(), /nok@ex.com/); await page.unroute("**/api/admin/person");
});
await tc("saved, or refused, after somebody else was opened: still said, and the other page is left alone", async () => {
  for (const refused of [false, true]) { seed(); await open(boss, "/admin#p-" + min.id); await page.getByRole("button", { name: "85.5 kg" }).click(); await page.getByLabel("น้ำหนักตัว kg").fill("58.5"); if (refused) put(min.id, "body", { list: [{ d: D(2), kg: 70 }] });
    await page.route("**/api/admin/edit", async (r) => { await new Promise((d) => setTimeout(d, 900)); await r.continue(); }); await page.getByRole("button", { name: "บันทึก" }).click(); await page.evaluate((id) => { location.hash = "p-" + id; }, nok.id); await sees("nok@ex.com"); await sees(refused ? "เพิ่งเปลี่ยน" : "บันทึกแล้ว"); assert.match(await text(), /nok@ex.com/); }
});
await tc("not saved after somebody else was opened: said; saved but the page cannot load again: not called a failure", async () => {
  seed(); await open(boss, "/admin#p-" + min.id); const save = async () => { await page.getByRole("button", { name: "85.5 kg" }).click(); await page.getByLabel("น้ำหนักตัว kg").fill("58.5"); await page.getByRole("button", { name: "บันทึก" }).click(); };
  await page.route("**/api/admin/edit", async (r) => { await new Promise((d) => setTimeout(d, 900)); await r.fulfill({ status: 503, json: {} }); }); await save(); await page.evaluate((id) => { location.hash = "p-" + id; }, nok.id); await sees("nok@ex.com"); await sees("ยังไม่ได้บันทึก"); assert.equal(val("body", (d) => d.list.at(-1).kg), 85.5); await page.unroute("**/api/admin/edit");
  await open(boss, "/admin#p-" + min.id); await sees("85.5"); await page.route("**/api/admin/person", (r) => r.fulfill({ status: 503, json: {} })); await save(); await sees("บันทึกแล้ว"); await sees("ลองใหม่"); assert.equal(val("body", (d) => d.list.at(-1).kg), 58.5); await page.unroute("**/api/admin/person"); await page.getByRole("button", { name: "ลองใหม่" }).click(); await sees("85.5 เป็น 58.5");
});
await tc("a long decimal (a weight typed in lb) is shown short, and stays exact until it is changed", async () => {
  seed(); put(min.id, "body", { list: [{ d: D(2), kg: 58.05982373 }] }); await open(boss, "/admin#p-" + min.id); await page.getByRole("button", { name: "58.06 kg" }).click(); const i = page.getByLabel("น้ำหนักตัว kg"), save = page.getByRole("button", { name: "บันทึก" }); assert.equal(await i.inputValue(), "58.06"); await i.fill("59"); await i.fill("58.06"); assert.ok(await save.isDisabled()); await i.fill("59"); await save.click(); await sees("58.06 เป็น 59"); await T("[data-undo]").click(); await sees("ย้อนกลับแล้ว"); assert.equal(val("body", (d) => d.list[0].kg), 58.05982373);
});
await tc("changed on the phone while the page was open: told, the new value is shown, nothing overwritten", async () => {
  seed(); await open(boss, "/admin#p-" + min.id); await page.getByRole("button", { name: "85.5 kg" }).click(); put(min.id, "body", { list: [{ d: D(2), kg: 57 }] }); await page.getByLabel("น้ำหนักตัว kg").fill("58.5"); await page.getByRole("button", { name: "บันทึก" }).click(); await sees("ข้อมูลนี้เพิ่งเปลี่ยนไป"); await sees("57 kg"); assert.equal(val("body", (d) => d.list[0].kg), 57);
});
await tc("no connection while saving: said next to the button, what was typed stays", async () => {
  seed(); await open(boss, "/admin#p-" + min.id); await page.getByRole("button", { name: "85.5 kg" }).click(); await page.getByLabel("น้ำหนักตัว kg").fill("58.5"); await page.context().setOffline(true); const s = page.getByRole("button", { name: "บันทึก" }); await s.click(); await sees("ต่อเน็ตไม่ได้"); assert.equal(await page.getByLabel("น้ำหนักตัว kg").inputValue(), "58.5"); await page.context().setOffline(false); await s.click(); await sees("บันทึกแล้ว");
});
await tc("not the owner: a plain page with a way back, no data", async () => { for (const [w, s, m] of [[null, 401, "เข้าสู่ระบบในแอปก่อน"], [min, 403, "เฉพาะเจ้าของแอป"]]) { await open(w, "/"); const r = await page.goto(O + "/admin"); assert.equal(r.status(), s); await sees(m); await shot("refused-" + s); assert.equal(await T("script").count(), 0); } });
await tc("signed out while the page was open: said, with a way back", async () => { await open(boss, "/admin"); await sees("กดเริ่มเล่น"); await page.context().clearCookies(); await T('.tabs a[href="#people"]').click(); await T(".list a.row").first().click(); await sees("ออกจากระบบไปแล้ว"); });
await tc("switches: off asks first and says what happens, on does not; everybody's app says it is paused", async () => {
  await open(boss, "/admin#switches"); await sees("เปิดปิดฟีเจอร์"); await shot("switches"); const sw = (k) => T(`[data-sw="${k}"]`); for (const k of ["push", "telegram", "signup"]) { await sw(k).click(); await T(`[data-off="${k}"]`).waitFor(); if (k === "push") { await page.getByText("ยังไม่ปิด").click(); assert.equal(await sw(k).getAttribute("aria-checked"), "true"); await sw(k).click(); await shot("ask"); } await T(`[data-off="${k}"]`).click(); await page.waitForFunction((k) => document.querySelector(`[data-sw="${k}"]`).getAttribute("aria-checked") === "false", k); }
  await shot("off"); await open(min, "/#more"); await page.waitForFunction(() => document.getElementById("push-state").textContent.includes("ปิดชั่วคราว")); assert.ok(await T("#push-on").isHidden()); await T("#push-state").evaluate((e) => e.scrollIntoView({ block: "center" })); await shot("app-paused");
  env.TEST_SITE = "1"; try { await open(null, "/"); await T("#acct-sw").click(); await T("#acct-email").fill("z@ex.com"); await T("#acct-pw").fill("password-1"); await T("#acct-go").click(); await sees("ตอนนี้ยังไม่เปิดรับสมัคร"); await shot("app-signup"); } finally { env.TEST_SITE = ""; }
  await open(boss, "/admin#switches"); await sw("push").click(); await page.waitForFunction(() => document.querySelector('[data-sw="push"]').getAttribute("aria-checked") === "true"); sql("DELETE FROM config WHERE k LIKE 'SW%'"); await open(min, "/#more"); await page.waitForFunction(() => /ยังไม่เปิดแจ้งเตือน|เปิดแจ้งเตือน/.test(document.getElementById("push-state").textContent));
});
await tc("Telegram paused: the row says so, a linked account can still unlink", async () => {
  sql("INSERT INTO config (k, v) VALUES ('SW_telegram', '{\"on\":false}')"); await open(min, "/#more"); await T("[data-logout]").waitFor(); await page.waitForLoadState("networkidle"); await page.evaluate(() => { TG = { ready: true, linked: true, off: true, push: false, username: "min", days: [], time: "18:00" }; tgRow(); }); await T('#v-more [data-act="tg"]').click(); await sees("ปิดชั่วคราว ตอนนี้ยังไม่ส่งแจ้งเตือน"); assert.ok(await T("#tg-test").isDisabled()); assert.ok(await T("#tg-off").isVisible()); await page.evaluate(() => { closeGen(); TG.linked = false; tgRow(); }); assert.equal(await T("#tg-mc").innerText(), ""); sql("DELETE FROM config WHERE k LIKE 'SW%'");
});
await tc("test site: the strip stays on top while scrolling and covers nothing; the title says it", async () => {
  env.TEST_SITE = "1"; try { for (const size of [{ width: 375, height: 700 }, { width: 1200, height: 700 }]) { seed(); await open(boss, "/admin#p-" + min.id, size); await sees("อาหาร"); await T("#test-strip").waitFor(); const at = () => page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return [r("#test-strip").top, r("#test-strip").bottom, r(".top").top]; }); assert.deepEqual(await at(), [0, 24, 24]); await page.mouse.wheel(0, 900); await page.waitForFunction(() => scrollY > 300); assert.deepEqual(await at(), [0, 24, 24]); await shot("strip"); assert.match(await page.title(), /^\[ทดสอบ\]/); } } finally { env.TEST_SITE = ""; }
});
await b.close(); srv.close(); console.log(out.length ? `${out.length} FAILED: ${out.join(" · ")}` : "admin-ui: all passed"); process.exit(out.length ? 1 : 0);
