// The sign-in screen and "delete my account" in a real browser, against the real Worker code on an in-memory database.
// Google's button is a stand-in that hands over a token signed by our own key. Run: node --no-warnings tests/account-ui.mjs [text in a test's name]
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { CID, token } from "./google-stub.mjs";
import { d1 } from "./sync-server.mjs";
import worker from "../src/worker.js";
const { chromium } = createRequire(import.meta.url)("playwright");

// one after the other they would take minutes: the file starts itself 4 times and shares them out
const only = process.argv[2], part = process.env.UI_PART; let nth = 0;
if (!only && part === undefined) {
  const codes = await Promise.all([0, 1, 2, 3].map((i) => new Promise((ok) => spawn(process.execPath, ["--no-warnings", process.argv[1]], { stdio: "inherit", env: { ...process.env, UI_PART: String(i) } }).on("exit", ok))));
  process.exit(codes.some((c) => c !== 0) ? 1 : 0);
}
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json", woff2: "font/woff2" };
const DB = d1(), REAL = { DB, GOOGLE_CLIENT_ID: CID }, TEST = { DB, GOOGLE_CLIENT_ID: "", TEST_SITE: "1" };
const sql = (q, ...a) => DB.raw.prepare(q).all(...a).map((r) => ({ ...r })), run = (q, ...a) => DB.raw.prepare(q).run(...a);
let env = REAL, hook = null, after = null, n = 0;
const srv = http.createServer(async (q, r) => {
  const url = new URL(q.url, "http://x");
  if (url.pathname.startsWith("/api/")) {
    const c = []; for await (const x of q) c.push(x);
    const h = hook && hook(q, url); if (h === "drop") return q.socket.destroy(); if (h) { r.writeHead(h, { "content-type": "application/json" }); return r.end("{}"); }
    const res = await worker.fetch(new Request(base + q.url, { method: q.method, headers: { ...q.headers, "CF-Connecting-IP": "ip" + n++ }, ...(c.length ? { body: Buffer.concat(c) } : {}) }), env), body = await res.text();
    if (after && after(q, url)) return q.socket.destroy();   // done, but the answer never arrives
    r.writeHead(res.status, { "content-type": "application/json", ...(res.headers.get("set-cookie") ? { "set-cookie": res.headers.get("set-cookie") } : {}) }); return r.end(body);
  }
  const f = path.join(root, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
const base = `http://localhost:${srv.address().port}`, b = await chromium.launch(), fails = [];
const GSI = "window.google={accounts:{id:{initialize(o){this.o=o},renderButton(el,o){window.gsiOpts=o;const x=document.createElement('button');x.id='gsi';x.textContent='G';x.style.cssText='width:100%;height:52px';x.onclick=async()=>this.o.callback({credential:await window.gsiToken()});el.appendChild(x)}}}}";
let open = [];
async function phone({ sub = "u" + n, ua, lang = "th", gsi = () => true, launch = "", seed = {} } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...(ua ? { userAgent: ua } : {}) }), ph = { ctx, errs: [], loads: [], sub, gsi };
  await ctx.exposeFunction("gsiToken", () => token({ sub, email: sub + "@ex.com", name: sub }));
  await ctx.route("https://accounts.google.com/**", (r) => (ph.gsi() ? r.fulfill({ contentType: "text/javascript", body: GSI }) : r.abort()));
  await ctx.route("https://telegram.org/**", (r) => r.fulfill({ contentType: "text/javascript", body: `window.Telegram={WebApp:{initData:"x",isVersionAtLeast:()=>false,ready(){},expand(){},onEvent(){},openLink(u){window.opened=u}}}` }));
  await ctx.addInitScript(([l, s]) => { if (!localStorage.getItem("lang")) { localStorage.setItem("lang", l); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v)); } }, [lang, seed]);
  const p = ph.p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on("pageerror", (e) => ph.errs.push(e.message)); p.on("request", (q) => ph.loads.push(new URL(q.url()).pathname));
  ph.ev = (f, a) => p.evaluate(f, a); ph.go = async (u = "/") => { await p.goto(base + u + launch); await p.waitForFunction(() => typeof cloudLoad === "function" && typeof gsRefresh === "function"); };
  open.push(ph); return ph;
}
const PROFILE = { sex: "m", age: 30, h: 170, w: 70, goal: "keep", act: "mid", at: 1 };
const until = async (f, what, ms = 9000) => { const t0 = Date.now(); for (;;) { let v; try { v = await f(); } catch (e) { v = false; } if (v) return v; if (Date.now() - t0 > ms) throw new Error("never happened: " + what); await new Promise((r) => setTimeout(r, 100)); } };
const uidOf = (sub) => sql("SELECT id FROM users WHERE gsub = ?", sub)[0]?.id;
async function signIn(ph) {
  await ph.go(); await ph.p.waitForSelector("#gsi"); await ph.p.click("#g-wrap"); await until(() => uidOf(ph.sub), "account made");
  if (!sql("SELECT id FROM udocs WHERE uid = ? AND id = 'settings'", uidOf(ph.sub)).length) run("INSERT INTO udocs VALUES (?, 'settings', ?, 1)", uidOf(ph.sub), JSON.stringify({ profile: PROFILE, unit: "kg", scheme: 4, restCfg: {} }));
  await until(() => ph.ev(() => ME && loaded && localUid() === ME.id), "signed in"); if (await ph.ev(() => !PROFILE || !document.getElementById("onb").hidden)) { await ph.go(); await until(() => ph.ev(() => ME && loaded && PROFILE && document.getElementById("onb").hidden), "profile"); }
  await until(() => ph.ev(() => !syncPending().length), "all sent");
}
const turn = (on) => run("INSERT OR REPLACE INTO config (k, v) VALUES ('SW_delete', ?)", JSON.stringify({ on, at: 1 }));
const more = async (ph) => { await ph.ev(() => show("more")); await ph.p.waitForSelector("#acct-menu [data-logout]"); };
const sheet = async (ph) => { await more(ph); await ph.p.click("[data-acct-del]"); await ph.p.waitForSelector("#da-in"); };
const signedOut = (ph) => until(() => ph.ev(() => !document.getElementById("login").hidden && !!document.getElementById("gsi")), "sign-in screen");
const top = (ph) => ph.p.locator("#acct-top").innerText();
const eat = (ph, id) => ph.ev((id) => { food[TODAY] = food[TODAY] || { done: {}, tags: {} }; food[TODAY].done[id] = true; save("mealcheck", food); }, id);
await worker.fetch(new Request(base + "/api/auth/status"), REAL);   // creates the tables
async function tc(name, fn) {
  if (only ? !name.includes(only) : nth++ % 4 !== +part) return; open = []; env = REAL; hook = after = null; turn(true);
  try { await fn(); const e = open.flatMap((p) => p.errs); if (e.length) throw new Error("page errors: " + e.join(" | ")); console.log("ok", name); }
  catch (e) { fails.push(name); console.log("FAIL", name, "→", String(e.message).split("\n").slice(0, 6).join(" / ")); } finally { for (const p of open) await p.ctx.close(); }
}

