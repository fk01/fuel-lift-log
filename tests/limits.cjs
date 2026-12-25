// What the app does not recommend: kcal minimum, under 18, swapped age and height, the day as a range (public/js/limits.js, mock tab 96). Run: node tests/limits.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const MAN = { sex: "m", age: 28, h: 172, w: 68, goal: "keep", act: "mid" };
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [], jobs = [];
  // a new account that finished the setup (setup = false: the setup is still open), on a pinned Monday
  const fresh = async ({ feats = "easy,safe,step", prof = MAN, places = ["gym"], logs = [], setup = true, at = "2026-11-30T10:00:00" } = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(8000);
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(({ at, feats, logs }) => { const T0 = new Date(at).getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; if (localStorage.getItem("seeded")) return; localStorage.setItem("seeded", "1"); localStorage.setItem("lang", "th"); localStorage.setItem("tip-wo", "1"); localStorage.setItem("feats", feats); localStorage.setItem("gymlog", JSON.stringify(logs)); }, { at, feats, logs });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof gsRefresh === "function" && document.readyState === "complete");
    await p.evaluate(([prof, places, setup]) => { document.getElementById("login").hidden = true; PROFILE = null; openOnboarding(); if (!setup) return;
      document.getElementById("onb").hidden = true; finishOnboarding(prof, calcTargets(prof), { places, days: 3, plan: "tpl", meals: 4, step: 3 }, false); }, [prof, places, setup]);
    await p.waitForTimeout(120); return { p, ctx, errs };
  };
  const tc = (name, opt, fn) => jobs.push(async () => { const w = await fresh(opt); try { await fn(w.p); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n").slice(0, 12).join(" / ")); } finally { await w.ctx.close(); } });
  const THIN = { sex: "f", age: 45, h: 150, w: 40, goal: "cut", act: "mid" };
  tc("targets: minimum, no weight loss when thin or when the body uses little, higher protein only for a real cut", {}, async p => {
    const r = await p.evaluate(() => { const T = x => calcTargets({ sex: "f", age: 30, h: 165, w: 65, goal: "cut", act: "low", ...x }), old = x => { const f = FEATS; FEATS = new Set(); const v = T(x); FEATS = f; return v; };
      return { fine: [T({}), old({})], thin: T({ w: 48 }), thinKeep: T({ w: 48, goal: "keep" }), low: noCut({ sex: "f", age: 75, h: 145, w: 45, goal: "cut", act: "low" }), lowT: T({ age: 75, h: 145, w: 45 }), man: T({ sex: "m", age: 50, h: 165, w: 55 }), clamp: [clampKcal(800, { sex: "f" }), clampKcal(1499, { sex: "m" }), clampKcal(NaN, { sex: "m" }), clampKcal(2000, { sex: "m" }), clampKcal(900, { sex: "f", age: 15 })], off: old({ age: 75, h: 145, w: 45 }) }; });
    assert.deepEqual(r.fine[0], r.fine[1], "a healthy cut is what it was"); assert.deepEqual(r.thin, r.thinKeep); assert.equal(r.low, "tdee"); assert.ok(r.lowT.k >= 1200); assert.ok(r.man.k >= 1500);
    assert.deepEqual(r.clamp, [1200, 1500, 1500, 2000, 900]); assert.ok(r.off.k < 1200, "switch off: as it was");
  });
  tc("setup: swapped age and height are asked about, Next waits, one press fixes it", { setup: false }, async p => {
    await p.fill('#onb [data-p="age"]', "170"); await p.fill('#onb [data-p="h"]', "28"); assert.equal(await p.isVisible("#onb-swap"), true, "asked while the weight is still empty"); await p.fill('#onb [data-p="w"]', "68");
    assert.equal(await p.isDisabled('[data-onb="next"]'), true); await p.click("[data-swapit]"); assert.equal(await p.inputValue('[data-p="age"]'), "28"); assert.equal(await p.inputValue('[data-p="h"]'), "170"); assert.equal(await p.isDisabled('[data-onb="next"]'), false); assert.equal(await p.isVisible("#onb-swap"), false);
  });
  const fill = async (p, x) => { await p.click(`#onb [data-f="sex"][data-v="${x.sex}"]`); for (const k of ["age", "h", "w"]) await p.fill(`#onb [data-p="${k}"]`, String(x[k])); await p.click(`#onb [data-f="goal"][data-v="${x.goal}"]`); await p.click('[data-onb="next"]'); };
  tc("setup: too thin to lose weight → said, the goal is to maintain; a typed 800 goes up to 1,200 in the plan too", { setup: false }, async p => {
    await fill(p, THIN); assert.match(await p.textContent("#onb .ez-warn"), /ไม่ตั้งเป้าลดน้ำหนักให้.*น้ำหนักต่ำกว่าเกณฑ์/); assert.match(await p.textContent("#onb-min"), /ต่ำสุดที่ตั้งได้ 1,200/);
    await p.fill('[data-t="k"]', "800"); await p.click('[data-onb="next"]'); await p.click('[data-onb="next"]'); assert.match(await p.textContent("#onb .onb-nums"), /1,200/, "raised even when Next is pressed straight away"); await p.click('[data-onb="look"]'); assert.equal(await p.evaluate(() => MP.k), 1200);
  });
  tc("setup: the note leads back to the first step with the numbers kept", { setup: false }, async p => { await fill(p, THIN); await p.click("[data-fixme]"); assert.equal(await p.inputValue('[data-p="w"]'), "40"); });
  const nums = p => p.evaluate(() => [...document.querySelectorAll("body *")].filter(x => !x.children.length && x.offsetParent && !/SCRIPT|STYLE/.test(x.tagName) && /\d\s*kcal|kcal\s*\/|\bP\s?\d|โปรตีน|แคลอรี่(?!.*)|\d ?g\b/i.test(x.textContent)).map(x => x.className + ": " + x.textContent.trim().slice(0, 50)));
  tc("under 18: no kcal or protein number in the setup, Today, Eat, the meal plan or Stats", { setup: false }, async p => {
    await fill(p, { sex: "m", age: 16, h: 165, w: 50, goal: "cut" }); assert.match(await p.textContent("#onb .ez-warn"), /อายุยังไม่ถึง 18/); assert.equal(await p.locator("#onb [data-t]").count(), 0); assert.deepEqual(await nums(p), []);
    await p.click('[data-onb="next"]'); await p.click('[data-onb="next"]'); assert.deepEqual(await nums(p), []); await p.click('[data-onb="look"]'); await p.waitForTimeout(150); assert.deepEqual(await nums(p), [], "Today");
    await p.evaluate(() => { location.hash = "food"; }); await p.waitForTimeout(250); assert.deepEqual(await nums(p), [], "Eat"); assert.match(await p.textContent("#eat-cal .hq-streak"), /ไม่นับแคลอรี่/);
    await p.evaluate(() => { const d = food[TODAY] = food[TODAY] || { done: {}, tags: {} }; MEALS.forEach(m => { d.done[m.id] = 1; }); save("mealcheck", food); renderAll(); }); assert.deepEqual(await nums(p), [], "all meals ticked"); assert.equal(await p.evaluate(() => dayHit(TODAY)), true, "counts by meals"); assert.equal(await p.locator("#eat-over").count(), 0);
    await p.evaluate(() => { location.hash = "stats"; }); await p.waitForTimeout(200); assert.deepEqual(await nums(p), [], "Stats"); await p.evaluate(() => openDay(TODAY)); assert.deepEqual(await nums(p), [], "day summary"); await p.evaluate(() => { closeGen(); openFoodLog(); }); await p.waitForTimeout(400); assert.deepEqual(await nums(p), [], "log food");
    await p.evaluate(() => { closeGen(); openProfile(); }); assert.deepEqual(await nums(p), [], "profile");
    await p.evaluate(() => { closeGen(); openMealPlan(); }); assert.deepEqual(await nums(p), [], "meal plan"); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.mp-body [data-f="k"],.mp-body [data-f="p"],.mp-body [data-f="c"],.mp-body [data-f="f"],.mp-body [data-g],.mp-body [data-mpcopy]')].filter(x => x.offsetParent).length), 0, "no number boxes in the plan editor");
    assert.ok(await p.locator('.mp-body [data-f="vit"]').count() > 0, "the vitamin tick stays"); const k0 = await p.evaluate(() => MP.meals.map(m => m.k).join()); await p.locator('.mp-body [data-f="name"]').first().fill("โจ๊ก"); await p.locator('.mp-body [data-f="name"]').first().dispatchEvent("change"); assert.deepEqual(await p.evaluate(() => [MP.meals[0].name, MP.meals.map(m => m.k).join()]), ["โจ๊ก", k0], "stored numbers are left alone");
    const card = await p.evaluate(() => { closeGen(); return [planCard({ id: "a", title: "x", kind: "meal", likes: 0, uses: 0, author: { name: "n" }, tags: [], summary: "4 มื้อ · 2,000 kcal" }), planCard({ id: "a", title: "x", kind: "prog", likes: 0, uses: 0, author: { name: "n" }, tags: [], summary: "5 ท่า" })]; }); assert.doesNotMatch(card[0], /kcal/); assert.match(card[1], /5 ท่า/);
    const own = await p.evaluate(() => { openMealPlan(); document.querySelector(".mp-body [data-addm]").click(); const n = MEALS.length, txt = document.querySelector(".mp-body .mp-li.on small").textContent; closeGen(); food[TODAY] = { done: {}, tags: {} }; MEALS.slice(0, -1).forEach(m => { food[TODAY].done[m.id] = 1; }); renderAll(); return [n, txt, MEALS[n - 1].k, dayHit(TODAY)]; });
    assert.ok(own[1].startsWith(String(own[0]) + " "), "a meal without kcal is counted: " + own[1]); assert.deepEqual(own.slice(2), [0, false], "and has to be ticked too");
    await p.evaluate(() => openProfile()); assert.equal(await p.locator("[data-pftg]").isVisible(), false);
    assert.doesNotMatch(await p.evaluate(() => aiReport()), /Daily targets|kcal \|/); assert.doesNotMatch(await p.evaluate(() => aiReport()), /\d+ kcal/); assert.match(await p.evaluate(() => aiReport()), /Goal: maintain/, "not \"lose fat\": the app refused that goal");
  });
  tc("under 18: food is logged by name alone", { prof: { ...MAN, age: 16 } }, async p => { await p.evaluate(() => openFoodLog()); await p.fill("#fl-n", "ข้าวมันไก่"); await p.evaluate(() => (document.getElementById("fl-add") || document.querySelector("#gen-body .btn.primary:not([data-gen-close])")).click()); assert.deepEqual(await p.evaluate(() => logOf(TODAY).map(x => x.n)), ["ข้าวมันไก่"]); });
  tc("the day is a range: under, in, over; run adds to the top; over is said without blame", {}, async p => {
    const r = await p.evaluate(() => { K_GOAL = 2000; const d = food[TODAY] = { done: {}, tags: {} }, a = [kHit(1799, TODAY), kHit(1800, TODAY), kHit(2200, TODAY), kHit(2201, TODAY), kOver(2201, TODAY)]; d.tags.run = 1; const run = rangeOf(TODAY); d.tags = {}; K_GOAL = 1250; const lo = rangeOf(TODAY)[0]; K_GOAL = 2000; return { a, run, ex: EXTRAS.run.k, lo }; });
    assert.deepEqual(r.a, [false, true, true, false, true]); assert.deepEqual(r.run, [1800, 2200 + r.ex]);
    await p.evaluate(() => { MP.k = 2000; mpApply(); food[TODAY] = { done: {}, tags: {}, log: [{ id: "a", n: "x", k: 2690, p: 10, q: 1 }] }; MEALS.forEach(m => { food[TODAY].done[m.id] = 1; }); MEALS.forEach(m => { m.k = 0; }); location.hash = "food"; renderAll(); });
    const over = await p.evaluate(() => [Math.round(dayKcal(TODAY)), (document.getElementById("eat-over") || {}).textContent, document.querySelector("#eat-cal .hq-streak").textContent, document.querySelector(".en-all")?.textContent]);
    assert.equal(over[0], 2690); assert.match(over[1], /เกินช่วง 490 kcal.*ไม่ต้องอดชดเชย/); assert.match(over[2], /อยู่ในช่วง 0\/1.*1,800–2,200 kcal/); assert.doesNotMatch(over[3] || "", /เก่งมาก/);
  });
  tc("minimum for a man under a 1,500 goal: the range never starts below what may be set", { prof: { ...MAN } }, async p => { assert.deepEqual(await p.evaluate(() => { K_GOAL = 1600; return rangeOf(TODAY); }), [1500, 1760]); });
  tc("meal plan page: a typed 900 goes up with a word; an older low plan is left alone until it is changed", {}, async p => {
    assert.equal(await p.evaluate(() => { MP.k = 900; mpApply(); return K_GOAL; }), 900, "never changed on load or sync");
    await p.evaluate(() => { (typeof openMealPlan === "function" ? openMealPlan : openMP)(); }); const f = p.locator('[data-g="k"]'); await f.fill("950"); await f.dispatchEvent("change"); assert.equal(await p.evaluate(() => MP.k), 1500); assert.equal(await f.inputValue(), "1500"); assert.match(await p.textContent("[data-kmin]"), /ปรับเป็น 1,500 kcal/);
  });
  tc("profile: changing to a thin body says why; swapped numbers are not saved", {}, async p => {
    await p.evaluate(() => openProfile()); await p.fill('.pf [data-p="age"]', "16"); assert.equal(await p.locator("[data-pftg]").isVisible(), false, "no numbers while a teen age is typed"); await p.fill('.pf [data-p="age"]', "30"); assert.equal(await p.locator("[data-pftg]").isVisible(), true); const y = () => p.evaluate(() => document.querySelector(".pf").offsetHeight), h0 = await y(); await p.evaluate(() => document.activeElement.blur()); assert.equal(await y(), h0, "leaving the field moves nothing, so the tap on Save is not lost"); await p.fill('.pf [data-p="w"]', "50"); await p.dispatchEvent('.pf [data-p="w"]', "change"); await p.click('.pf [data-pf="goal"][data-v="cut"]'); assert.match(await p.textContent("[data-pfnote]"), /ไม่ตั้งเป้าลดน้ำหนักให้/);
    await p.fill('.pf [data-p="age"]', "172"); await p.fill('.pf [data-p="h"]', "28"); await p.click("[data-pfs]"); assert.equal(await p.evaluate(() => PROFILE.age), 28, "not saved"); await p.click(".pf [data-swapit]"); await p.click("[data-pfs]"); assert.deepEqual(await p.evaluate(() => [PROFILE.age, PROFILE.h]), [28, 172]);
  });
  tc("profile: typing is only a look, Save stores what stands in the fields", { feats: "safe", prof: { sex: "m", age: 30, h: 172, w: 68.5, goal: "keep", act: "mid" } }, async p => {
    const tap = async s => { await p.locator(s).scrollIntoViewIfNeeded(); const r = await p.locator(s).boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(40); await p.mouse.up(); await p.waitForTimeout(150); };
    const n0 = await p.evaluate(() => { openProfile(); return JSON.stringify(BODY); }); await p.locator('.pf [data-p="w"]').click(); await p.keyboard.press("End"); for (let i = 0; i < 5; i++) await p.keyboard.press("Backspace"); await tap(".pf [data-pfs]");
    assert.deepEqual(await p.evaluate(() => [PROFILE.w, JSON.stringify(BODY)]), [68.5, n0], "a field left empty keeps the stored weight");
    await p.evaluate(() => openProfile()); await p.fill('.pf [data-p="h"]', "28"); await p.locator('.pf [data-p="age"]').click(); await p.keyboard.press("Control+A"); await p.keyboard.type("170"); await tap(".pf [data-swapit]");
    assert.deepEqual([await p.inputValue('.pf [data-p="age"]'), await p.inputValue('.pf [data-p="h"]')], ["28", "170"], "one tap swaps them"); await p.evaluate(() => closeGen());
    await p.evaluate(() => openProfile()); await p.fill('.pf [data-p="age"]', "172"); await p.fill('.pf [data-p="h"]', "28"); assert.equal(await p.locator(".pf [data-swapit]").count(), 1, "in the order of the screen: asked before the field is left"); await p.evaluate(() => closeGen());
    await p.evaluate(() => { FEATS = new Set(); openProfile(); }); const g = () => p.textContent("[data-pfgoal]"), g0 = await g(); await p.fill('.pf [data-p="w"]', "90"); assert.equal(await g(), g0, "switch off: typing changes nothing until the field is left"); await p.evaluate(() => { closeGen(); FEATS = new Set(["safe"]); });
    await p.evaluate(() => { PROFILE = { sex: "m", age: 30, h: 172, w: 70, goal: "keep", act: "mid", est: 1 }; BODY = []; openProfile(); }); await p.fill('.pf [data-p="w"]', "60"); await p.fill('.pf [data-p="w"]', ""); await tap(".pf [data-pfs]"); assert.deepEqual(await p.evaluate(() => [PROFILE.est, BODY.length]), [1, 0], "a guessed weight stays a guess"); }),
  tc("switch off: the old goal rule, no notes", { feats: "", prof: THIN }, async p => { assert.deepEqual(await p.evaluate(() => { K_GOAL = 2000; return [kHit(2600, TODAY), kHit(1999, TODAY), kOver(9999, TODAY), teen(), calcTargets(PROFILE).p]; }), [true, false, false, false, 80]); await p.evaluate(() => { location.hash = "food"; renderAll(); }); assert.match(await p.textContent("#eat-cal .hq-streak"), /ถึงเป้า/); assert.equal(await p.locator(".ez:visible,.ez-warn:visible").count(), 0); });

  const work = async () => { for (let j; (j = jobs.shift());) await j(); }; await Promise.all([work(), work(), work()]);   // three pages at a time
  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
  console.log("limits: all passed");
})();
