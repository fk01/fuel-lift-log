// UX round 3 (mock tab 49): tab-bar toggle, − ลบเซ็ต next to + เพิ่มเซ็ต, ▶ how-to in the set header,
// change-exercise sheet as image cards, change button is a text button. Run: node tests/ux-round3.cjs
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
  const fresh = async () => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("scheme", "4"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof woListify === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); });
    await p.waitForTimeout(800);
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };
  const barOff = p => p.evaluate(() => document.documentElement.classList.contains("bar-off"));

  await tc("tab bar: tap active tab hides it, ▲ brings it back, another tab navigates", async ({ p }) => {
    await p.evaluate(() => { location.hash = "home"; });
    await p.waitForTimeout(300);
    await p.locator("#tab-home").dispatchEvent("pointerdown"); await p.locator("#tab-home").dispatchEvent("click");
    assert.equal(await barOff(p), true, "active tab tap hides the bar");
    await p.click("#bar-handle");
    assert.equal(await barOff(p), false, "handle shows the bar");
    await p.locator("#tab-home").dispatchEvent("pointerdown"); await p.locator("#tab-home").dispatchEvent("click");
    assert.equal(await barOff(p), true);
    await p.evaluate(() => { location.hash = "stats"; }); await p.waitForTimeout(200);
    assert.equal(await barOff(p), false, "changing tab shows the bar again");
    await p.locator("#tab-gym").click(); await p.waitForTimeout(200);
    assert.equal(await barOff(p), false, "tapping another tab keeps the bar");
    assert.equal(await p.evaluate(() => location.hash), "#gym");
  });

  await tc("− ลบเซ็ต sits in one row with + เพิ่มเซ็ต and removes the last set", async ({ p }) => {
    const s = await p.evaluate(() => { const c = document.querySelector("#exs .ex.pg-on"), a = c.querySelector(".ls-add"), r = c.querySelector(".ls-rm");
      const ra = a.getBoundingClientRect(), rr = r.getBoundingClientRect();
      return { same: Math.abs(ra.top - rr.top) < 2, h: rr.height, n: c.querySelectorAll(".sets .st-d, .sets [data-set], .ls-del").length, dis: r.disabled }; });
    assert.ok(s.same, "same row"); assert.ok(s.h >= 44, "target >= 44px");
    const before = await p.evaluate(() => sessEx()[0].s);
    await p.click("#exs .pg-on .ls-rm");
    await p.waitForSelector("#cf-sheet:not([hidden])");
    await p.click('#cf-sheet [data-cf="1"]'); await p.waitForTimeout(300);
    const after = await p.evaluate(() => document.querySelectorAll("#exs .pg-on .ls-del").length);
    assert.equal(after, before - 1, "one set removed");
  });

  await tc("▶ how-to button is in the set header and opens the how-to sheet", async ({ p }) => {
    const has = await p.evaluate(() => { const c = document.querySelector("#exs .ex.pg-on"); const b = c.querySelector(".mk-h .mk-how"); const r = b && b.getBoundingClientRect(); return b ? { w: r.width, h: r.height } : null; });
    if (!has) { console.log("  (no demo on first exercise: how-to button check skipped)"); return; }
    assert.ok(has.w >= 44 && has.h >= 44, "44px target");
    await p.click("#exs .pg-on .mk-how");
    await p.waitForTimeout(500);
    assert.ok(await p.evaluate(() => !!document.querySelector("#how-modal:not([hidden]), #gen-sheet:not([hidden]), .how-sheet")), "how-to opens");
  });

  await tc("change exercise: text button + image cards, pick still replaces", async ({ p }) => {
    const label = await p.evaluate(() => getComputedStyle(document.querySelector("#exs .pg-on .wl-rep"), "::after").content);
    assert.ok(/เปลี่ยน|Change|Replace/.test(label), "text label on change button: " + label);
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    await p.waitForTimeout(200);
    assert.ok(await p.evaluate(() => document.querySelectorAll("#gen-sheet .rp-opt.lib-row").length > 0), "cards use the library card");
    const picked = await p.evaluate(() => document.querySelector("#gen-sheet .rp-opt").dataset.rp);
    await p.click("#gen-sheet .rp-opt"); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => sessEx()[0].id), picked);
  });

  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("PASS");
})();