/* ---- the sign-in screen ---- */
await tc("sign in: one Google button and one line, no email, password or Face ID; a tap signs in", async () => {
  const a = await phone({ sub: "one" }); await a.go(); await a.p.waitForSelector("#gsi");
  assert.equal(await a.p.locator("#acct-hint").innerText(), "เข้าครั้งแรกหรือเคยใช้แล้ว กดปุ่มเดียวกัน"); assert.equal(await a.p.locator("#login input, #login form").count(), 0);
  assert.equal(/Face ID|รหัสผ่าน|อีเมล/.test(await a.p.locator("body").innerText()), false); assert.equal(await a.p.locator("#login-err").isVisible(), false);
  assert.equal(a.loads.some((u) => u.includes("test-login")), false); await signIn(a); assert.equal(await a.p.locator("#login").isVisible(), false); await more(a); assert.equal(await a.p.locator('[data-act="pk"]').count(), 0);
});
await tc("sign in: Google cannot be reached → says so, try again works", async () => {
  let up = false; const a = await phone({ gsi: () => up }); await a.go(); await a.p.waitForSelector("#login-err .acct-out"); assert.match(await a.p.locator("#login-err").innerText(), /เปิดปุ่ม Google ไม่ได้/); assert.equal(await a.p.locator("#g-wrap").isVisible(), false);
  up = true; await a.p.click("#login-err .acct-out"); await a.p.waitForSelector("#gsi"); assert.equal(await a.p.locator("#login-err").isVisible(), false);
});
await tc("sign in: refused by the server → says so and the button stays", async () => {
  const a = await phone(); await a.go(); await a.p.waitForSelector("#gsi"); hook = (q, u) => (u.pathname === "/api/auth/google" ? 401 : null); await a.p.click("#g-wrap");
  await until(async () => /เข้าสู่ระบบไม่สำเร็จ/.test(await a.p.locator("#login-err").innerText()), "message"); assert.equal(await a.ev(() => document.getElementById("g-wrap").classList.contains("wait")), false);
});
await tc("sign in: the first answer never came, the account question is asked again", async () => {
  hook = (q, u) => (u.pathname === "/api/auth/status" ? "drop" : null); const a = await phone(); await a.go(); await a.p.waitForSelector("#login-err .acct-out"); hook = null; await a.p.click("#login-err .acct-out"); await a.p.waitForSelector("#gsi");
});
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ";
await tc("inside LINE: the way out instead of a Google button; still in LINE afterwards → copy the link", async () => {
  const a = await phone({ ua: IOS + "Safari Line/14.10.0" }); await a.go(); await a.p.waitForSelector(".acct-out"); assert.equal(await a.p.locator("#g-wrap").isVisible(), false); assert.match(await top(a), /LINE ไม่ได้[\s\S]*เบราว์เซอร์เท่านั้น[\s\S]*เปิดในเบราว์เซอร์/);
  const went = a.p.waitForRequest((q) => q.url() === base + "/?openExternalBrowser=1"); await a.p.click(".acct-out"); await went; await until(async () => /คัดลอกลิงก์/.test(await top(a)), "second way"); assert.equal(new URL(a.p.url()).search, "");
  await a.ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base }); await a.p.click(".acct-out"); await until(async () => /คัดลอกลิงก์แล้ว/.test(await a.p.locator("#acct-hint").innerText()), "copied"); assert.equal(await a.ev(() => navigator.clipboard.readText()), base + "/");
  assert.equal(a.loads.some((u) => u.includes("gsi")), false);
});
await tc("the address LINE opens in the real browser is the normal sign-in", async () => { const a = await phone(); await a.go("/?openExternalBrowser=1"); await a.p.waitForSelector("#gsi"); assert.equal(new URL(a.p.url()).search, ""); assert.equal(await a.p.locator("#acct-top").isVisible(), false); });
for (const [name, ua] of [["Facebook", IOS + "Mobile/15E148 [FBAN/FBIOS;FBAV/480.0]"], ["Instagram", IOS + "Mobile/15E148 Instagram 350.0"], ["an Android app", "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Version/4.0 Chrome/130 Mobile Safari/537.36"]])
  await tc(`inside ${name}: how to get out, no Google button`, async () => { const a = await phone({ ua }); await a.go(); await a.p.waitForSelector(".acct-out"); assert.match(await top(a), /ในแอปนี้ไม่ได้[\s\S]*⋯/); assert.equal(await a.p.locator("#g-wrap").isVisible(), false); });
