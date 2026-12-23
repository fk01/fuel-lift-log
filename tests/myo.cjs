// Myo-Reps: method on a program exercise, import / export, guided set (first set → rest → mini-sets), result and advice. Run: node tests/myo.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", gif: "image/gif", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const TEXT = { type: "weightgram.programs", version: 1, programs: [
  { name: "BKS-Mon-MYO", place: "gym", days: [1], exercises: [{ name: "Dumbbell Bent Over Row", sets: 3, reps: "5", rest_sec: 120 }, { name: "Standing Dumbbell Lateral Raise", sets: 1, reps: "MYO 9-12 + 3x5", rest_sec: 40 }] },
  { name: "COR-Thu", place: "gym", days: [4], exercises: [{ name: "Dumbbell Suitcase Hold", sets: 2, reps: "30 sec/side", rest_sec: 60 }] }] };
const FIELDS = { type: "weightgram.programs", version: 1, programs: [{ name: "F", place: "gym", exercises: [{ name: "Side Raise X", method: "myo_reps", sets: 1, reps: "10-15", rest_sec: 45, myo_config: { mini_set_reps: 4, max_mini_sets: 3, mini_rest_sec: 15 } }, { name: "Press X", sets: 3, reps: "5", rest_sec: 120 }] }] };
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const fresh = async () => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("scheme", "4"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof woListify === "function" && typeof openMyo === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); });
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", process.env.FULL ? e.stack : e.message.split("\n")[0]); } finally { await w.ctx.close(); } };
  // a workout whose first exercise is Myo-Reps at 5 kg, a straight exercise after it
  const begin = async (p, last) => { await p.evaluate(last => { const k = "tmyo";
      PROGS[k] = { name: "T", loc: "gym", ex: [{ id: "db-lat-raise", n: "Dumbbell Lateral Raise", z: "🏋️", s: 1, r: "9-12", method: "myo_reps", myo: { first: 40, reps: 3, max: 5, rest: 20 } }, { id: "squat", n: "Squat", z: "🏋️", s: 2, r: "5" }] };
      if (last) logs.push({ date: "2026-01-01", prog: k, pn: "T", loc: "gym", ex: { "db-lat-raise": [last] }, names: {} }); startPlanItem(k, true); }, last || null);
    await p.waitForSelector("#exs .pg-on .st-num"); await p.waitForTimeout(400); };
  const setKg = (p, v) => p.evaluate(v => { const k = document.getElementById("kg-db-lat-raise-0"); k.value = v; k.dispatchEvent(new Event("input", { bubbles: true })); }, String(v));
  const row = p => p.evaluate(() => draft.ex["db-lat-raise"][0]);
  const openSet = async p => { await p.click("#exs .pg-on .st-num"); await p.waitForSelector("#gen-sheet:not([hidden]) .myo"); };
  const mini = async (p, n) => { await p.click("#myo-skip"); await p.click(`.myo [data-n="${n}"]`); };

  await tc("import: text form and method/myo_config both become Myo-Reps; old JSON stays straight; long reps text is kept", async ({ p }) => {
    const r = await p.evaluate(([a, c]) => [aiParse(JSON.stringify(a)).items.map(i => i.ex.map(({ s, r, method, myo, rest }) => ({ s, r, method, myo, rest }))), aiParse(JSON.stringify(c)).items[0].ex.map(({ s, r, method, myo, rest }) => ({ s, r, method, myo, rest }))], [TEXT, FIELDS]);
    assert.deepEqual(r[0][0][1], { s: 1, r: "9-12", method: "myo_reps", myo: { first: 40, reps: 3, max: 5, rest: 20 }, rest: 0 });
    assert.deepEqual(r[0][0][0], { s: 3, r: "5", method: undefined, myo: undefined, rest: 120 });
    assert.equal(r[0][1][0].r, "30 sec/side");
    assert.deepEqual(r[1][0], { s: 1, r: "10-15", method: "myo_reps", myo: { first: 45, reps: 4, max: 3, rest: 15 }, rest: 0 });
  });

  await tc("import over existing programs: updates in place (also X → X-MYO), plan slot follows the new name; 'add as new' keeps both", async ({ p }) => {
    await p.evaluate(() => { PROGS.a1 = { name: "BKS-Mon", loc: "gym", ex: [{ id: "squat", n: "Squat", s: 3, r: "5" }] }; PROGS.a2 = { name: "COR-Thu", loc: "gym", ex: [{ id: "squat", n: "Squat", s: 3, r: "5" }] }; saveProgs(); SCHED = { active: "p", plans: [{ id: "p", name: "P", n: 2, slots: ["BKS-Mon", "COR-Thu"] }] }; save("sched", SCHED); openAICoach("prog"); });
    const n0 = await p.evaluate(() => Object.keys(PROGS).length);
    await p.locator("#gen-body .aj-in").fill(JSON.stringify(TEXT)); await p.waitForTimeout(150);
    assert.equal(await p.locator('#gen-body [data-upd="1"]').getAttribute("aria-pressed"), "true");
    await p.click("#gen-body [data-ajok]"); await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ n: Object.keys(PROGS).length, a1: PROGS.a1.name, m: PROGS.a1.ex[1].method, slots: SCHED.plans[0].slots, rc: Object.keys(restCfg).some(k => /lateral-raise/.test(k)) }));
    assert.deepEqual(r, { n: n0, a1: "BKS-Mon-MYO", m: "myo_reps", slots: ["BKS-Mon-MYO", "COR-Thu"], rc: false });
    await p.evaluate(() => openAICoach("prog")); await p.locator("#gen-body .aj-in").fill(JSON.stringify(TEXT)); await p.waitForTimeout(150);
    await p.click('#gen-body [data-upd="0"]'); await p.click("#gen-body [data-ajok]"); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => Object.keys(PROGS).length), n0 + 2);
  });

  await tc("guided set: 12 → rest 40 → 3,3,3 → 2 ends the set by itself; table, total 23, 115 kg, 3/5; saved as ONE set", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p);
    await p.click("#myo-start");
    const cd = +(await p.textContent("#myo-cd")); assert.ok(cd >= 38 && cd <= 40, "40 s rest, got " + cd);
    await mini(p, 3); const c2 = +(await p.textContent("#myo-cd")); assert.ok(c2 >= 18 && c2 <= 20, "20 s mini rest, got " + c2);
    await mini(p, 3); await mini(p, 3); await mini(p, 2);
    assert.match(await p.textContent(".myo-sum"), /23.*115.*3\/5/s);
    assert.equal(await p.locator(".myo-adv").getAttribute("class"), "myo-adv same");
    await p.click("#myo-save"); await p.waitForTimeout(300);
    const r = await row(p); assert.equal(r.ok, true); assert.equal(r.reps, "23"); assert.deepEqual(r.mini, [12, 3, 3, 3, 2]); assert.deepEqual(r.myo, { lo: 9, hi: 12, t: 3, m: 5, end: "miss" }); assert.equal(r.live, undefined);
    const rec = await p.evaluate(() => newWorkoutRecord(TODAY, "tmyo").ex["db-lat-raise"]);
    assert.deepEqual(rec, [{ kg: 5, reps: 23, mini: [12, 3, 3, 3, 2], myo: { lo: 9, hi: 12, t: 3, m: 5, end: "miss" } }]);
  });

  await tc("5 full mini-sets end the set; the timer opens the next mini-set by itself; undo steps back", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-start");
    await p.evaluate(() => { const r = draft.ex["db-lat-raise"][0]; const n = Date.now; Date.now = () => n() + 41000; }); await p.waitForSelector(".myo-big", { timeout: 2000 });
    await p.click('.myo [data-n="1"]'); assert.ok(await p.isVisible(".myo-tb"), "a miss ends it");
    await p.click("#myo-undo"); await p.click('.myo [data-n="3"]');
    for (let i = 0; i < 4; i++) await mini(p, 3);
    assert.equal(await p.locator(".myo-adv").getAttribute("class"), "myo-adv up"); assert.match(await p.textContent(".myo-adv"), /6 kg/);
  });

  await tc("stop early for form / pain: no weight increase next time; closing the sheet keeps the place", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-start"); await mini(p, 3);
    await p.evaluate(() => closeGen()); await p.evaluate(() => renderEx()); await p.waitForTimeout(100);
    await p.click(".myo-live"); await p.waitForSelector("#gen-sheet:not([hidden]) .myo-track");
    await p.click("#myo-stop"); await p.click('[data-stop="pain"]');
    assert.equal(await p.locator(".myo-adv").getAttribute("class"), "myo-adv stop");
    await p.click("#myo-save"); await p.waitForTimeout(200); const r = await row(p); assert.deepEqual(r.mini, [12, 3]); assert.equal(r.myo.end, "pain");
  });

  await tc("enter it all at once, then edit a saved set; a 0-rep mini-set is not stored", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-all");
    await p.click('[data-ru="1"]'); await p.click('[data-ru="2"]'); await p.click("#myo-save"); await p.waitForTimeout(200);
    assert.deepEqual((await row(p)).mini, [12, 3, 3]);
    await p.waitForTimeout(600); await p.evaluate(() => { stopRest(); goEx(0); }); await p.waitForTimeout(300);   // the rest screen moves on to the next exercise after 0.4 s
    await openSet(p); await p.click('[data-rd="0"]'); await p.click("#myo-save"); await p.waitForTimeout(200);
    assert.deepEqual((await row(p)).mini, [11, 3, 3]);
  });

  await tc("next time on the card: full → heavier, under 9 → lighter, in between → same, pain → no change", async ({ p }) => {
    const S = (mini, end) => ({ kg: 5, reps: mini.reduce((a, c) => a + c, 0), mini, ok: true, myo: { lo: 9, hi: 12, t: 3, m: 5, end } });
    const card = s => p.evaluate(s => myoCard({ id: "db-lat-raise", n: "Dumbbell Lateral Raise", z: "🏋️", method: "myo_reps" }, { sets: [s] }, "kg"), s);
    await begin(p); await setKg(p, 5);
    assert.match(await card(S([12, 3, 3, 3, 3, 3], "full")), /data-r5up="6"/); assert.match(await card(S([8, 3, 2], "miss")), /data-r5up="4"/);
    assert.match(await card(S([12, 3, 3, 2], "miss")), /r5-up on.*5 kg/); assert.doesNotMatch(await card(S([12, 3, 3, 3, 3, 3], "pain")), /data-r5up/);
  });

  await tc("a program without a method keeps the straight-set sheet", async ({ p }) => {
    await begin(p); await p.evaluate(() => goEx(1)); await p.waitForTimeout(300);
    await p.evaluate(() => { const k = document.getElementById("kg-squat-0"); k.value = "60"; k.dispatchEvent(new Event("input", { bubbles: true })); });
    await p.click("#exs .pg-on .st-num:not(.done)"); await p.waitForSelector("#rps-save"); assert.equal(await p.locator(".myo").count(), 0);
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
  console.log("PASS");
})();
