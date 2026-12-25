// The easy first workouts and the rest-day advice (public/js/easy-start.js, mock tab 96). Run: node tests/easy-start.cjs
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
  const home = p => p.evaluate(() => { const c = document.querySelector("#v-home .ez-home"); return c ? { kind: c.dataset.kind, h: c.querySelector("h2").textContent, li: [...c.querySelectorAll("li")].map(x => x.textContent), top: c.querySelector("small").textContent, gs: !!document.querySelector(".gs-card") } : { gs: !!document.querySelector(".gs-card") }; });
  const go = async p => { await p.click('#v-home [data-ez="go"]'); await p.waitForFunction(() => picked && document.querySelector("#exs>.ex.pg-on .mk-h")); };
  // one set through the real sheet
  const set = async (p, id, i, feel) => { await p.evaluate(([id, i]) => { stopRest && stopRest(); const k = sessEx().findIndex(e => e.id === id); goEx(k); openRestPause(document.querySelectorAll("#exs>.ex")[k], sessEx()[k], i); }, [id, i]);
    await p.waitForSelector("#rps-save"); if (feel) await p.evaluate(f => document.querySelector(`[data-feel="${f}"]`).click(), feel); await p.evaluate(() => document.getElementById("rps-save").click()); };
  const easyLog = (date, n, ex) => ({ date, prog: "free", pn: "แบบง่าย ครั้งที่ " + n, easy: 1, ex, names: {} });
  const L1 = easyLog("2026-11-26", 1, { "leg-press": [{ kg: 40, reps: 10, feel: "easy" }, { kg: 45, reps: 10, feel: "easy" }], "chest-press": [{ kg: 15, reps: 10, feel: "hard" }, { kg: 2.5, reps: 10, feel: "hard" }], "seated-cable-row": [{ kg: 15, reps: 10 }] });
  const L2 = easyLog("2026-11-28", 2, { "lat-pulldown": [{ kg: 15, reps: 10, feel: "ok" }] });

  tc("first workout: 3 machine moves, the man's start weights, instead of the Getting started list", {}, async p => {
    const h = await home(p); assert.equal(h.kind, "easy"); assert.equal(h.h, "3 ท่า ประมาณ 15 นาที"); assert.equal(h.gs, false); assert.match(h.top, /ครั้งที่ 1 จาก 3/);
    assert.deepEqual(h.li, ["ดันขาLeg Press · 40 kg", "ดันอกChest Press Machine · 15 kg", "ดึงหลังSeated Cable Row · 15 kg"]);
  });
  for (const [who, prof] of [["a woman", { sex: "f" }], ["a man of 60", { age: 60 }], ["a man of 49 kg", { w: 49 }], ["a boy of 17", { age: 17 }], ["a skipped profile", { est: 1 }]])
    tc(`light start weights: ${who}`, { prof: { ...MAN, ...prof } }, async p => assert.deepEqual((await home(p)).li.map(x => x.match(/[\d.]+ kg/)[0]), ["20 kg", "5 kg", "10 kg"]));
  tc("home with dumbbells, and bodyweight only: their own three moves", { places: ["home"] }, async p => {
    assert.deepEqual((await home(p)).li.map(x => x.match(/· (.*)/)[1]), ["6 kg", "7 kg", "7 kg"]);
    await p.evaluate(() => { LOCS.forEach(l => { l.eq = ["body"]; }); renderAll(); }); assert.deepEqual((await home(p)).li.map(x => x.match(/· (.*)/)[1]), ["10 ครั้ง", "10 ครั้ง", "10 ครั้ง"]);
    await go(p); await set(p, "bw-squat", 0, "hard"); assert.deepEqual(await p.evaluate(() => draft.ex["bw-squat"].map(r => String(r.reps))), ["10", "8"], "bodyweight: the reps move");
    assert.equal(await p.evaluate(() => !!document.querySelector('#exs .how-btn[data-how="knee-pushup"]')), true, "every easy move has its how-to");
  });
  tc("only an outdoor place: no easy card, the old list stays", { places: ["cardio"] }, async p => { const h = await home(p); assert.equal(h.kind, undefined); assert.equal(h.gs, true); });
  tc("second and third: 4 and 5 moves, weights carry on from the last easy set and how it felt", { logs: [L1] }, async p => {
    const h = await home(p); assert.equal(h.h, "4 ท่า ประมาณ 20 นาที"); assert.deepEqual(h.li.map(x => x.match(/[\d.]+ kg/)[0]), ["50 kg", "2.5 kg", "15 kg", "10 kg"], "never under one step");
    await p.evaluate(l => { logs.push(l); save("gymlog", logs); renderAll(); }, L2); assert.equal((await home(p)).h, "5 ท่า ประมาณ 25 นาที");
    await p.evaluate(() => { logs.push({ date: "2026-11-24", prog: "x", ex: { a: [{ kg: 1, reps: 1 }] } }); renderAll(); }); assert.notEqual((await home(p)).kind, "easy", "the full program from the fourth");
  });
  tc("a session: feel moves the next set, saved with its name, the plan and its queue stay", {}, async p => {
    const before = await p.evaluate(() => [JSON.stringify(Object.keys(PROGS).filter(k => k !== "free").map(k => PROGS[k])), planList().filter(k => k !== "free").join()]);
    await go(p); assert.equal(await p.evaluate(() => document.querySelector("#exs>.ex.pg-on .mk-t b").textContent), "ดันขา · Leg Press");
    await p.evaluate(() => openRestPause(document.querySelector("#exs>.ex.pg-on"), sessEx()[0], 0));
    const s = await p.evaluate(() => { const b = document.getElementById("gen-body"); return { t: b.querySelector(".ez-why").textContent, add: !!b.querySelector("#rps-add"), wu: !!b.querySelector(".r5-wu"), n: b.querySelectorAll("[data-feel]").length }; });
    assert.match(s.t, /นับเฉพาะแผ่นน้ำหนัก.*ให้หยุดทันที/); assert.deepEqual([s.add, s.wu, s.n], [false, false, 3]);
    await p.click('[data-feel="easy"]'); await p.click(".rps-in:not(.rps-kgv) + .rps-pm"); assert.equal(await p.getAttribute('[data-feel="easy"]', "aria-pressed"), "true", "still chosen after the reps changed"); await p.click("#rps-save");
    assert.deepEqual(await p.evaluate(() => draft.ex["leg-press"].map(r => +r.kg)), [40, 45]);
    await set(p, "leg-press", 1, "hard"); await set(p, "chest-press", 0, "hard"); assert.deepEqual(await p.evaluate(() => draft.ex["chest-press"].map(r => +r.kg)), [15, 12.5]);
    await p.evaluate(() => { stopRest(); openRestPause(document.querySelectorAll("#exs>.ex")[0], sessEx()[0], 1); document.getElementById("rps-clear").click(); }); assert.deepEqual(await p.evaluate(() => [draft.ex["leg-press"][1].ok, draft.ex["leg-press"][1].feel]), [false, undefined], "a cleared set forgets how it felt"); await set(p, "leg-press", 1, "hard");
    await set(p, "seated-cable-row", 0); assert.deepEqual(await p.evaluate(() => draft.ex["seated-cable-row"].map(r => +r.kg)), [15, 15], "nothing pressed: nothing moves");
    // closing the app in the middle keeps it running, under its name
    await p.reload(); await p.waitForFunction(() => typeof gsRefresh === "function"); await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "home"; renderAll(); });
    assert.match(await p.evaluate(() => document.querySelector("[data-resume]").textContent), /แบบง่าย ครั้งที่ 1/); assert.equal((await home(p)).kind, undefined, "no second start while one runs");
    assert.equal(await p.evaluate(() => { location.hash = "home"; renderAll(); return !!document.querySelector(".gs-card"); }), false, "no list that points at the full program meanwhile");
    assert.match(await p.evaluate(() => { openSwitchAsk(planList()[0]); const x = document.querySelector("#gen-sheet").textContent; closeGen(); return x; }), /แบบง่าย ครั้งที่ 1 ยังเล่นค้างอยู่/, "starting the full program asks, by the right name");
    const l = await p.evaluate(() => { doSave(); return logs[logs.length - 1]; });
    assert.equal(l.pn, "แบบง่าย ครั้งที่ 1"); assert.equal(l.easy, 1); assert.equal(l.ex["leg-press"][1].feel, "hard"); assert.equal(l.ex["leg-press"][0].reps, 11);
    const after = await p.evaluate(() => [JSON.stringify(Object.keys(PROGS).filter(k => k !== "free").map(k => PROGS[k])), planList().filter(k => k !== "free").join()]); assert.deepEqual(after, before);
    assert.equal((await home(p)).kind, undefined, "one a day");
    // editing it later keeps the mark, the name and what was felt
    const e = await p.evaluate(() => { const l = logs[logs.length - 1]; draft = historyDraft(l); const r = editedHistoryRecord(l, draft); return [r.easy, r.pn, r.ex["leg-press"][1].feel, logName(r), draft.pn]; });
    assert.deepEqual(e, [1, "แบบง่าย ครั้งที่ 1", "hard", "แบบง่าย ครั้งที่ 1", "แบบง่าย ครั้งที่ 1"]);
  });
  tc("in lb: whole plates, the same weights", {}, async p => {
    const v = await p.evaluate(() => { EXLIB.push({ id: "leg-press", n: "Leg Press", z: "🔩", u: "lb" }); EXLIB = EXLIB.filter((x, i, a) => x.id !== "leg-press" || x.u || !a.some(y => y.id === x.id && y.u)); renderHome(); return document.querySelector(".ez-home li b").textContent; });
    assert.equal(v, "90 lb"); await go(p); await set(p, "leg-press", 0, "hard"); assert.deepEqual(await p.evaluate(() => draft.ex["leg-press"].map(r => toDisp(r.kg, "lb"))), [90, 80]);
  });
  tc("\"I've trained before\": the full program at once, and for good", {}, async p => {
    await p.click('#v-home [data-ez="off"]'); await p.waitForFunction(() => picked); const s = await p.evaluate(() => [draft.easy, sessEx().length, PROFILE.easyOff, JSON.parse(localStorage.getItem("profile")).easyOff]);
    assert.deepEqual([s[0], s[2], s[3]], [undefined, 1, 1]); assert.ok(s[1] > 3); await p.evaluate(() => { cancelProg(); location.hash = "home"; renderAll(); }); const h = await home(p); assert.equal(h.kind, undefined); assert.equal(h.gs, true);
  });
  tc("switches off: the app as it was", { feats: "" }, async p => { const h = await home(p); assert.equal(h.kind, undefined); assert.equal(h.gs, true); assert.equal(await p.evaluate(() => (setDayMode("rest"), renderAll(), document.querySelectorAll(".ez").length)), 0); });
  tc("setup → Start my first workout opens the easy one", { setup: false }, async p => { await p.fill('#onb [data-p="age"]', "28"); await p.fill('#onb [data-p="h"]', "172"); await p.fill('#onb [data-p="w"]', "68");
    for (let i = 0; i < 3; i++) await p.click('#onb [data-onb="next"]'); await p.click('#onb [data-onb="go"]'); await p.waitForFunction(() => picked); assert.equal(await p.evaluate(() => draft.easy), 1); });

  // three full workouts, the last one yesterday
  const trained = p => p.evaluate(() => { const ks = Object.keys(PROGS).filter(k => PROGS[k].ex.length), mk = (date, k) => ({ date, prog: k, pn: PROGS[k].name, loc: PROGS[k].loc, names: {}, at: new Date(date + "T18:00:00").getTime(), ex: Object.fromEntries(PROGS[k].ex.map(e => [e.id, [1, 2, 3].map(() => ({ kg: 40, reps: 8 }))])) });
    logs = [mk("2026-11-24", ks[0]), mk("2026-11-26", ks[1]), mk("2026-11-28", ks[2]), mk("2026-11-29", ks[0])]; save("gymlog", logs); dayPlan = { date: TODAY, add: [], del: [] }; applyRotation(); renderAll(); return ks.map(k => PROGS[k].name); });
  tc("trained yesterday, most muscles tired: rest, with the next workout; Rest today sticks", {}, async p => {
    const n = await trained(p), h = await home(p); assert.equal(h.kind, "rest"); assert.equal(h.h, "แนะนำให้พัก"); assert.ok(h.li[1].includes("พรุ่งนี้ วันอังคาร · " + n[1]), h.li[1]);
    await p.click('[data-ez="rest"]'); const r = await home(p); assert.equal(r.h, "วันพัก"); assert.equal(await p.evaluate(() => dayMode()), "rest"); await p.reload(); await p.waitForFunction(() => typeof gsRefresh === "function"); assert.equal((await home(p)).h, "วันพัก");
  });
  tc("not trained yesterday: no rest card", {}, async p => { await trained(p); await p.evaluate(() => { logs.pop(); renderAll(); }); assert.equal((await home(p)).kind, undefined); });
  tc("light version: 2 sets, about 10% less, the queue does not move, the next real one ignores it", {}, async p => {
    const n = await trained(p); await p.click('[data-ez="light"]'); await p.waitForFunction(() => picked);
    const s = await p.evaluate(() => ({ pn: draft.pn, sets: Object.values(draft.ex).map(r => r.length), kg: Object.values(draft.ex).flat().map(r => +r.kg), up: document.querySelectorAll("#exs .r5-up,#exs .r5-wait,#exs .up").length, st: [...document.querySelectorAll("#exs>.ex")].length }));
    assert.equal(s.pn, "แบบเบา · " + n[1]); assert.ok(s.sets.every(x => x === 2)); assert.ok(s.kg.every(x => x === 35), s.kg.join()); assert.equal(s.up, 0);
    const id = await p.evaluate(() => sessEx()[0].id); await set(p, id, 0); const a = await p.evaluate(id => { doSave(); DAY = TODAY; const l = logs[logs.length - 1]; return [l.light, l.pn, PROGS[schedNextOr()].name, lastFor(id).sets[0].kg]; function schedNextOr() { return planList().find(k => PROGS[k].ex.length && !planItemDone(k)); } }, id);
    assert.deepEqual(a, [1, "แบบเบา · " + n[1], n[1], 40]);
  });

  const work = async () => { for (let j; (j = jobs.shift());) await j(); }; await Promise.all([work(), work(), work()]);   // three pages at a time
  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
  console.log("easy-start: all passed");
})();
