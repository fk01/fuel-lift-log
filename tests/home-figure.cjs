// Today muscle figure (mock tab 25): hero with recovery % figure + list, body details always open.
// Run: node tests/home-figure.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const S = (kg, ...reps) => reps.map(r => ({ kg, reps: r }));
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  // clock pinned to 2026-11-26 10:00; seed = localStorage entries set before the app loads
  const fresh = async seed => {
    const ctx = await b.newContext({ viewport: { width: 430, height: 932 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(s => { const T0 = new Date("2026-11-26T10:00:00").getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; localStorage.setItem("scheme", "4"); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v))); }, seed || {});
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof renderHome === "function" && document.querySelector("#v-home .vk"), null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = ""; renderHome(); });
    await p.waitForTimeout(300);
    return { p, ctx, errs };
  };
  const tc = async (name, seed, fn) => { const w = await fresh(seed); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };
  const log = (date, ex) => ({ date, prog: "pull", ex });
  const H1 = { lang: "th", gymlog: [log("2026-11-25", { "lat-pulldown": S(50, 8, 8, 9), squat: S(60, 5, 5, 5) })] };

  await tc("hero: title = ready areas, 8 rows sorted ascending, old cards hidden, body card kept below", H1, async ({ p }) => {
    const s = await p.evaluate(() => { const v = document.querySelector("#v-home .vk"), d = e => e && getComputedStyle(e).display;
      const pcs = [...v.querySelectorAll(".vk-r b")].map(b => parseInt(b.textContent));
      return { title: v.querySelector(".vk-ti b").textContent, rows: pcs.length, pcs, quest: d(document.querySelector("#v-home .hq-quest")), body: d(document.querySelector("#v-home .hq-body")),
        order: [...document.getElementById("v-home").children].map(c => c.id || c.className.split(" ")[0]), coach: !!document.querySelector("#v-home .hq-coach"), above: v.nextElementSibling.classList.contains("hq-body") }; });
    assert.match(s.title, /^พร้อมเล่น \d+\/19 ส่วน$/); assert.notEqual(s.title, "พร้อมเล่น 19/19 ส่วน", "trained yesterday: not every area is ready"); assert.equal(s.rows, 8); assert.deepEqual(s.pcs, [...s.pcs].sort((a, b) => a - b), "lowest % first");
    assert.ok(s.pcs[0] < 100, "a muscle trained yesterday is below 100%");
    assert.equal(s.quest, "none"); assert.notEqual(s.body, "none"); assert.equal(s.coach, false, "coach card is gone");
    assert.ok(s.above, "hero sits right above the body card");
  });

  await tc("front/back toggle swaps the visible figure", H1, async ({ p }) => {
    const vis = () => p.evaluate(() => ["vk-F", "vk-B"].map(c => getComputedStyle(document.querySelector("#v-home ." + c)).display !== "none"));
    assert.deepEqual(await vis(), [true, false]);
    await p.locator("#v-home .vk-t [data-side=b]").click(); assert.deepEqual(await vis(), [false, true]);
    await p.locator("#v-home .vk-t [data-side=f]").click(); assert.deepEqual(await vis(), [true, false]);
  });

  await tc("tap a row: muscle highlighted, side flips for back-only muscles, second tap clears", H1, async ({ p }) => {
    await p.evaluate(() => { const v = document.querySelector("#v-home .vk"); window.__m = v.querySelector(".vk-r").dataset.m; });
    await p.locator("#v-home .vk-r").first().click();
    const s = await p.evaluate(() => { const v = document.querySelector("#v-home .vk"); return { sel: v.dataset.sel, m: window.__m, on: [...v.querySelectorAll(".vk-in i.on")].map(i => i.dataset.m), row: v.querySelectorAll(".vk-r.on").length }; });
    assert.equal(s.sel, s.m); assert.ok(s.on.length >= 1 && s.on.every(m => m === s.m)); assert.equal(s.row, 1);
    await p.locator("#v-home .vk-r").first().click();
    assert.equal(await p.evaluate(() => document.querySelector("#v-home .vk").dataset.sel), "");
    await p.evaluate(() => { document.querySelector('#v-home .vk-r[data-m="lats"]')?.click(); });
    const sd = await p.evaluate(() => document.querySelector("#v-home .vk").dataset.side);
    if (await p.locator('#v-home .vk-r[data-m="lats"]').count()) assert.equal(sd, "b", "lats only show from behind");
  });

  await tc("selection survives a re-render", H1, async ({ p }) => {
    await p.locator("#v-home .vk-r").first().click(); const m = await p.evaluate(() => document.querySelector("#v-home .vk").dataset.sel);
    await p.evaluate(() => renderHome()); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => document.querySelector("#v-home .vk").dataset.sel), m);
  });

  await tc("a selected muscle that leaves the top 8 is deselected", H1, async ({ p }) => {
    await p.locator("#v-home .vk-r").first().click();
    await p.evaluate(() => { logs.length = 0; renderHome(); }); await p.waitForTimeout(100);
    const s = await p.evaluate(() => { const v = document.querySelector("#v-home .vk"), sel = v.dataset.sel; return { sel, ok: !sel || !!v.querySelector('.vk-r[data-m="' + sel + '"]') }; });
    assert.ok(s.ok, "no dangling selection: " + JSON.stringify(s));
  });

  await tc("body card: details always open, no toggle, map hidden, weigh button + stats kept", H1, async ({ p }) => {
    const s = await p.evaluate(() => { const r = document.getElementById("hq-rec"), d = e => e && getComputedStyle(e).display; return { hidden: r.hidden, det: !!document.querySelector("[data-det]"), map: d(document.getElementById("rec-body")), weigh: !!document.querySelector("#v-home [data-weigh]"), bmi: !!document.querySelector("#v-home .hq-bmi") }; });
    assert.equal(s.hidden, false); assert.equal(s.det, false); assert.equal(s.map, "none"); assert.ok(s.weigh && s.bmi);
  });

  await tc("start button names the next planned workout and opens the gym tab", H1, async ({ p }) => {
    const b = p.locator("#v-home [data-vk-start]");
    if (!(await b.count())) return;   // rest day in this seed
    assert.match(await b.textContent(), /เริ่ม/);
    await b.click(); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => location.hash), "#gym");
  });

  await tc("no history: every area ready, no crash", { lang: "th" }, async ({ p }) => {
    const t = await p.locator("#v-home .vk").textContent();
    assert.match(t, /พร้อมเล่น 19\/19 ส่วน/); assert.match(t, /ยังไม่มีประวัติ/); assert.equal(await p.locator("#v-home .vk-r").count(), 8);
  });

  await tc("English: no Thai in hero text except muscle-free chrome", { gymlog: [log("2026-11-25", { "lat-pulldown": S(50, 8, 8, 9) })] }, async ({ p }) => {
    const t = await p.locator("#v-home .vk").textContent();
    assert.match(t, /Ready \d+\/19 areas/); assert.match(t, /Front/); assert.doesNotMatch(t, /[฀-๿]/, "hero is fully English");
  });

  await tc("week segment and past day: no hero, old cards back", H1, async ({ p }) => {
    await p.evaluate(() => { homeSeg = "week"; renderHome(); });
    assert.equal(await p.locator("#v-home .vk").count(), 0);
    assert.equal(await p.evaluate(() => document.getElementById("v-home").classList.contains("hq-c")), false);
    await p.evaluate(() => { homeSeg = "plan"; DAY = "2026-11-24"; renderHome(); });
    assert.equal(await p.locator("#v-home .vk").count(), 0);
  });

  await tc("fits 320px and 430px wide", H1, async ({ p }) => {
    for (const w of [430, 320]) {
      await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(200);
      const o = await p.evaluate(() => { const c = document.querySelector("#v-home .vk"), r = c.getBoundingClientRect(); return { sw: c.scrollWidth, cw: c.clientWidth, right: r.right, vw: innerWidth, doc: document.documentElement.scrollWidth }; });
      assert.ok(o.sw <= o.cw + 1 && o.right <= o.vw + 0.5 && o.doc <= o.vw + 1, w + "px: " + JSON.stringify(o));
    }
  });

  await tc("another recovery palette still renders", { lang: "th", recpal: "heat", gymlog: [log("2026-11-25", { squat: S(60, 5, 5, 5) })] }, async ({ p }) => {
    assert.equal(await p.locator("#v-home .vk-in i").count() > 0, true);
    assert.match(await p.locator("#v-home .vk-r .vk-d").first().getAttribute("style"), /background/);
  });

  await tc("if the hero throws on a later render, the old cards come back (Today is never blank)", H1, async ({ p }) => {
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("#v-home .hq-quest")).display), "none");
    await p.evaluate(() => { logs.push({ date: "2026-11-25", prog: "pull", get ex() { if (/at figure /.test(new Error().stack)) throw new Error("boom"); return {}; } }); renderHome(); });   // throws only for reads made by home-figure
    assert.equal(await p.locator("#v-home .vk").count(), 0);
    assert.notEqual(await p.evaluate(() => getComputedStyle(document.querySelector("#v-home .hq-quest")).display), "none", "old Eat/Train cards visible again");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log("\n" + fails.length + " failed: " + fails.join("; ")); process.exit(1); }
  console.log("\nall home-figure tests passed");
})();