await tc("inside Telegram, not linked: browser first, and the Google button stays", async () => {
  const a = await phone({ launch: "#tgWebAppData=x" }); await a.go(); await a.p.waitForSelector("#gsi"); assert.match(await top(a), /เข้าครั้งแรกในเบราว์เซอร์[\s\S]*Telegram/); await a.p.click(".acct-out"); assert.equal(await a.ev(() => window.opened), base + "/"); assert.equal(await a.ev(() => sessionStorage.getItem("tgauth")), null);
});
await tc("test site: the email form is there and works; the server has it only there", async () => {
  env = TEST; const a = await phone(); await a.go(); await a.p.waitForSelector("#acct-email"); await a.p.fill("#acct-email", "x"); await a.p.click("#acct-go"); assert.equal(await a.p.locator("#err-email").isVisible(), true);
  await a.p.click("#acct-sw"); await a.p.fill("#acct-name", "T"); await a.p.fill("#acct-email", "t@ex.com"); await a.p.fill("#acct-pw", "password-1"); await a.p.click("#acct-go"); await until(() => a.ev(() => ME && ME.email === "t@ex.com"), "signed up");
  const c = await phone(); await c.go(); await c.p.waitForSelector("#acct-email"); await c.p.fill("#acct-email", "t@ex.com"); await c.p.fill("#acct-pw", "password-2"); await c.p.click("#acct-go"); await c.p.waitForSelector("#err-pw:not([hidden])"); await c.p.fill("#acct-pw", "password-1"); await c.p.click("#acct-go"); await until(() => c.ev(() => ME && ME.email === "t@ex.com"), "signed in");
});

