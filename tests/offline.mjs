// The app opens without a connection (public/sw.js, public/js/offline.js, scripts/offline-set.mjs): whole sets only, never old and new mixed,
// and every way out works. A real service worker against a copy of public/ that can be "deployed" again. Run: node tests/offline.mjs [text in a test's name]
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startServer } from "./sync-server.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");

const only = process.argv[2], fails = [], b = await chromium.launch(), top = fs.mkdtempSync(path.join(os.tmpdir(), "wg-offline-")), pub = path.resolve("public");
let S, root, ctx, p, errs;
const deploy = (change) => { if (change) change(root); execFileSync(process.execPath, ["scripts/offline-set.mjs", root]); return fs.readFileSync(path.join(root, "set.txt"), "utf8"); };
const edit = (f, fn) => fs.writeFileSync(path.join(root, f), fn(fs.readFileSync(path.join(root, f), "utf8")));
const until = async (f, what, ms = 15000) => { const t0 = Date.now(); for (;;) { let v; try { v = await f(); } catch (e) { v = false; } if (v) return v; if (Date.now() - t0 > ms) throw new Error("never happened: " + what); await new Promise((r) => setTimeout(r, 100)); } };
// open the app the way a phone does: the old page is gone, the worker stays
async function open(at = "/") {
  if (p) await p.close(); p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(S.url + at, { waitUntil: "commit" }); await p.waitForFunction(() => typeof renderHome === "function" && typeof gsRefresh === "function" && document.readyState === "complete"); await p.waitForTimeout(300);
}
const ev = (f, a) => p.evaluate(f, a);
const sets = () => ev(async () => { const o = []; for (const k of await caches.keys()) if (k.startsWith("set-") && await (await caches.open(k)).match("/set.json")) o.push(k.slice(4)); return o; });
const clips = () => ev(async () => (await caches.has("clips-1")) ? (await (await caches.open("clips-1")).keys()).map((q) => new URL(q.url).pathname).filter((x) => x !== "/keep") : []);
const kept = (id) => until(async () => (await sets()).join() === id, "the app is on the phone: " + id, 30000);
const inWorker = (fn, a) => ctx.serviceWorkers()[0].evaluate(fn, a);
async function tc(name, fn) {
  if (only && !name.includes(only)) return;
  root = path.join(top, String(Math.random()).slice(2)); fs.cpSync(pub, root, { recursive: true, filter: (f) => path.relative(pub, f) !== "ex" && !/set\.(json|txt)$/.test(f) }); fs.symlinkSync(path.join(pub, "ex"), path.join(root, "ex"));
  S = await startServer(root); S.features = ["offline"]; S.seed("u1", "settings", { profile: { sex: "m", age: 30, h: 170, w: 70, goal: "keep", act: "mid", at: 1 }, unit: "kg", scheme: 4, restCfg: {} }); errs = []; p = null;
  ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await ctx.addCookies([{ name: "who", value: "u1", url: S.url }]); await ctx.addInitScript(() => { if (!localStorage.getItem("lang")) localStorage.setItem("lang", "th"); });
  try { await fn(); if (errs.length) throw new Error("page errors: " + errs.join(" | ")); console.log("ok", name); }
  catch (e) { fails.push(name); console.log("FAIL", name, "→", String(e.message).split("\n").slice(0, 6).join(" / ")); }
  finally { await ctx.close(); S.close(); }
}

