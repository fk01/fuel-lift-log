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
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 } }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("scheme", "4"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof woListify === "function" && typeof openMyo === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); });
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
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

  await tc("the clock belongs to one set: nothing is drawn into another sheet, and a restarted workout gets no old set", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-start");
    await p.evaluate(() => { closeGen(); openGen("Other", "<p id=other>x</p>"); window.__n = Date.now; Date.now = () => window.__n() + 41000; }); await p.waitForTimeout(500);
    assert.equal(await p.locator("#gen-body .myo").count(), 0); assert.ok(await p.isVisible("#other"));
    assert.equal((await row(p)).live.ph, "mini", "the rest ended while closed");
    await p.evaluate(() => { closeGen(); Date.now = window.__n; }); await p.waitForTimeout(100);
    await p.click(".myo-live"); await p.waitForSelector(".myo-big"); await p.click('.myo [data-n="3"]');   // resting again
    await p.evaluate(() => { closeGen(); cancelProg(); }); await begin(p); await p.waitForTimeout(500);
    assert.equal((await row(p)).live, undefined); assert.equal(await p.locator(".myo-live").count(), 0);
  });

  await tc("save survives a sync that replaced the programs; if the row is gone the sheet stays with everything on it", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-start"); await mini(p, 2);
    await p.evaluate(() => { window.__ex = PROGS.tmyo.ex; PROGS = JSON.parse(JSON.stringify(PROGS)); PROGS.tmyo.ex.shift(); renderEx(); });
    await p.click("#myo-save"); await p.waitForTimeout(100);
    assert.ok(await p.isVisible(".myo-tb"), "sheet stays"); assert.deepEqual((await row(p)).live.R, [12, 2]);
    await p.evaluate(() => { PROGS.tmyo.ex = JSON.parse(JSON.stringify(window.__ex)); renderEx(); });
    await p.click("#myo-save"); await p.waitForTimeout(200);
    const r = await row(p); assert.deepEqual(r.mini, [12, 2]); assert.equal(r.ok, true); assert.equal(r.live, undefined);
  });

  await tc("history edit: an untouched Myo-Reps set is saved back whole; changed rounds are stored; the caption opens the Myo sheet", async ({ p }) => {
    const set = { kg: 5, reps: 23, mini: [12, 3, 3, 3, 2], myo: { lo: 9, hi: 12, t: 3, m: 5, end: "miss" } };
    const r = await p.evaluate(set => { PROGS.tmyo = { name: "T", loc: "gym", ex: [{ id: "db-lat-raise", n: "Dumbbell Lateral Raise", z: "🏋️", s: 3, r: "8-12" }] };   // straight today, Myo-Reps on that day
      const log = { date: "2026-01-01", prog: "tmyo", pn: "T", loc: "gym", ex: { "db-lat-raise": [set] } }; logs = [log]; save("gymlog", logs);
      const same = editedHistoryRecord(log, historyDraft(log)), old = historyDraft(log); delete old.rounds; delete old.ex["db-lat-raise"][0].mini; delete old.ex["db-lat-raise"][0].myo; old.ex["db-lat-raise"][0].reps = "23";
      return [same.ex, editedHistoryRecord(log, old).ex, historyDraft(log).historyExercises[0]]; }, set);
    assert.deepEqual(r[0], { "db-lat-raise": [set] }); assert.deepEqual(r[1], { "db-lat-raise": [set] }, "a draft opened by the old version");
    assert.equal(r[2].method, "myo_reps"); assert.equal(r[2].r, "9-12");
    await p.evaluate(() => openHistoryEdit(logs[0])); await p.waitForTimeout(300); await p.evaluate(() => goEx(0)); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector("#exs .rps-cap").click()); await p.waitForSelector(".myo-tb");
    await p.click('[data-rd="0"]'); await p.click("#myo-save"); await p.waitForTimeout(300);
    const ex = await p.evaluate(() => editedHistoryRecord(logs[0]).ex["db-lat-raise"]);
    assert.deepEqual(ex, [{ ...set, reps: 22, mini: [11, 3, 3, 3, 2] }]);
  });

  await tc("method and rounds survive share links, the JSON tab, moving to another place and the copy button's JSON", async ({ p }) => {
    const r = await p.evaluate(() => { const e = { id: "db-lat-raise", n: "Dumbbell Lateral Raise", z: "🏋️", s: 1, r: "10-15", method: "myo_reps", myo: { first: 45, reps: 4, max: 3, rest: 15 } }, sq = { id: "squat", n: "Squat", z: "🏋️", s: 3, r: "5" };
      if (!EXLIB.some(x => x.id === e.id)) EXLIB.push({ id: e.id, n: e.n, z: e.z }); PROGS.tmyo = { name: "T", loc: curLoc, ex: [e, sq] }; const pk = x => x.map(({ s, r, method, myo }) => ({ s, r, method, myo })), out = {};
      const have = new Set(Object.keys(PROGS)); doImport(JSON.parse(JSON.stringify(shareData(["tmyo"], curLoc))), [0], curLoc); out.share = pk(PROGS[Object.keys(PROGS).find(k => !have.has(k))].ex);
      out.json = pk(jsonToProgs(progsToJson()).progs.tmyo.ex); const bad = JSON.parse(progsToJson()); bad.tmyo.ex[0].myo = { reps: 999, max: "x" }; out.clamp = jsonToProgs(JSON.stringify(bad)).progs.tmyo.ex[0].myo;
      out.rm = [rmReps({ kg: 5, reps: 23, mini: [12, 3, 3, 3, 2], myo: { end: "miss" } }), rmReps({ kg: 5, reps: 8 })]; return out; });
    const want = [{ s: 1, r: "10-15", method: "myo_reps", myo: { first: 45, reps: 4, max: 3, rest: 15 } }, { s: 3, r: "5", method: undefined, myo: undefined }];
    assert.deepEqual(r.share, want); assert.deepEqual(r.json, want); assert.deepEqual(r.clamp, { first: 40, reps: 3, max: 5, rest: 20 }); assert.deepEqual(r.rm, [12, 8]);
  });

  await tc("a set left half way counts as work: no silent switch, replace, method change or reset; finishing or the day ending saves its rounds", async ({ p }) => {
    await begin(p, { kg: 5, reps: 12 }); await setKg(p, 6); await openSet(p); await p.click("#myo-start"); await mini(p, 3); await p.evaluate(() => closeGen());
    assert.deepEqual(await p.evaluate(() => [woProgress().any, woProgress().done, draftWork(draft)]), [true, 0, true]);
    await p.evaluate(() => { PROGS.other = { name: "Other", loc: "gym", ex: [{ id: "squat", n: "Squat", z: "🏋️", s: 2, r: "5" }] }; startPlanItem("other", true); }); await p.waitForSelector('#gen-body [data-sw="save"]');
    await p.evaluate(() => { closeGen(); document.querySelector("#exs [data-load]").click(); }); await p.waitForTimeout(100);
    let r = await row(p); assert.deepEqual(r.live.R, [12, 3]); assert.equal(+r.kg, 6, "last values never overwrite it");
    assert.equal(await p.evaluate(() => document.querySelectorAll("#exs>.ex")[0].querySelectorAll(".wl-sw").length), 0);
    const rec = await p.evaluate(() => { const keep = JSON.stringify(draft), L = JSON.stringify(logs), x = commitDraft(TODAY, "tmyo").ex; draft = JSON.parse(keep); logs = JSON.parse(L); save("gymlog", logs); return x; });
    assert.deepEqual(rec, { "db-lat-raise": [{ kg: 6, reps: 15, mini: [12, 3], myo: { lo: 9, hi: 12, t: 3, m: 5, end: "miss" } }] });
    // the workout was put aside and its day is over
    const past = await p.evaluate(() => { const d = JSON.parse(JSON.stringify(draft)); d.day = "2026-02-02"; dayStash = { "2026-02-02": { draft: d, cur: "tmyo" } }; commitStash(); return [logs.find(l => l.date === "2026-02-02").ex["db-lat-raise"][0].mini, Object.keys(dayStash)]; });
    assert.deepEqual(past, [[12, 3], []]);
  });

  await tc("numbers fixed on the result table are kept when the sheet closes; back to the timer from 'all at once'; no weight → advice without kg", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-all"); await p.click('[data-ru="1"]'); await p.click('[data-ru="2"]'); await p.click('[data-rd="2"]');
    await p.evaluate(() => { closeGen(); renderEx(); }); await p.click(".myo-live"); await p.waitForSelector(".myo-tb");
    assert.deepEqual((await row(p)).live.R, [12, 3, 2]);
    await p.click("#myo-undo"); assert.ok(await p.isVisible("#myo-start"));
    await p.evaluate(() => { closeGen(); PROGS.tmyo.ex[0] = { ...PROGS.tmyo.ex[0], id: "push-up-x", n: "Push-up", eq: ["body"] }; EXLIB.push({ id: "push-up-x", n: "Push-up", eq: ["body"] }); renderEx(); goEx(0); }); await p.waitForTimeout(300);
    await openSet(p); await p.click("#myo-all"); const adv = await p.textContent(".myo-adv");
    assert.doesNotMatch(adv, /kg|\b0\b/);
  });

  await tc("'all at once' then Cancel logs nothing; a half-done set without its weight refuses the save and stays open", async ({ p }) => {
    await begin(p, { kg: 5, reps: 12 }); await setKg(p, 5); await openSet(p); await p.click("#myo-all"); await p.click(".myo .rps-act [data-gen-close]"); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => draftWork(draft)), false);
    await openSet(p); await p.click("#myo-all"); await p.click('[data-ru="1"]'); assert.deepEqual((await row(p)).live.R, [12, 3]); await p.click(".myo .rps-act [data-gen-close]"); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => draftWork(draft)), false); assert.deepEqual(await p.evaluate(() => newWorkoutRecord(TODAY, "tmyo").ex), {});
    const r = await p.evaluate(() => { const x = draft.ex["db-lat-raise"][0]; x.kg = ""; x.live = { sid: 1, man: 1, ask: 1, u: "kg", kg: "", R: [12, 3], ph: "done", stop: "" }; return [commitDraft(TODAY, "tmyo"), draft.ex["db-lat-raise"][0]]; });
    assert.equal(r[0], false); assert.equal(r[1].ok, false); assert.deepEqual(r[1].live.R, [12, 3]);
  });

  await tc("a weight cleared on the sheet blocks Start and Save instead of losing the set", async ({ p }) => {
    const clear = () => p.evaluate(() => { const k = document.getElementById("myo-kg"); k.value = ""; k.dispatchEvent(new Event("change", { bubbles: true })); });
    await begin(p); await setKg(p, 5); await openSet(p); await clear(); await p.click("#myo-start"); await p.waitForTimeout(100);
    assert.equal(await p.locator("#myo-cd").count(), 0, "no rest started"); await p.evaluate(() => { try { padClose(); } catch (e) {} closeGen(); });
    await openSet(p); await p.click("#myo-all"); await p.click("#myo-save"); await p.waitForTimeout(600); await p.evaluate(() => { stopRest(); goEx(0); }); await p.waitForTimeout(300);
    await openSet(p); await clear(); await p.evaluate(() => document.getElementById("myo-save").click()); await p.waitForTimeout(150);
    const r = await row(p); assert.equal(r.ok, true, "a saved set stays saved"); assert.equal(+r.kg, 5); assert.ok(await p.locator(".myo-tb").count());
  });

  await tc("history edit: a set cleared and re-entered half way is saved with its rounds when the edit is finished", async ({ p }) => {
    const r = await p.evaluate(() => { PROGS.tmyo = { name: "T", loc: "gym", ex: [{ id: "db-lat-raise", n: "Dumbbell Lateral Raise", z: "🏋️", s: 1, r: "9-12", method: "myo_reps", myo: { first: 40, reps: 3, max: 5, rest: 20 } }] };
      logs = [{ date: "2026-01-01", prog: "tmyo", pn: "T", loc: "gym", ex: { "db-lat-raise": [{ kg: 5, reps: 12 }] } }]; save("gymlog", logs); openHistoryEdit(logs[0]);
      const x = draft.ex["db-lat-raise"][0]; x.ok = false; x.live = { sid: 1, u: "kg", kg: 6, R: [11, 3], ph: "mini", stop: "", q: { lo: 9, hi: 12, t: 3, m: 5 } }; return commitDraft("2026-01-01", "tmyo").ex; });
    assert.deepEqual(r, { "db-lat-raise": [{ kg: 6, reps: 14, mini: [11, 3], myo: { lo: 9, hi: 12, t: 3, m: 5, end: "miss" } }] });
  });

  // a past workout with a Myo-Reps set and a straight one, open for editing; the Myo-Reps row gets `live` and is no longer ticked
  const histHalf = (p, live, kg = 5) => p.evaluate(([live, kg]) => { PROGS.tmyo = { name: "T", loc: "gym", ex: [{ id: "db-lat-raise", n: "Dumbbell Lateral Raise", z: "🏋️", s: 1, r: "9-12", method: "myo_reps", myo: { first: 40, reps: 3, max: 5, rest: 20 } }, { id: "squat", n: "Squat", z: "🏋️", s: 1, r: "5" }] };
    logs = [{ date: "2026-01-01", prog: "tmyo", pn: "T", loc: "gym", ex: { "db-lat-raise": [{ kg, reps: 18, mini: [12, 3, 3], myo: { lo: 9, hi: 12, t: 3, m: 5, end: "miss" } }], squat: [{ kg: 60, reps: 5 }] } }]; save("gymlog", logs); openHistoryEdit(logs[0]);
    const x = draft.ex["db-lat-raise"][0]; x.ok = false; delete x.mini; delete x.myo; x.live = { sid: 1, man: 1, ask: 0, u: "kg", kg: 6, R: [11, 3], ph: "done", stop: "", q: { lo: 9, hi: 12, t: 3, m: 5 }, ...live }; save("gymdraft", draft); renderEx(); }, [live, kg]);

  await tc("history edit: a half-done set whose weight was cleared refuses the save (another set is ticked); an imported row that never had a weight is saved", async ({ p }) => {
    await histHalf(p, { kg: "" });
    const r = await p.evaluate(() => { const a = JSON.stringify(draft), l = JSON.stringify(load("gymlog", [])); return [commitDraft("2026-01-01", "tmyo"), JSON.stringify(draft) === a, JSON.stringify(load("gymlog", [])) === l]; });
    assert.deepEqual(r, [false, true, true]);
    await p.evaluate(() => cancelProg()); await histHalf(p, { kg: "" }, null);
    assert.deepEqual(await p.evaluate(() => commitDraft("2026-01-01", "tmyo").ex), { "db-lat-raise": [{ kg: null, reps: 14, mini: [11, 3], myo: { lo: 9, hi: 12, t: 3, m: 5, end: "miss" } }], squat: [{ kg: 60, reps: 5 }] });
  });

  await tc("a cleared weight on a half-done set also refuses the save of today's workout when the exercise needs one", async ({ p }) => {
    await begin(p); const r = await p.evaluate(() => { draft.ex.squat[0] = { kg: 60, reps: "5", ok: true }; draft.ex["db-lat-raise"][0] = { kg: 5, reps: "", ok: false, live: { sid: 1, man: 1, ask: 0, u: "kg", kg: "", R: [12, 3], ph: "done", stop: "", q: { lo: 9, hi: 12, t: 3, m: 5 } } };
      save("gymdraft", draft); const a = JSON.stringify(draft); return [commitDraft(TODAY, "tmyo"), JSON.stringify(draft) === a]; });
    assert.deepEqual(r, [false, true]);
  });

  await tc("history edit: Replace moves a half-done set to the new exercise, where it can be resumed and saved", async ({ p }) => {
    await histHalf(p, {}); await p.evaluate(() => goEx(0)); await p.click("#exs .pg-on .wl-rep"); await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    const id = await p.evaluate(() => document.querySelector("#gen-sheet .rp-opt").dataset.rp); await p.click("#gen-sheet .rp-opt"); await p.waitForTimeout(250);
    const r = await p.evaluate(id => [draft.ex[id][0].live.R, !!draft.ex["db-lat-raise"], isMyo(sessEx()[0])], id); assert.deepEqual(r, [[11, 3], false, true]);
    await p.click(".myo-live"); await p.waitForSelector(".myo-tb"); await p.evaluate(() => closeGen());
    assert.deepEqual(await p.evaluate(id => commitDraft("2026-01-01", "tmyo").ex[id], id), [{ kg: 6, reps: 14, mini: [11, 3], myo: { lo: 9, hi: 12, t: 3, m: 5, end: "miss" } }]);
  });

  await tc("history edit: a draft from an older version keeps its half-done set and its method; the list of changes shows it", async ({ p }) => {
    await histHalf(p, {}); await p.evaluate(() => { delete draft.historyVersion; openHistoryEdit(logs[0]); }); await p.waitForSelector("[data-resume-edit]");
    assert.match(await p.textContent("#gen-body"), /6 kg × 14/); await p.click("[data-resume-edit]"); await p.waitForTimeout(200);
    assert.deepEqual((await row(p)).live.R, [11, 3]); assert.equal(await p.evaluate(() => isMyo(sessEx()[0])), true);
    assert.deepEqual(await p.evaluate(() => commitDraft("2026-01-01", "tmyo").ex["db-lat-raise"][0].mini), [11, 3]);
  });

  await tc("'Tick all' leaves a half-done set as it is", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-start"); await mini(p, 3); await p.evaluate(() => { closeGen(); document.querySelector("#exs>.ex [data-add]").click(); });
    const all = p.locator("#exs>.ex.pg-on [data-all]");   // hidden on the card today; the handler still must not touch the set
    await all.evaluate(b => b.click());
    const r = await p.evaluate(() => draft.ex["db-lat-raise"]); assert.equal(r[0].ok, false); assert.deepEqual(r[0].live.R, [12, 3]); assert.equal(r[0].reps, ""); assert.equal(r[1].ok, true);
  });

  await tc("imported text: numbers clamped and ordered, near misses read, markup shown as text, the same exercise twice is named", async ({ p }) => {
    const r = await p.evaluate(() => [{ reps: "MYO 500" }, { reps: "MYO 12-9" }, { reps: "10-15 + 4x3", method: "myo_reps" }, { reps: "MYO 9-12 + 3x5 each side" }, { reps: "myo-reps" }, { reps: "8-12" }, { reps: "30 sec/side" }, { reps: "Myofascial 5" }].map(x => { const m = readMyo(x); return m && [m.r, m.myo.reps, m.myo.max]; }));
    assert.deepEqual(r, [["99", 3, 5], ["9-12", 3, 5], ["10-15", 4, 3], ["9-12", 3, 5], ["9-12", 3, 5], null, null, null]);
    const d = await p.evaluate(() => { const d = aiParse(JSON.stringify({ programs: [{ name: "D", place: "gym", exercises: [{ name: "Squat", sets: 3, reps: "<svg onload=t()>" }, { name: "squat", sets: 1, reps: "MYO 9-12" }] }] })); aiApply(d, false, false); const k = Object.keys(PROGS).find(q => PROGS[q].name === "D"); startPlanItem(k, true); return [d.items[0].ex.length, d.items[0].dup, aiPreview(d).includes("aj-err")]; });
    assert.deepEqual(d, [1, ["squat"], true]); await p.waitForTimeout(300); assert.equal(await p.locator("#exs svg[onload]").count(), 0);
  });

  await tc("program sheet: the method cannot be switched while that exercise has sets done", async ({ p }) => {
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-start"); await p.evaluate(() => closeGen());
    await p.evaluate(() => { document.getElementById("wo-back").click(); setDayMode("train"); }); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('[data-twcard="tmyo"]').click()); await p.waitForTimeout(200);
    await p.evaluate(() => { document.querySelector('#gen-body [data-twtab="ex"]')?.click(); document.querySelector("#gen-body [data-etog]").click(); }); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('#gen-body [data-meth="straight"]').click()); await p.waitForTimeout(150);
    assert.equal(await p.evaluate(() => PROGS.tmyo.ex[0].method), "myo_reps"); assert.equal((await row(p)).live.R.length, 1);
  });

  /* ---------- import → plan ---------- */
  const week = (o = {}) => ({ type: "weightgram.programs", version: 1, ...o, programs: [["C-Sun", "gym", [0]], ["A-Mon", "gym", [1]], ["B-Tue", "condo", [2]]].map(([name, place, days]) => ({ name, place, days, exercises: [{ name: "Squat", sets: 3, reps: "5" }] })) });
  const imp = async (p, j, clicks = []) => { await p.evaluate(() => openAICoach("prog")); await p.locator("#gen-body .aj-in").fill(JSON.stringify(j)); await p.waitForTimeout(150); for (const c of clicks) await p.click(`#gen-body ${c}`); await p.click("#gen-body [data-ajok]"); await p.waitForTimeout(150); };

  await tc("import makes the programs the plan in use: Mon first, Sun last; the old plan stays; again = no copy; Undo brings all back", async ({ p }) => {
    await p.evaluate(() => { SCHED = { active: "p", plans: [{ id: "p", name: "Old", n: 1, slots: ["Push A"] }] }; save("sched", SCHED); });
    const before = await p.evaluate(() => JSON.stringify([PROGS, SCHED]));
    await imp(p, week());
    const s = () => p.evaluate(() => ({ n: SCHED.plans.length, act: SCHED.plans.find(q => q.id === SCHED.active), next: PROGS[schedNext()].name }));
    let r = await s(); assert.equal(r.n, 2); assert.deepEqual(r.act.slots, ["A-Mon", "B-Tue", "C-Sun"]); assert.equal(r.act.n, 3); assert.equal(r.next, "A-Mon");
    await p.click("#undo-bar [data-undo]"); await p.waitForTimeout(150); assert.equal(await p.evaluate(() => JSON.stringify([PROGS, SCHED])), before);
    await imp(p, week()); await imp(p, week()); r = await s(); assert.equal(r.n, 2, "the same week again updates its plan");
    await imp(p, week({ plan_name: "Hybrid" })); r = await s(); assert.equal(r.act.name, "Hybrid"); assert.equal(r.n, 3);
    const w2 = week({ plan_name: "Hybrid" }); w2.programs.pop(); await imp(p, w2); r = await s(); assert.equal(r.act.name, "Hybrid 2", "same name, other programs: the old plan is not written over"); assert.equal(r.n, 4);
    await imp(p, week({ plan_name: "Hybrid" })); r = await s(); assert.equal(r.act.name, "Hybrid"); assert.equal(r.n, 4);
    await imp(p, week(), ['[data-mk="0"]']); r = await s(); assert.equal(r.act.name, "Hybrid"); assert.equal(r.n, 4);
  });

  await tc("import: one slot per name, over 7 is listed; same name + place gets a number; unknown place never replaces; a workout with sets done blocks it", async ({ p }) => {
    const P = (name, days = [], place = "gym") => ({ name, place, days, exercises: [{ name: "Squat", sets: 3, reps: "5" }] });
    const pl = await p.evaluate(a => aiPlan(aiParse(JSON.stringify({ programs: a })).items), [P("Up (A)", [1]), P("Up (B)", [2]), P("Z", [3]), P("Z", [3], "condo"), ...[4, 5, 6, 0].map(d => P("D" + d, [d])), P("N1"), P("N2")]);
    assert.deepEqual(pl, { slots: ["Up (A)", "Z", "D4", "D5", "D6", "D0", "N1"], out: ["Up (B)", "N2"] });
    await imp(p, { programs: [P("Same", [1])] }); await imp(p, { programs: [P("Same", [1])] }, ['[data-upd="0"]']);
    assert.deepEqual(await p.evaluate(() => Object.values(PROGS).map(q => q.name).filter(n => /^Same/.test(n))), ["Same", "Same 2"]);
    const m = await p.evaluate(a => { const d = aiParse(JSON.stringify({ programs: a })); return [aiMatches(d.items), d.items.map(x => x.badPlace)]; }, [P("Same", [1], "nowhere"), P("Same", [1], "GYM")]);
    assert.equal(m[0][0], null); assert.ok(m[0][1]); assert.deepEqual(m[1], ["nowhere", undefined]);
    // X and X-MYO in one import: the exact name wins
    const x = await p.evaluate(a => aiMatches(aiParse(JSON.stringify({ programs: a })).items).map(k => k && PROGS[k].name), [P("Same-MYO"), P("Same")]); assert.deepEqual(x, [null, "Same"]);
    await begin(p); await setKg(p, 5); await openSet(p); await p.click("#myo-all"); await p.click("#myo-save"); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(a => aiApply(aiParse(JSON.stringify({ programs: a })), true, false), [P("T")]), false); assert.equal(await p.evaluate(() => PROGS.tmyo.ex.length), 2); assert.equal((await row(p)).ok, true);
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
  console.log("PASS");
})();