/* ---- deleting the account ---- */
await tc("delete: switch off or the owner's account → the row says why and does nothing", async () => {
  turn(false); const a = await phone({ sub: "off" }); await signIn(a); await more(a); assert.match(await a.p.locator("[data-acct-nodel]").innerText(), /ยังปิดอยู่ ติดต่อผู้ดูแลแอป/); assert.equal(await a.p.locator("[data-acct-del]").count(), 0);
  turn(true); run("INSERT OR REPLACE INTO config VALUES ('LEGACY_OWNER', ?)", uidOf("off")); await a.go(); await until(() => a.ev(() => !!ME), "me"); await more(a); assert.match(await a.p.locator("[data-acct-nodel]").innerText(), /บัญชีดูแลแอป/); run("DELETE FROM config WHERE k = 'LEGACY_OWNER'");
});
await tc("delete: counts, the word, then everything is gone here and on the server", async () => {
  const a = await phone({ sub: "del" }); await signIn(a); await eat(a, "m1");
  await a.ev(() => { logs.push({ date: TODAY, prog: "push", ex: { a: [{ kg: 1, reps: 1 }] }, names: { a: "A" }, pn: "P" }); save("gymlog", logs); food["2026-01-01"] = { done: {}, tags: {} }; });
  await a.ev(() => new Promise((ok) => { const q = indexedDB.open("wg-bg", 1); q.onupgradeneeded = () => q.result.createObjectStore("f"); q.onsuccess = () => { const x = q.result.transaction("f", "readwrite"); x.objectStore("f").put(new Blob(["x"]), "photo"); x.oncomplete = ok; }; }));
  await sheet(a); const txt = await a.p.locator(".da").innerText(); assert.match(txt, /ประวัติเทรน\s+1 ครั้ง\s+บันทึกการกิน\s+1 วัน/);
  const go = a.p.locator(".da [data-go]"); assert.equal(await go.isDisabled(), true); for (const [w, off] of [["ลบ", true], ["ลบบัญชีx", true], [" ลบบัญชี ", false]]) { await a.p.fill("#da-in", w); assert.equal(await go.isDisabled(), off, w); }
  const uid = uidOf("del"); await go.click(); await signedOut(a); assert.match(await top(a), /ลบบัญชีแล้ว\s+ข้อมูลทั้งหมดถูกลบออกแล้ว/);
  assert.equal(uidOf("del"), undefined); assert.equal(sql("SELECT * FROM udocs WHERE uid = ?", uid).length, 0);
  const left = await a.ev(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)); for (const x of [uid, "m1\\\":true", "2026-01-01", '\\"h\\":170']) assert.equal(left.includes(x), false, x + " still on the phone"); assert.equal(await a.ev(() => localStorage.getItem("uid")), null); assert.deepEqual(await a.ev(() => [logs.length, PROFILE]), [0, null]);
  assert.equal(await a.ev(() => new Promise((ok) => { const q = indexedDB.open("wg-bg", 1); q.onsuccess = () => { const g = q.result.transaction("f").objectStore("f").count(); g.onsuccess = () => ok(g.result); }; })), 0);
  await a.go(); await signedOut(a); assert.equal(await a.p.locator("#acct-top").isVisible(), false, "said once");
});
await tc("delete: ไม่ลบ closes the sheet, English asks for DELETE", async () => {
  const a = await phone({ sub: "en", lang: "en" }); await signIn(a); await sheet(a); assert.match(await a.p.locator(".da").innerText(), /Type DELETE to confirm/); await a.p.fill("#da-in", "delete"); assert.equal(await a.p.locator(".da [data-go]").isDisabled(), false); assert.equal(/[ก-๙]/.test(await a.p.locator("#gen-sheet").innerText()), false);
  await a.p.click(".da [data-keep]"); assert.equal(await a.p.locator("#gen-sheet").isVisible(), false); assert.ok(uidOf("en"));
});
await tc("delete: no network → says so, still signed in, nothing lost; again works", async () => {
  const a = await phone({ sub: "net" }); await signIn(a); await eat(a, "m1"); await sheet(a); await a.p.fill("#da-in", "ลบบัญชี"); hook = () => "drop"; await a.p.click(".da [data-go]"); await a.p.waitForSelector("#da-err:not([hidden])");
  assert.match(await a.p.locator("#da-err").innerText(), /ยังลบไม่ได้/); assert.ok(uidOf("net")); assert.deepEqual(await a.ev(() => [localStorage.getItem("uid") === ME.id, !!food[TODAY].done.m1, leaving]), [true, true, false]);
  hook = null; await a.p.click(".da [data-go]"); await signedOut(a); assert.equal(uidOf("net"), undefined);
});
await tc("delete: done, but the answer got lost → treated as done", async () => {
  const a = await phone({ sub: "lost" }); await signIn(a); await sheet(a); await a.p.fill("#da-in", "ลบบัญชี"); after = (q, u) => u.pathname === "/api/me/delete"; await a.p.click(".da [data-go]"); await signedOut(a); assert.match(await top(a), /ลบบัญชีแล้ว/); assert.equal(uidOf("lost"), undefined);
});
await tc("delete: switched off while the sheet is open → says who to ask", async () => {
  const a = await phone({ sub: "shut" }); await signIn(a); await sheet(a); await a.p.fill("#da-in", "ลบบัญชี"); turn(false); await a.p.click(".da [data-go]"); await a.p.waitForSelector("#da-err:not([hidden])"); assert.match(await a.p.locator("#da-err").innerText(), /ติดต่อผู้ดูแลแอป/); assert.ok(uidOf("shut"));
});
await tc("delete: signed out elsewhere → the sign-in screen, nothing wiped; the sheet closed meanwhile → still told", async () => {
  const a = await phone({ sub: "else" }); await signIn(a); await eat(a, "m1"); await until(() => a.ev(() => !syncPending().length), "sent"); await sheet(a); await a.p.fill("#da-in", "ลบบัญชี"); hook = (q, u) => (u.pathname === "/api/me/delete" ? 500 : null); await a.p.evaluate(() => { document.querySelector(".da [data-go]").click(); closeGen(); });
  await until(async () => /ยังลบไม่ได้/.test(await a.p.locator("#toast").innerText()), "toast"); hook = null; await sheet(a); await a.p.fill("#da-in", "ลบบัญชี"); run("DELETE FROM sessions WHERE uid = ?", uidOf("else")); await a.p.click(".da [data-go]"); await signedOut(a);
  assert.ok(uidOf("else")); assert.equal(await a.ev(() => !!food[TODAY].done.m1 && !!localUid()), true);
});
await tc("two phones: the other one, open or opened later, is cleaned and sends nothing back", async () => {
  const a = await phone({ sub: "two" }), c = await phone({ sub: "two" }), d = await phone({ sub: "two" }); await signIn(a); await signIn(c); await signIn(d); const uid = uidOf("two");
  await c.ctx.setOffline(true); await d.ctx.setOffline(true); await eat(c, "m1"); await eat(d, "m2"); await sheet(a); await a.p.fill("#da-in", "ลบบัญชี"); await a.p.click(".da [data-go]"); await signedOut(a);
  await c.ctx.setOffline(false); await c.ev(() => syncBack(true)); await signedOut(c); assert.equal(await c.ev(() => localStorage.getItem("uid")), null); assert.match(await top(c), /ลบบัญชีแล้ว/); assert.equal(await c.ev(() => !!(food[TODAY] && food[TODAY].done.m1)), false);
  await d.ctx.setOffline(false); await d.go(); await signedOut(d); await d.p.waitForTimeout(800); assert.equal(await d.ev(() => localStorage.getItem("uid")), null); assert.equal(sql("SELECT * FROM udocs WHERE uid = ?", uid).length, 0);
});
await tc("a save refused with 401 finds out too", async () => {
  const a = await phone({ sub: "put" }); await signIn(a); const uid = uidOf("put"); run("DELETE FROM users WHERE id = ?", uid); run("DELETE FROM udocs WHERE uid = ?", uid); run("INSERT INTO gone VALUES (?, 1)", uid); await eat(a, "m3"); await signedOut(a); assert.match(await top(a), /ลบบัญชีแล้ว/);
});
await tc("only a clear yes wipes a phone: a failing server or just being signed out keeps everything", async () => {
  const a = await phone({ sub: "keep" }); await signIn(a); await a.ctx.setOffline(true); await eat(a, "m1"); await a.ctx.setOffline(false); hook = () => 500; await a.go(); await a.p.waitForTimeout(1200); assert.equal(await a.ev(() => !!food[TODAY].done.m1 && !!localUid()), true);
  hook = null; run("DELETE FROM sessions WHERE uid = ?", uidOf("keep")); await a.go(); await signedOut(a); await a.p.waitForTimeout(600); assert.equal(await a.ev(() => !!food[TODAY].done.m1 && !!localUid()), true); assert.equal(await a.p.locator("#acct-top").isVisible(), false);
});
await tc("somebody else signs in on a phone that still holds a deleted account: clean start, no question, no notice", async () => {
  const a = await phone({ sub: "next" }); await signIn(a); await a.ev(() => { localStorage.setItem("uid", "old-one"); localStorage.setItem("mealcheck", JSON.stringify({ "2026-01-01": { done: { m1: true }, tags: {} } })); }); run("INSERT OR REPLACE INTO gone VALUES ('old-one', 1)");
  await a.go(); await until(() => a.ev(() => ME && loaded && localUid() === ME.id), "own data"); assert.deepEqual(await a.ev(() => [!!food["2026-01-01"], document.getElementById("login").hidden, sessionStorage.getItem("acctgone")]), [false, true, null]);
});

await b.close(); srv.close();
if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
console.log("account-ui: all passed");