await tc("1 closed, no connection, opened again: the whole app is there, what is ticked is kept and sent later", async () => {
  const id = deploy(); await open(); await kept(id); await until(async () => (await clips()).length >= 3, "clips of the own programs"); S.down = true;
  for (const at of ["/", "/?go=gym"]) { await open(at); assert.equal(await ev(() => document.styleSheets.length > 20 && !!document.querySelector(".tabbar")), true); }
  const miss = await ev(() => [...document.querySelectorAll('link[rel="stylesheet"]')].filter((l) => !l.sheet).map((l) => l.href)); assert.deepEqual(miss, []);
  assert.equal(await ev(async () => (await document.fonts.load('400 16px "IBM Plex Sans Thai"', "ก")).length > 0), true, "fonts"); assert.equal(await ev(() => document.getElementById("login").hidden), true);
  assert.equal(await ev(async () => (await (await fetch("/data/ex101.json")).json()).length > 1000), true, "catalog");
  await ev(() => { food[TODAY] = food[TODAY] || { done: {}, tags: {} }; food[TODAY].done.m1 = true; save("mealcheck", food); }); await open(); assert.equal(await ev(() => food[TODAY].done.m1), true);
  S.down = false; await open(); await until(() => S.doc("u1", "f-" + new Date(Date.now()).toLocaleDateString("en-CA"))?.done.m1, "sent");
});
await tc("2 the same app on the server: opened from the phone, only the question goes out", async () => {
  const id = deploy(); await open(); await kept(id); await p.waitForTimeout(800); S.files.length = 0; await open(); assert.deepEqual([...new Set(S.files)].filter((f) => !f.startsWith("/ex/") && f !== "/set.json" && f !== "/sw.js"), ["/set.txt"]);
});
await tc("3 a new version is opened at once and whole, then kept; without a connection the last whole one opens", async () => {
  const mark = (v) => () => { edit("js/core.js", (s) => s.replace(/^window\.V_JS=.*\n/, "").replace(/^/, `window.V_JS=${v};\n`)); edit("css/tokens.css", (s) => s.replace(/\/\*v\*\/.*$/s, "") + `/*v*/:root{--v:${v}}`); edit("index.html", (s) => s.replace(/ data-v="\d+"/, "").replace("<body", `<body data-v="${v}"`)); };
  const seen = () => ev(() => [window.V_JS, +getComputedStyle(document.documentElement).getPropertyValue("--v"), +document.body.dataset.v]);
  const A = deploy(mark(1)); await open(); await kept(A); assert.deepEqual(await seen(), [1, 1, 1]);
  S.file = (q, u) => (u.pathname === "/set.json" ? { status: 503 } : null); const B = deploy(mark(2)); assert.notEqual(A, B); await open(); assert.deepEqual(await seen(), [2, 2, 2], "new right away, all of it"); await p.waitForTimeout(5500); assert.deepEqual(await sets(), [A]);
  S.down = true; await open(); assert.deepEqual(await seen(), [1, 1, 1], "all of the old one"); S.down = false; S.file = null; S.files.length = 0; await open(); await kept(B);
  assert.ok(S.files.filter((f) => f.startsWith("/img/")).length < 40 && S.files.filter((f) => f === "/data/ex101.json").length <= 1, "what did not change is not fetched again"); S.down = true; await open(); assert.deepEqual(await seen(), [2, 2, 2]);
});
await tc("4 a file that is not the one on the list, missing, or redirected: the set is not used, the one before stays", async () => {
  const A = deploy(); await open(); await kept(A);
  for (const bad of [{ status: 200, body: "window.WRONG=1", headers: { "content-type": "text/javascript" } }, { status: 404 }, { status: 302, headers: { location: "/js/core.js" } }]) {
    deploy(() => edit("js/undo.js", (s) => s + "\n//" + bad.status)); let asked = 0; S.file = (q, u) => (u.pathname === "/js/undo.js" && /sw\.js$/.test(q.headers.referer) ? (asked++, bad) : null);   // the page itself gets the right one
    await open(); await until(() => asked > 0, "tried"); await p.waitForTimeout(800); assert.deepEqual(await sets(), [A], "status " + bad.status);
  }
  S.down = true; await open(); assert.equal(await ev(() => window.WRONG), undefined);
});
await tc("5 a sign-in page in front of the site gets through; a server that fails or never answers does not stop the app", async () => {
  const id = deploy(); await open(); await kept(id);
  S.file = (q, u) => (u.pathname === "/wall" ? { status: 200, headers: { "content-type": "text/html" }, body: "<h1>sign in first</h1>" } : { status: 302, headers: { location: "/wall" } }); await p.close(); p = await ctx.newPage(); await p.goto(S.url + "/"); assert.equal(await p.textContent("h1"), "sign in first");
  S.file = () => ({ status: 503 }); await open(); assert.equal(await ev(() => !!document.querySelector(".tabbar")), true);
  S.file = () => new Promise(() => {}); const t0 = Date.now(); await open(); const ms = Date.now() - t0; assert.ok(ms < 9000, "opened after " + ms);
  S.file = (q, u) => (u.pathname === "/set.txt" ? { status: 404 } : null); S.files.length = 0; await open(); assert.ok(S.files.includes("/js/core.js"), "no list on the server: from the network");
});
await tc("6 switched off: everything kept is deleted, the network is used, notifications stay registered", async () => {
  const id = deploy(); await open(); await kept(id); await until(async () => (await clips()).length > 0, "clips"); const reg = await ev(async () => !!(await navigator.serviceWorker.getRegistration()));
  S.features = []; await open(); await until(async () => (await ev(() => caches.keys())).length === 0, "empty"); await p.waitForTimeout(5500); assert.deepEqual(await ev(() => caches.keys()), []); assert.equal(reg && await ev(async () => !!(await navigator.serviceWorker.getRegistration())), true);
  S.files.length = 0; await open(); assert.ok(S.files.includes("/js/core.js")); assert.equal(S.files.includes("/set.txt"), false, "as before the feature");
  assert.equal(await inWorker(() => typeof self.onpush !== "undefined"), true);
});
await tc("7 never switched on: nothing is kept", async () => { S.features = ["easy"]; deploy(); await open(); await p.waitForTimeout(6000); await ev(() => fetch("/ex/" + "none.gif")); assert.equal(await ev(() => { const i = document.createElement("img"); i.className = "how-gif"; i.src = "/ex/none.gif"; document.body.append(i); return new Promise((r) => setTimeout(() => r(!!document.querySelector(".no-clip")), 500)); }), false); assert.deepEqual(await ev(() => caches.keys()), []); });
await tc("8 signed out: the clips are gone; opened without a connection it shows the sign-in screen, and nothing of the person", async () => {
  const id = deploy(); await open(); await kept(id); await until(async () => (await clips()).length > 0, "clips"); await until(() => ev(() => /ครบแล้ว|ซิงก์แล้ว/.test(document.getElementById("sync").textContent)), "sent");
  await ev(() => { location.hash = "more"; document.querySelector("[data-logout]").click(); }); await p.waitForTimeout(200); await ev(() => document.querySelector("[data-logout]")?.click()); await until(() => ev(() => !document.getElementById("login").hidden), "signed out"); await until(async () => (await clips()).length === 0, "clips gone");
  S.down = true; await open(); await until(() => ev(() => !document.getElementById("login").hidden), "sign-in screen"); assert.deepEqual(await ev(() => [logs.length, localStorage.getItem("uid")]), [0, null]);
});
await tc("9 clips: seen once stays, not more than the limit, the own programs' never go, and one that is not here says so", async () => {
  const id = deploy(); await open(); await kept(id); await until(async () => (await clips()).length > 0, "clips"); await p.waitForTimeout(1500); const own = await ev(() => myClips()); assert.ok(own.length >= 3); for (const c of own) assert.ok((await clips()).includes(c), c);
  const all = fs.readdirSync(path.join(pub, "ex")).filter((f) => f.endsWith(".gif")).map((f) => "/ex/" + f).filter((f) => !own.includes(f)); await ev(async (l) => { for (let i = 0; i < l.length; i += 20) await Promise.all(l.slice(i, i + 20).map((u) => fetch(u))); }, all.slice(0, 215)); await until(async () => (await clips()).length === 200, "200 at most");
  const now = await clips(); for (const c of own) assert.ok(now.includes(c)); assert.equal(now.includes(all[0]), false, "the oldest went"); assert.ok(now.includes(all[214]));
  S.down = true; await open(); const pic = (g) => ev(async (g) => { loadCat(); for (let i = 0; i < 40 && !CAT; i++) await new Promise((r) => setTimeout(r, 100)); EXLIB.push({ id: "zz" + g.length + g.slice(-8, -4), n: "Zz", gif: g }); openHowTo("zz" + g.length + g.slice(-8, -4), "Zz"); await new Promise((r) => setTimeout(r, 700)); const i = document.querySelector("#gen-body .how-gif"); return i ? i.naturalWidth : document.querySelector("#gen-body .no-clip")?.textContent; }, g);
  assert.ok(await pic(all[214]) > 50); assert.match(await pic(all[0]), /ยังไม่มีภาพท่านี้ในเครื่อง.*ต่อเน็ตแล้วเปิดดูครั้งหนึ่ง/);
});
await tc("10 the end-of-rest video comes piece by piece, as iPhones ask for it", async () => {
  const id = deploy(); await open(); await kept(id); S.down = true; await open();
  const r = await ev(async () => { const o = []; for (const h of ["bytes=0-1", "bytes=100-", "bytes=99999999-"]) { const r = await fetch("/img/ready.mp4", { headers: { range: h } }); o.push([r.status, r.headers.get("content-range"), (await r.arrayBuffer()).byteLength]); } return o; }), n = fs.statSync(path.join(pub, "img/ready.mp4")).size;
  assert.deepEqual(r, [[206, `bytes 0-1/${n}`, 2], [206, `bytes 100-${n - 1}/${n}`, n - 100], [416, `bytes */${n}`, 0]]);
});
await tc("11 no room on the phone: the app goes on as before", async () => {
  deploy(); await open(); await inWorker(() => { Cache.prototype.put = () => Promise.reject(new DOMException("full", "QuotaExceededError")); }); await p.waitForTimeout(7000); assert.deepEqual(await sets(), []); assert.deepEqual((await ev(() => caches.keys())).filter((k) => k.startsWith("set-")), []); await open(); assert.equal(await ev(() => !!document.querySelector(".tabbar")), true);
});
await tc("12 every file the pages ask for is on the list", async () => {
  deploy(); const l = JSON.parse(fs.readFileSync(path.join(root, "set.json"), "utf8")).files, src = ["index.html", ...fs.readdirSync(path.join(pub, "js")).map((f) => "js/" + f), ...fs.readdirSync(path.join(pub, "css")).map((f) => "css/" + f)].map((f) => fs.readFileSync(path.join(pub, f), "utf8")).join("\n");
  const asked = new Set([...src.matchAll(/["'(`](\/(?:js|css|img|fonts|hero|data)\/[\w\-./]+\.\w+)/g)].map((m) => m[1])); assert.ok(asked.size > 100, String(asked.size)); assert.deepEqual([...asked].filter((f) => !l[f]), []); assert.ok(fs.existsSync(path.join(root, "admin/admin.js")) && !Object.keys(l).some((f) => f.startsWith("/admin")), "the admin page is for the owner only: a file nobody else can fetch would stop the whole set"); assert.ok(l["/"] && !l["/index.html"] && !l["/sw.js"] && !l["/_headers"] && !Object.keys(l).some((f) => f.startsWith("/ex/")));
});
await tc("13 two tabs: each keeps to where it came from, without a connection and with a release in between", async () => {
  const mark = (v) => () => edit("js/core.js", (s) => s.replace(/^window\.V_JS=.*\n/, "").replace(/^/, `window.V_JS=${v};\n`)), late = (pg) => pg.evaluate(async () => { const x = await (await fetch("/js/core.js")).text(); return +/V_JS=(\d)/.exec(x)[1]; });
  const A = deploy(mark(1)); await open(); await kept(A); await open(); const one = p; S.down = true;
  const more = await Promise.all([1, 2, 3].map(async () => { const q = await ctx.newPage(); q.on("pageerror", (e) => errs.push(e.message)); await q.goto(S.url + "/", { waitUntil: "load" }); return q.evaluate(() => [typeof renderHome, typeof gsRefresh, window.V_JS].join()); })); assert.deepEqual(more, ["function,function,1", "function,function,1", "function,function,1"]);
  S.down = false; const B = deploy(mark(2)); p = null; await open(); assert.equal(await ev(() => window.V_JS), 2); await until(async () => (await sets()).includes(B), "B is here", 30000); assert.equal(await late(p), 2, "the new page"); assert.equal(await late(one), 1, "the old page stays old");
  S.down = true; assert.equal(await late(one), 1); assert.equal(await late(p).catch(() => "none"), "none", "a page from the network gets no code of a set"); S.down = false; for (const q of ctx.pages()) if (q !== p) await q.close(); await open(); await kept(B);
});
await tc("14 a release is there but the network is too weak for it: the app here opens, whole", async () => {
  const v = (n) => () => { edit("js/core.js", (s) => s.replace(/^window\.V_JS=.*\n/, "").replace(/^/, `window.V_JS=${n};\n`)); edit("index.html", (s) => s.replace(/ data-v="\d+"/, "").replace("<body", `<body data-v="${n}"`)); }, seen = () => ev(() => [window.V_JS, +document.body.dataset.v]);
  const A = deploy(v(1)); await open(); await kept(A); deploy(v(2)); const list = (u) => u.pathname === "/set.json" ? { status: 503 } : null;
  for (const [what, bad] of [["hangs", () => new Promise(() => {})], ["fails", () => ({ status: 503 })], ["too many", () => ({ status: 429 })]]) { S.file = (q, u) => u.pathname === "/" ? bad() : list(u); await open(); assert.deepEqual(await seen(), [1, 1], what); }
  let n = 0; S.file = (q, u) => u.pathname === "/js/sync.js" ? (n++, "drop") : list(u); await p.close(); p = await ctx.newPage(); await p.goto(S.url + "/", { waitUntil: "commit" }); await until(async () => (await seen()).join() === "1,1" && await ev(() => typeof renderHome === "function" && typeof syncAgain === "function"), "opened again from the set"); assert.ok(n > 0); errs = [];
  await p.waitForTimeout(1500); assert.deepEqual(await seen(), [1, 1], "once, not again and again");
  S.file = (q, u) => u.pathname === "/set.txt" ? { status: 429 } : null; await open(); assert.deepEqual(await seen(), [1, 1]);
  S.file = null; await open(); assert.deepEqual(await seen(), [2, 2]); S.file = (q, u) => (u.pathname === "/js/undo.js" ? "drop" : null); await p.waitForTimeout(500); await ev(() => fetch("/js/undo.js").catch(() => 0)); await p.waitForTimeout(800); assert.deepEqual(await seen(), [2, 2], "a page in use is never opened again");
});
await tc("15 signed out while the app is being kept: the clips do not come back", async () => {
  deploy(); await open(); await p.waitForTimeout(3000); await ev(() => { window.stay = 1; wipeLocal(); }); await p.waitForTimeout(6000); assert.deepEqual(await clips(), []); await ev(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await p.waitForTimeout(1500); assert.deepEqual(await clips(), []);
});
await tc("16 back to the release before: the app follows, and only one is left", async () => {
  const A = deploy(); await open(); await kept(A); const B = deploy(() => edit("js/undo.js", (s) => s + "\n//b")); await open(); await kept(B); assert.equal(deploy(() => edit("js/undo.js", (s) => s.replace("\n//b", ""))), A); await open(); await kept(A); S.files.length = 0; await open(); assert.equal(S.files.includes("/js/core.js"), false);
});

await tc("17 many files fail one after the other, opened from a reminder: opened again once, at the same place", async () => {
  const A = deploy(); await open(); await kept(A); deploy(() => edit("js/undo.js", (s) => s + "\n//b")); let i = 0, pagesAsked = 0;
  S.file = async (q, u) => { if (u.pathname === "/") pagesAsked++; if (u.pathname === "/set.json") return { status: 503 }; if (!/\.(js|css)$/.test(u.pathname) || ++i < 3) return null; await new Promise((r) => setTimeout(r, i * 40)); return "drop"; };
  await p.close(); p = await ctx.newPage(); let navs = 0; p.on("framenavigated", () => navs++); await p.goto(S.url + "/#food", { waitUntil: "commit" }).catch(() => 0);
  await until(() => ev(() => document.readyState === "complete" && typeof renderHome === "function" && typeof gsRefresh === "function" && !!document.querySelector(".tabbar")), "open"); await p.waitForTimeout(4000);
  assert.deepEqual(await ev(() => [location.pathname + location.search + location.hash, typeof renderHome]), ["/#food", "function"]); assert.equal(pagesAsked, 1); assert.ok(navs <= 4, "openings " + navs); errs = [];
});
await tc("18 asked twice who is signed in: the app is kept once, and then it is quiet", async () => {
  const A = deploy(); await open(); await ev(() => { acctBoot(); setTimeout(acctBoot, 1200); setTimeout(offlineKeep, 2500); }); await kept(A); await p.waitForTimeout(3000); S.files.length = 0; await p.waitForTimeout(4000); assert.deepEqual(S.files.filter((f) => f === "/set.json"), []);
});
await tc("19 the phone cannot read what it kept: the app opens from the network", async () => {
  const A = deploy(); await open(); await kept(A); await inWorker(() => { Cache.prototype.match = () => Promise.reject(new Error("broken")); CacheStorage.prototype.match = Cache.prototype.match; }); await open(); assert.equal(await ev(() => !!document.querySelector(".tabbar")), true);
});

await b.close(); fs.rmSync(top, { recursive: true, force: true });
console.log(fails.length ? `${fails.length} FAILED: ${fails.join(" · ")}` : "offline: all passed"); process.exit(fails.length ? 1 : 0);
