// New-user flow: 3-step setup → "plan ready" → first workout with tips; or look around → Getting started on Today,
// Train shows the first program in line (not "No weights today"), Stats explains instead of zeros.
// Run: node tests/new-user.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const fresh = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { const T0 = new Date("2026-11-29T10:00:00").getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; localStorage.setItem("gymlog", "[]"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof openOnboarding === "function" && typeof gsRefresh === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; logs = []; PROFILE = null; openOnboarding(); });
    for (let i = 0; i < 3; i++) { await p.locator('#onb [data-onb="next"]').click(); await p.waitForTimeout(120); }
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };

  await tc("plan-ready → Start my first workout opens it, tips show once", async ({ p }) => {
    assert.ok(await p.locator("#onb .onb-ready").isVisible(), "plan-ready screen");
    assert.ok(await p.locator("#onb .onb-q span").count() >= 2, "rotation shown");
    await p.locator('#onb [data-onb="go"]').click(); await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => picked), true, "first workout started");
    assert.ok(await p.locator(".gs-tips .gs-bub").count() >= 2, "speech bubbles");
    assert.match((await p.locator(".gs-tips").innerText()), /Tap its number|แตะเลขเซ็ต/, "tip points at the set number (review round 1)");
    await p.locator(".gs-tips").click(); await p.waitForTimeout(100);
    assert.equal(await p.locator(".gs-tips").count(), 0, "closed");
    assert.equal(await p.evaluate(() => localStorage.getItem("tip-wo")), "1", "only once");
  });

  await tc("look around → Getting started, Train has the first program, Stats explains", async ({ p }) => {
    await p.locator('#onb [data-onb="look"]').click(); await p.waitForTimeout(700);
    const gs = await p.evaluate(() => ({ card: !!document.querySelector("#v-home .gs-card"), h: document.querySelector("#v-home .gs-h")?.textContent || "", done: document.querySelectorAll("#v-home .gs-i.done").length }));
    assert.ok(gs.card, "checklist on Today"); assert.match(gs.h, /1\/5/); assert.equal(gs.done, 1, "setup is ticked");
    await p.evaluate(() => { location.hash = "gym"; }); await p.waitForTimeout(500);
    assert.ok(await p.locator('#locpick .tw-card [data-tw="start"]').isVisible(), "Start offered right after setup");
    await p.evaluate(() => { location.hash = "stats"; }); await p.waitForTimeout(400);
    assert.ok(!(await p.locator("#v-stats .gs-stats").isVisible()), "no chart promise on the history page (charts removed)");
    // Hide removes the checklist for good
    await p.evaluate(() => { location.hash = ""; }); await p.waitForTimeout(400);
    await p.locator("#v-home .gs-hide").click(); await p.waitForTimeout(100);
    await p.evaluate(() => renderHome()); await p.waitForTimeout(100);
    assert.equal(await p.locator("#v-home .gs-card").count(), 0, "hidden");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
