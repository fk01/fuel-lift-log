// Today, design J "โค้ชสรุป": last-session summary + coaching rows. Weight rule (user): every recorded set >= 8 reps -> +2.5 kg.
// Run: node tests/home-coach.cjs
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
    await p.waitForFunction(() => typeof renderHome === "function" && document.querySelector("#v-home .hq-coach"), null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = ""; renderHome(); });
    await p.waitForTimeout(300);
    return { p, ctx, errs };
  };
  const tc = async (name, seed, fn) => { const w = await fresh(seed); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };
  const log = (date, ex, dur) => ({ date, prog: "pull", ex, dur });

  await tc("rule: all sets >= 8 -> +2.5; one short set -> repeat; skips bodyweight / failed sets / empty", {}, async ({ p }) => {
    const r = await p.evaluate(([S5, S6]) => ({
      up: coachPick({ ex: { a: S5 } }), short: coachPick({ ex: { a: S6 } }), none: coachPick(null), bw: coachPick({ ex: { a: [{ kg: 0, reps: 12 }] } }),
      failed: coachPick({ ex: { a: [{ kg: 50, reps: 8 }, { kg: 50, reps: 3, ok: false }] } }),
      mixed: coachPick({ ex: { a: S6, b: S5 } }), onlyShort: coachPick({ ex: { a: S6, b: [] } }), mixedKg: coachPick({ ex: { a: [{ kg: 50, reps: 8 }, { kg: 52.5, reps: 9 }] } }) }),
      [S(50, 8, 8, 9), S(50, 8, 7, 9)]);
    assert.deepEqual([r.up.up, r.up.to, r.up.kg], [true, 52.5, 50]);
    assert.deepEqual([r.short.up, r.short.to, r.short.min], [false, 50, 7]);
    assert.equal(r.none, null); assert.equal(r.bw, null, "bodyweight lift gets no kg suggestion");
    assert.deepEqual([r.failed.up, r.failed.to], [true, 52.5], "failed set (ok:false) is not recorded");
    assert.deepEqual([r.mixed.id, r.mixed.up], ["b", true], "first lift that earns +2.5 wins over an earlier repeat");
    assert.deepEqual([r.onlyShort.id, r.onlyShort.up], ["a", false]);
    assert.equal(r.mixedKg.kg, 52.5, "uses the heaviest set");
  });

  await tc("with history: summary + 4 rows, train/eat cards hidden, body card kept, +2.5 shown", { lang: "th", gymlog: [log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 9), squat: S(60, 5, 5, 5) }, 3000)] }, async ({ p }) => {
    const s = await p.evaluate(() => { const q = sel => document.querySelector(sel), d = e => e && getComputedStyle(e).display;
      return { rows: document.querySelectorAll("#v-home .hqc-i").length, text: q("#v-home .hq-coach").textContent, quest: d(q("#v-home .hq-quest")), body: d(q("#v-home .hq-body")), coach: d(q("#v-home .hq-coach")),
        main: d(q("#v-home .hq-main")), cal: !!q("#v-home #home-cal"), order: [...document.querySelector("#v-home").children].map(c => c.id || c.className.split(" ")[0]).slice(0, 3) }; });
    assert.equal(s.rows, 4); assert.equal(s.quest, "none"); assert.notEqual(s.body, "none", "body card stays (J v2)"); assert.notEqual(s.coach, "none"); assert.equal(s.main, "none");
    assert.match(s.text, /2 วันที่แล้ว/); assert.match(s.text, /Pull A/); assert.match(s.text, /ลอง .*Lat Pulldown 52\.5 kg/); assert.match(s.text, /ทำได้ 8 ครั้งขึ้นไปทุกเซ็ต/);
    assert.match(s.text, /โปรตีนเหลือ/); assert.match(s.text, /ยังไม่ได้ชั่งวันนี้/);
    const sum = await p.locator("#v-home .hqc-st").textContent();
    assert.match(sum, /6/, "6 sets"); assert.match(sum, /2,150/, "volume 50*25 + 60*15");
  });

  await tc("short set -> repeat the weight, no +2.5", { lang: "th", gymlog: [log("2026-11-25", { "lat-pulldown": S(50, 8, 7, 8) })] }, async ({ p }) => {
    const t = await p.locator("#v-home .hq-coach").textContent();
    assert.match(t, /Lat Pulldown 50 kg ซ้ำน้ำหนักเดิม/); assert.doesNotMatch(t, /52\.5/); assert.match(t, /ต่ำสุด 7 ครั้ง/);
  });

  await tc("English: rows read in English", { gymlog: [log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 9) })] }, async ({ p }) => {
    const t = await p.locator("#v-home .hq-coach").textContent();
    assert.match(t, /Last time · 2 days ago/); assert.match(t, /Try .*Lat Pulldown 52\.5 kg/); assert.match(t, /Protein left/); assert.doesNotMatch(t, /[฀-๿]/, "no Thai left in English mode");
  });

  await tc("no history: no kg row, no crash", { lang: "th" }, async ({ p }) => {
    const t = await p.locator("#v-home .hq-coach").textContent();
    assert.equal(await p.locator("#v-home .hqc-i").count(), 3); assert.match(t, /ยังไม่มีประวัติ/); assert.doesNotMatch(t, /วันนี้ลอง/);
  });

  await tc("taps: kg row -> gym, protein row -> food, weigh row opens the body sheet", { gymlog: [log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 8) })] }, async ({ p }) => {
    await p.locator("#v-home .hqc-i").first().click(); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => location.hash), "#gym");
    await p.evaluate(() => { location.hash = ""; renderHome(); }); await p.waitForTimeout(200);
    await p.locator("#v-home .hqc-i").nth(1).click(); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => location.hash), "#food");
    await p.evaluate(() => { location.hash = ""; renderHome(); }); await p.waitForTimeout(200);
    await p.locator("#v-home [data-hqc-weigh]").click(); await p.waitForTimeout(400);
    assert.ok(await p.evaluate(() => { const g = document.getElementById("gen-sheet"); return !!g && !g.hidden && g.offsetHeight > 0; }), "body log sheet opens");
  });

  await tc("long names don't overflow at 320px", { gymlog: [log("2026-11-24", { "cable-oh-tri": S(50, 8, 8, 8) })] }, async ({ p }) => {
    await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(200);
    const o = await p.evaluate(() => { const c = document.querySelector("#v-home .hq-coach"), r = c.getBoundingClientRect(); return { sw: c.scrollWidth, cw: c.clientWidth, right: r.right, vw: innerWidth, kids: [...c.querySelectorAll(".hqc-c")].every(k => k.getBoundingClientRect().right <= innerWidth + 0.5) }; });
    assert.ok(o.sw <= o.cw + 1 && o.right <= o.vw + 0.5 && o.kids, "coach fits the screen: " + JSON.stringify(o));
  });

  await tc("a log without a date does not break Today", { lang: "th", gymlog: [{ prog: "pull", ex: { "lat-pulldown": S(50, 9, 9, 9) } }, log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 8) })] }, async ({ p }) => {
    assert.equal(await p.locator("#v-home .hq-coach").count(), 1); assert.match(await p.locator("#v-home .hq-coach").textContent(), /2 วันที่แล้ว/);
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("#v-home .hq-quest")).display), "none");
  });

  await tc("today's own log says 'next time'; the later log of the same day wins", { lang: "th", gymlog: [log("2026-11-26", { "lat-pulldown": S(50, 8, 8, 8) }), { ...log("2026-11-26", { "incline-db": S(20, 8, 8, 8) }), prog: "push" }] }, async ({ p }) => {
    const t = await p.locator("#v-home .hq-coach").textContent();
    assert.match(t, /วันนี้/); assert.match(t, /Push A/); assert.match(t, /ครั้งหน้าลอง .*22\.5 kg/); assert.doesNotMatch(t, /Pull A/);
  });

  await tc("a lift kept in lb steps by 5 lb", { lang: "th", gymlog: [log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 8) })] }, async ({ p }) => {
    await p.evaluate(() => { Object.values(PROGS).forEach(P => P.ex.forEach(e => { if (e.id === "lat-pulldown") e.u = "lb"; })); renderHome(); });
    const t = await p.locator("#v-home .hq-coach").textContent();
    assert.match(t, /Lat Pulldown 115 lb/); assert.match(t, /เพิ่ม 5 lb/); assert.doesNotMatch(t, /52\.5/);
  });

  await tc("a muscle whose recovery time passed is not listed as recovering", { lang: "th", gymlog: [log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 8) })] }, async ({ p }) => {
    const t = await p.locator("#v-home .hq-coach").textContent();
    assert.doesNotMatch(t, /ยังฟื้น ~0|NaN|undefined/);
  });

  await tc("if the coach card throws on a later render, the old cards come back (Today is never blank)", { gymlog: [log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 8) })] }, async ({ p }) => {
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("#v-home .hq-quest")).display), "none");
    await p.evaluate(() => { logs.push({ date: "2026-11-25", prog: "pull", get ex() { if ((new Error().stack.split("\n")[2] || "").includes("home-coach")) throw new Error("boom"); return {}; } }); renderHome(); });   // throws only for reads made by home-coach.js
    assert.equal(await p.locator("#v-home .hq-coach").count(), 0);
    assert.notEqual(await p.evaluate(() => getComputedStyle(document.querySelector("#v-home .hq-quest")).display), "none", "old Eat/Train cards visible again");
  });

  await tc("a 1.25 kg plate is not rounded away", { lang: "th", gymlog: [log("2026-11-24", { "lat-pulldown": S(61.25, 8, 8, 8) })] }, async ({ p }) => {
    assert.match(await p.locator("#v-home .hq-coach").textContent(), /63\.75 kg/);
  });

  await tc("body card shows below the coach rows and the Stats tab has no body link (J v2)", { gymlog: [log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 8) })] }, async ({ p }) => {
    const o = await p.evaluate(() => { const h = document.getElementById("v-home"), c = h.querySelector(".hq-coach"), b = h.querySelector(".hq-body"), r = b.getBoundingClientRect();
      return { after: !!(c.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING), h: r.height, below: r.top >= c.getBoundingClientRect().bottom - 1, bmi: /BMI/.test(b.textContent) }; });
    assert.ok(o.after && o.below && o.h > 0 && o.bmi, "body card visible under the coach: " + JSON.stringify(o));
    await p.evaluate(() => { location.hash = "stats"; }); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => !!document.getElementById("st-bodylink")), false, "Stats no longer links to Today's body card");
    assert.ok(await p.evaluate(() => !!document.querySelector("#v-stats .stats-tools")), "stats tools still there");
  });

  await tc("past day and 'this week' segment show the normal cards, not the coach", { gymlog: [log("2026-11-24", { "lat-pulldown": S(50, 8, 8, 8) })] }, async ({ p }) => {
    await p.evaluate(() => { DAY = "2026-11-25"; food[DAY] = food[DAY] || { done: {}, tags: {} }; renderHome(); });
    assert.equal(await p.locator("#v-home .hq-coach").count(), 0);
    assert.equal(await p.evaluate(() => document.getElementById("v-home").classList.contains("hq-c")), false);
    assert.notEqual(await p.evaluate(() => getComputedStyle(document.querySelector("#v-home .hq-body")).display), "none", "body card back on a past day");
    await p.evaluate(() => { DAY = TODAY; homeSeg = "week"; renderHome(); });
    assert.equal(await p.locator("#v-home .hq-coach").count(), 0);
    await p.evaluate(() => { homeSeg = "plan"; renderHome(); });
    assert.equal(await p.locator("#v-home .hq-coach").count(), 1);
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
