// A meal plan written by someone else is text, never code: markup in a meal's name, time or foods must not reach the page as HTML.
// Ways in: pasted JSON (Ask AI), "Use this" on a community plan, and a bad plan that was saved before the fix.
// Run: node tests/meal-plan-safe.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const X = '<img src=x onerror=__x=1>', Q = '"><img src=x onerror=__x=1>';   // 25 / 27 characters: both fit the 40-character name
const MEALS = [{ time: X, name: X, k: 500, p: 40, c: 50, f: 10, items: [X, Q] }, { time: "12:30", name: Q, k: 600, p: 45, c: 60, f: 12, items: [Q] }, { time: "19:00", name: "Rice & egg < 500", k: 400, p: 30, c: 40, f: 8, items: ["Egg 2"] }];
const PLAN = { id: "p1", kind: "meal", title: X, desc: X, tags: [X], summary: X, likes: 0, uses: 0, author: { id: "u1", name: X }, data: { k: 2000, p: 150, meals: MEALS } };
const srv = http.createServer((q, r) => {
  const j = (o, c = 200) => { r.writeHead(c, { "content-type": "application/json" }); r.end(JSON.stringify(o)); };
  if (/^\/api\/plans\/p1\/comments/.test(q.url)) return j([]);
  if (/^\/api\/plans\/p1(\/use)?$/.test(q.url)) return j(PLAN);
  if (q.url.startsWith("/api")) return j({}, 401);
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const tc = async (name, seed, fn) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(s => { if (localStorage.getItem("scheme")) return; localStorage.setItem("scheme", "4"); localStorage.setItem("gymlog", "[]"); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v))); }, seed);
    try {
      await open(p); await fn(p);
      if (errs.length) throw new Error("page errors: " + errs.join(" | ")); console.log("ok", name);
    } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n").slice(0, 6).join(" ")); } finally { await ctx.close(); }
  };
  const open = async p => { await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => typeof openAICoach === "function" && typeof renderNourish === "function" && typeof openPlanView === "function", null, { timeout: 15000 }); await p.evaluate(() => { document.getElementById("login").hidden = true; }); };
  // no element came out of the plan's text, and none of it ran
  const clean = async (p, where) => { await p.waitForTimeout(60);
    const r = await p.evaluate(() => ({ ran: window.__x === 1, els: [...document.querySelectorAll('img[src="x"],[onerror*="__x"]')].map(e => (e.closest("[id]") || document.body).id) }));
    assert.deepEqual(r, { ran: false, els: [] }, where); };
  // every screen that shows the plan
  const walk = async (p, tag) => { for (const lg of ["th", "en"]) {
    const at = w => `${tag}, ${lg}: ${w}`;
    for (const done of [false, true]) {
      await p.evaluate(([lg, done]) => { lang = lg; homeSeg = "plan"; const y = dkey(addDays(TODAY, -1)), all = Object.fromEntries(MEALS.map(m => [m.id, done]));
        food[TODAY] = { done: { ...all }, tags: {} }; food[y] = { done: Object.fromEntries(MEALS.map(m => [m.id, true])), tags: {} }; renderAll(); }, [lg, done]);
      for (const tab of ["home", "food", "gym", "stats"]) { await p.evaluate(v => show(v), tab); await clean(p, at(`${tab}, eaten ${done}`)); }
      await p.evaluate(() => { show("food"); document.querySelectorAll("#nourish [data-en-open]").forEach((_, i) => document.querySelectorAll("#nourish [data-en-open]")[i].click()); }); await clean(p, at("meals unfolded"));
    }
    await p.evaluate(() => { food[TODAY].done = {}; renderAll(); openSwap(MEALS[0].id); }); await clean(p, at("change a meal"));
    await p.evaluate(() => { document.querySelector("#gen-body [data-sw]").click(); document.querySelector("#gen-body [data-sw-save]").click(); renderAll(); }); await clean(p, at("meal changed"));
    await p.evaluate(() => { food[TODAY].swap = {}; closeGen(); openMealPlan(); }); await clean(p, at("plan editor")); await p.evaluate(() => closeGen());
    await p.evaluate(() => openMeal(MEALS[0].id)); await clean(p, at("one meal")); await p.evaluate(() => closeGen());
    await p.evaluate(() => openDay(TODAY)); await clean(p, at("day summary"));
  } };

  const J = "```json\n" + JSON.stringify({ type: "weightgram.mealplan", version: 1, name: X, daily_kcal: 2000, daily_protein_g: 150, meals: MEALS.map(m => ({ time: m.time, name: m.name, kcal: m.k, protein_g: m.p, carbs_g: m.c, fat_g: m.f, items: m.items })) }) + "\n```";
  await tc("pasted plan: markup stays text on every screen", { lang: "th" }, async p => {
    await p.evaluate(() => openAICoach("meal")); await p.fill("#gen-body .aj-in", J); await p.waitForSelector("#gen-body [data-ajok]:not([disabled])"); await clean(p, "preview");
    await p.click("#gen-body [data-ajok]"); await clean(p, "just imported");
    assert.equal(await p.evaluate(() => MEALS.some(m => m.name.startsWith("<img"))), true, "the name is kept as typed");
    await walk(p, "pasted"); await open(p); await clean(p, "after a reload");
  });
  await tc("community plan: 'Use this' keeps markup in name and time as text", { lang: "th" }, async p => {
    await p.evaluate(() => openPlanView("p1")); await p.waitForSelector("#gen-body [data-pa='use']"); await clean(p, "plan sheet");
    await p.click("#gen-body [data-pa='use']"); await clean(p, "just applied"); assert.equal(await p.evaluate(() => MEALS.length), 3);
    await walk(p, "community");
  });
  await tc("a bad plan saved earlier is harmless too, ids and amounts included", { lang: "th", mealplan: { k: 2000, p: 150, meals: MEALS.map((m, i) => ({ ...m, id: i ? "m" + (i + 1) : 'm1"><img src=x onerror=__x=1>', ...(i === 1 ? { k: X, p: X, c: X, f: X } : i === 2 ? { k: "400" } : {}) })) } }, async p => {
    await clean(p, "start"); assert.deepEqual(await p.evaluate(() => MEALS.map(m => [m.k, m.p, m.c, m.f])), [[500, 40, 50, 10], [0, 0, 0, 0], [400, 30, 40, 8]]); await walk(p, "saved");
  });
  await tc("ordinary names look the same: & and < are shown as typed, ticking still works", { lang: "en", mealplan: { k: 2000, p: 150, meals: [{ ...MEALS[2], id: "m1" }, { id: "m2", time: "20:00", name: "เย็น", k: 300, p: 20, items: [] }] } }, async p => {
    await p.evaluate(() => show("food")); assert.match(await p.locator("#meals .mn").first().textContent(), /^Rice & egg < 500$/);
    assert.equal(await p.locator("#meals .mn").nth(1).textContent(), await p.evaluate(() => t("เย็น")), "the app's own names are still translated");
    await p.locator("#nourish [data-en-tick]").first().click(); assert.equal(await p.evaluate(() => food[TODAY].done.m1), true);
    assert.match(await p.locator("#food-hist td").nth(2).textContent(), /^Rice & egg < 500$/);
    await p.evaluate(() => show("home")); assert.equal(await p.locator(".hqq-r .hqq-tm").first().textContent(), "19:00");
    await p.evaluate(() => document.querySelector(".hqq-r .hqq-ck").click()); assert.ok(!(await p.evaluate(() => food[TODAY].done.m1)));
  });
  await b.close(); srv.close(); console.log(fails.length ? `${fails.length} failed` : "all passed"); process.exit(fails.length ? 1 : 0);
})();
