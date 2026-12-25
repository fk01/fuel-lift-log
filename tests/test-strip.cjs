// Test-site strip (WORKFLOW-RELEASE): amber "เว็บทดสอบ" bar + "[ทดสอบ]" tab title. Only wrangler.test.jsonc turns it on;
// the real site never shows it or even loads its code. Run: node tests/test-strip.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const H = 24;   // strip height without a notch
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch(), fails = [];
  const tc = async (name, fn) => { try { await fn(); console.log("ok", name); } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n").slice(0, 6).join(" ")); } };
  const page = async (o, fn) => {
    const ctx = await b.newContext({ viewport: o.vp || { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [], loads = [];
    if (o.notch) await (await ctx.newCDPSession(p)).send("Emulation.setSafeAreaInsetsOverride", { insets: { top: o.notch, bottom: 34 } });
    p.on("pageerror", e => errs.push(e.message)); p.on("request", q => loads.push(new URL(q.url()).pathname));
    await p.route("**/api/**", r => {
      const u = new URL(r.request().url()).pathname, j = v => r.fulfill({ contentType: "application/json", body: JSON.stringify(v) });
      if (u === "/api/auth/status" && o.down) return r.fulfill({ status: 500, contentType: "application/json", body: "{}" });
      if (u === "/api/auth/status") return j({ me: o.signedOut ? null : { id: "u1", name: "Fk", owner: true }, googleClientId: "", legacy: false, ...(o.test ? { testSite: true } : {}) });
      return j(u === "/api/docs" ? [] : {});
    });
    await p.addInitScript(() => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "th"); localStorage.setItem("uid", "u1"); });
    try { await p.goto(base);
      if (o.test) await p.waitForSelector("#test-strip", { timeout: 8000 }); else await p.waitForTimeout(1500);
      await fn(p, loads); assert.deepEqual(errs, []); } finally { await ctx.close(); }
  };
  const box = (p, s) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }; }, s);
  // what a finger would hit in the middle of the strip
  const onTop = p => p.evaluate(() => document.elementFromPoint(innerWidth / 2, 12).id);

  // two Workers from the same code: wrangler.jsonc = the real site, wrangler.test.jsonc = the test site and every branch's own address
  const cfg = f => JSON.parse(fs.readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, ""));
  await tc("config: the test site is a Worker of its own that runs the same app", async () => {
    const real = cfg("wrangler.jsonc"), t = cfg("wrangler.test.jsonc");
    assert.deepEqual([real.name, t.name], ["fuel-lift-log", "fuel-lift-log-test"]); assert.equal(t.preview_urls, true);
    for (const k of ["main", "compatibility_date", "assets", "observability", "keep_vars", "build"]) assert.deepEqual(t[k], real[k], k);
    // a bucket, a queue, a service, a domain … added to the real site needs one of its own on the test site: add it here with a check for that
    assert.deepEqual(Object.keys(real).sort(), ["$schema", "assets", "build", "compatibility_date", "d1_databases", "keep_vars", "main", "name", "observability", "triggers", "vars"]);
    // no cron there: the free plan has 5 for the whole account
    assert.deepEqual(Object.keys(t).filter(k => !["preview_urls", "previews"].includes(k)).sort(), Object.keys(real).filter(k => k !== "triggers").sort());
    assert.deepEqual(Object.keys(t.previews).sort(), ["d1_databases", "vars"]);
    assert.equal(real.previews, undefined, "branches get their address from the test site, never from the real one");
  });
  await tc("config: nothing is shared with the real site's data", async () => {
    const real = cfg("wrangler.jsonc"), t = cfg("wrangler.test.jsonc");
    assert.deepEqual(real.d1_databases.map(d => [d.binding, d.database_id]), [["DB", "67913da1-ae9a-43e1-b600-be92ab1d4c07"]], "the real site keeps its own database");
    for (const x of [t, t.previews]) {
      assert.deepEqual(x.d1_databases.map(d => d.binding), real.d1_databases.map(d => d.binding));
      for (const d of x.d1_databases) for (const r of real.d1_databases) { assert.notEqual(d.database_id, r.database_id); assert.notEqual(d.database_name, r.database_name); }
    }
    for (const r of real.d1_databases) assert.equal(fs.readFileSync("wrangler.test.jsonc", "utf8").includes(r.database_id), false);
  });
  await tc("config: only the test site carries TEST_SITE", async () => {
    const real = cfg("wrangler.jsonc"), t = cfg("wrangler.test.jsonc");
    for (const x of [t, t.previews]) assert.deepEqual(x.vars, { GOOGLE_CLIENT_ID: "", TEST_SITE: "1", FEATURES: "step,safe,easy,food,offline" });   // every new feature is open on the test site
    assert.deepEqual(Object.keys(real.vars), ["GOOGLE_CLIENT_ID"], "a new one: decide what the test site gets, and say it here");   // no FEATURES: new features start closed on the real site
    assert.equal(real.keep_vars, true, "a switch set on the platform survives the next deploy");
  });

  await tc("API: only known features that are listed are open, none by default", async () => {
    const { features } = await import("../src/features.js");
    assert.deepEqual(features({}), []); assert.deepEqual(features({ FEATURES: "" }), []); assert.deepEqual(features(undefined), []);
    assert.deepEqual(features({ FEATURES: " easy , step,admin" }), ["step", "easy"]);
  });
  await tc("API: testSite is reported only when TEST_SITE is 1", async () => {
    const { sessionRoutes } = await import("../src/routes/session.js"), url = new URL("https://x.test/api/auth/status"), req = new Request(url);
    const st = { bind: () => st, first: async () => ({ n: 0 }), all: async () => ({ results: [] }) }, DB = { prepare: () => st };
    const ask = async env => (await sessionRoutes(req, { DB, ...env }, url)).json();
    assert.equal((await ask({ TEST_SITE: "1" })).testSite, true);
    assert.equal("testSite" in await ask({}), false); assert.equal("testSite" in await ask({ TEST_SITE: "0" }), false);
  });

  await tc("real site: no strip, title unchanged, strip code not loaded", () => page({}, async (p, loads) => {
    assert.equal(await p.locator("#test-strip").count(), 0); assert.equal(await p.title(), "WeightGram");
    assert.equal(loads.some(u => u.includes("test-strip")), false); assert.equal((await box(p, "body")).top, 0);
  }));

  for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) await tc(`test site ${vp.width}: strip look, title, every tab moves down and still ends at the bottom`, () => page({ test: true, vp }, async p => {
    const s = await p.evaluate(() => { const e = document.getElementById("test-strip"), c = getComputedStyle(e); return { t: e.textContent, bg: c.backgroundColor, fg: c.color, fs: parseFloat(c.fontSize), btn: e.querySelectorAll("button,a").length }; });
    assert.deepEqual([s.t, s.bg, s.fg, s.btn], ["เว็บทดสอบ", "rgb(245, 179, 1)", "rgb(29, 29, 31)", 0]); assert.ok(s.fs >= 12);
    assert.equal(await p.title(), "[ทดสอบ] WeightGram");
    assert.deepEqual(await box(p, "#test-strip"), { top: 0, bottom: H, left: 0, right: vp.width, height: H });
    for (const t of ["home", "food", "gym", "stats", "more"]) {
      await p.evaluate(t => { location.hash = t; }, t); await p.waitForTimeout(250);
      const w = await box(p, ".wrap"), n = await box(p, ".tabbar");
      assert.equal(w.top, H, t + " starts under the strip"); assert.ok(Math.abs(w.bottom - vp.height) < 1, t + " ends at the bottom: " + w.bottom);
      assert.ok(n.bottom <= vp.height && n.bottom > vp.height - 40, t + " tab bar: " + n.bottom);
      await p.evaluate(() => { document.querySelector(".wrap").scrollTop = 600; }); await p.waitForTimeout(60);
      assert.equal(await onTop(p), "test-strip", t + " scrolled"); assert.equal((await box(p, "#test-strip")).top, 0);
      await p.evaluate(() => { document.querySelector(".wrap").scrollTop = 0; });
    }
  }));

  await tc("test site: sign-in, full-screen windows, sheets and the rest timer stay under the strip", () => page({ test: true, signedOut: true }, async p => {
    await p.waitForFunction(() => !document.getElementById("login").hidden);
    assert.equal((await box(p, "#login")).top, H); assert.equal(await onTop(p), "test-strip");
    await p.evaluate(() => { document.getElementById("login").hidden = true; openLib(); }); await p.waitForTimeout(300);
    const lib = await box(p, "#lib-modal"); assert.deepEqual([lib.top, lib.bottom], [H, 844]); assert.equal(await onTop(p), "test-strip");
    await p.evaluate(() => { document.getElementById("lib-modal").hidden = true; openSheet("push"); }); await p.waitForTimeout(400);
    assert.ok((await box(p, "#prog-sheet .sheet-in")).top > H); assert.equal(await onTop(p), "test-strip");
    await p.evaluate(() => { document.getElementById("prog-sheet").hidden = true; location.hash = "gym"; document.getElementById("rest").hidden = false; }); await p.waitForTimeout(300);
    const rest = await box(p, "#rest"); assert.deepEqual([rest.top, rest.bottom], [H, 844]); assert.equal(await onTop(p), "test-strip");
  }));

  await tc("test site: first-workout tips still point at their control", () => page({ test: true }, async p => {
    assert.equal(await p.evaluate(() => { const o = document.createElement("div"); o.className = "gs-tips"; document.body.appendChild(o); return o.getBoundingClientRect().top; }), 0);
  }));

  await tc("test site: the strip stays when the server stops answering, also after a sign-out wipe", () => { const o = { test: true }; return page(o, async p => {
    await p.evaluate(() => wipeLocal("u1")); o.down = true; await p.reload(); await p.waitForSelector("#test-strip", { timeout: 8000 }); assert.equal(await p.title(), "[ทดสอบ] WeightGram");
  }); });

  await tc("real site: server not answering shows no strip", () => page({ down: true }, async p => { assert.equal(await p.locator("#test-strip").count(), 0); }));

  await tc("test site with a notch: strip fills the safe area, header and the tallest program sheet start below it", () => page({ test: true, notch: 59 }, async p => {
    assert.equal((await box(p, "#test-strip")).bottom, 59 + H);
    await p.evaluate(() => { location.hash = "home"; }); await p.waitForTimeout(300);
    assert.equal((await box(p, ".wrap")).top, 59 + H);
    await p.evaluate(() => { pmOnly = null; renderPM(); document.getElementById("pm-modal").hidden = false; }); await p.waitForTimeout(500);
    const s = await box(p, "#pm-modal > .modal-in"); assert.ok(s.top >= 59 + H, "sheet top " + s.top); assert.ok(s.bottom >= 843, "sheet bottom " + s.bottom);   // 1px = the window's own border
    assert.ok(s.height > 700, "long sheet: " + s.height);
  }));

  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("test-strip: all passed");
})();
