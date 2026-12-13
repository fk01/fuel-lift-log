// UX round 6 (mock tab 54): no Stats tab; More has "ข้อมูลของฉัน" (history, body weight, 1RM, badges); stats cards hidden.
// Run: node tests/ux-round6.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", gif: "image/gif", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 } }), p = await ctx.newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "th");
    localStorage.setItem("gymlog", JSON.stringify([{ date: "2026-11-23", prog: "pull", ex: { "lat-pulldown": [{ kg: 50, reps: 10, ok: true }] } }])); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => typeof show === "function" && document.querySelector("#v-home .vk") && document.getElementById("sv-menu"), null, { timeout: 15000 });
  await p.evaluate(() => { document.getElementById("login").hidden = true; });
  const tc = async (name, fn) => { try { await fn(); console.log("ok", name); } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } };
  const go = sel => p.evaluate(s => { document.getElementById("tab-more").dispatchEvent(new MouseEvent("click", { bubbles: true })); document.querySelector(s).click(); }, sel);
  await tc("four tabs, no Stats tab", async () => {
    assert.equal(await p.locator(".tabbar .tab").count(), 4); assert.equal(await p.locator("#tab-stats").count(), 0);
  });
  await tc("More has the 4 data rows", async () => {
    await p.evaluate(() => show("more"));
    for (const s of ['[data-sv-go="hist"]', '[data-sv-go="body"]', '#sv-menu [data-act="rm"]', '#sv-menu [data-act="badges"]']) assert.equal(await p.locator(s).count(), 1, s);
  });
  await tc("history: list only, no cards/charts, More tab selected, back works", async () => {
    await go('[data-sv-go="hist"]'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const vis = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0; };
      return { sessions: vis("#sessions details.log"), mode: vis("#hist-mode"), chart: vis("#hist-chart"), vol: vis("#vol-card"), head: vis("#st-head"), more: document.getElementById("tab-more").getAttribute("aria-selected"), back: vis("#sv-back"), over: document.documentElement.scrollWidth <= innerWidth }; });
    assert.ok(r.sessions, "sessions list"); assert.ok(!r.mode && !r.chart && !r.vol && !r.head, JSON.stringify(r)); assert.equal(r.more, "true"); assert.ok(r.back && r.over);
    await p.evaluate(() => document.getElementById("sv-back").click()); await p.waitForTimeout(200);
    assert.ok(await p.evaluate(() => !document.getElementById("v-more").hidden && !document.body.dataset.sv), "back to More");
  });
  await tc("body weight page shows only the body card", async () => {
    await go('[data-sv-go="body"]'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => { const vis = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0; }; return { body: vis("#body-card"), vol: vis("#vol-card"), sessions: vis("#sessions") }; });
    assert.ok(r.body && !r.vol && !r.sessions, JSON.stringify(r));
  });
  await tc("1RM and badges rows still open their sheets", async () => {
    await p.evaluate(() => show("more")); await p.evaluate(() => document.querySelector('#sv-menu [data-act="badges"]').click()); await p.waitForTimeout(400);
    assert.ok(await p.evaluate(() => !document.getElementById("gen-sheet").hidden), "badges sheet");
  });
  await tc("deep link #stats with default (chart) mode still shows the history list", async () => {
    const p2 = await ctx.newPage(), e2 = [];
    p2.on("pageerror", e => e2.push(e.message));
    await p2.addInitScript(() => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "en"); localStorage.removeItem("histmode");
      localStorage.setItem("gymlog", JSON.stringify([{ date: "2026-11-23", prog: "pull", ex: { "lat-pulldown": [{ kg: 50, reps: 10, ok: true }] } }])); });
    await p2.goto(`http://127.0.0.1:${srv.address().port}/#stats`);
    await p2.waitForFunction(() => document.getElementById("sv-menu"), null, { timeout: 15000 });
    await p2.evaluate(() => { document.getElementById("login").hidden = true; });
    await p2.waitForTimeout(600);
    assert.ok(await p2.evaluate(() => { const e = document.querySelector("#sessions details.log"); return !!e && e.getBoundingClientRect().height > 0; }), "sessions visible");
    assert.equal(await p2.evaluate(() => document.getElementById("h1").textContent), "More");
    assert.equal(await p2.evaluate(() => document.getElementById("sv-title").textContent), "Workout history");
    assert.deepEqual(e2, []); await p2.close();
  });
  if (errs.length) { fails.push("page errors"); console.log("FAIL page errors:", errs.join(" | ")); }
  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("PASS");
})();
