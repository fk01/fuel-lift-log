// Full review round 2 (mock tab 84, items A1–A14). Run: node tests/review6.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", gif: "image/gif", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const TH = /[\u0E00-\u0E7F]/;
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const fresh = async (start) => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: "block" }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message)); p.setDefaultTimeout(5000);
    // Wednesday 18 Nov 2026, 10:00: "last week" and "this week" stay put
    await p.addInitScript(() => { const T0 = new Date(sessionStorage.getItem("t0") || "2026-11-18T10:00:00").getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "th"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof howSteps === "function" && CAT, null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; });
    if (start) { await p.evaluate(() => { location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); }); await p.waitForTimeout(800); }
    return { p, ctx, errs };
  };
  const tc = async (name, start, fn) => { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; const w = await fresh(start); try { await fn(w.p); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", (process.env.FULL ? e.stack : e.message.split("\n")[0])); } finally { await w.ctx.close(); } };
  const addLog = (p, date, ex, dur) => p.evaluate(([date, ex, dur]) => { logs.push({ date, prog: "push", loc: "gym", pn: PROGS.push.name, ex, dur }); logs.sort((a, c) => a.date.localeCompare(c.date)); save("gymlog", logs); renderAll(); }, [date, ex, dur]);

  await tc("A1 time + Finish stay on screen; all sets done → big Finish, right count, no rest screen", true, async p => {
    const top = () => p.evaluate(() => document.querySelector("#wo-top .wt-fin").getBoundingClientRect().top);
    assert.ok(await top() >= 0, "visible right after start");
    await p.evaluate(() => { document.querySelector(".wrap").scrollTop = 400; }); await p.waitForTimeout(200);
    const t1 = await top(); assert.ok(t1 >= 0 && t1 < 60, "visible after scrolling: " + t1);
    assert.equal(await p.locator("#wl-fin").count(), 0, "no big button before the end");
    const n = await p.evaluate(() => { const ex = sessEx(); ex.forEach(e => { draft.ex[e.id] = Array.from({ length: e.s }, () => ({ kg: 20, reps: 8, ok: true })); }); draft.ex[ex[ex.length - 1].id].slice(-1)[0].ok = false; save("gymdraft", draft); renderEx(); goEx(ex.length - 1); updWoBar(); return ex.length; });
    await p.waitForTimeout(300);
    assert.match(await p.locator(".wl-head small").innerText(), new RegExp(`${n - 1}/${n}`));
    await p.click("#exs .pg-on .st-num:not(.done)"); await p.click("#rps-save"); await p.waitForTimeout(600);
    assert.match(await p.locator(".wl-head small").innerText(), new RegExp(`${n}/${n}`), "the last set counts at once");
    assert.equal((await p.locator("#wt-pos").textContent()).replace(/[·\s]/g, ""), `${n}/${n}`, "same number in the top bar");
    assert.equal(await p.evaluate(() => document.getElementById("rest").hidden), true, "nothing left to rest for");
    const h = await p.locator("#wl-fin button").boundingBox(); assert.ok(h.height >= 48 && h.width > 200, "big button");
    await p.click("#wl-fin button"); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => logs.some(l => l.date === TODAY && l.prog === "push")), true, "saved");
  });

  await tc("A2 ⇄ sheet: best matches on top (doable here, not in this workout); search matches word starts", true, async p => {
    await p.click("#exs .pg-on .wl-rep"); await p.waitForTimeout(400);
    assert.match(await p.locator(".rp-list .rp-h").first().innerText(), /แนะนำ/);
    const r = await p.evaluate(() => { const have = new Set(sessEx().map(x => x.id)); return [...document.querySelectorAll(".rp-list .rp-h ~ [data-rp]")].slice(0, 4).map(x => x.dataset.rp).map(id => { const x = EXLIB.find(z => z.id === id) || CAT.find(z => z.id === id); return { n: x.n, here: canDo(x), dup: have.has(id) }; }); });
    assert.ok(r.length === 4 && r.every(x => x.here && !x.dup), JSON.stringify(r));
    await p.fill(".rp-q", "row"); await p.waitForTimeout(500);
    const names = await p.evaluate(() => [...document.querySelectorAll(".rp-list [data-rp] b")].map(x => x.textContent));
    assert.ok(names.length > 5 && names.every(n => /\brow/i.test(n)), "no 'Throw' / 'Narrow': " + names.filter(n => !/\brow/i.test(n)));
    await p.fill(".rp-q", ""); await p.waitForTimeout(300); await p.locator(".rp-list [data-rp]").first().click(); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => sessEx()[0].id !== "chest-press" && Object.keys(draft.swap.map).length === 1), true, "swapped for today");
  });

  await tc("A3 run: nothing is saved until distance and time are both in; the sheet says what is missing", false, async p => {
    await p.evaluate(() => openRun()); await p.click("#run-save");
    assert.match(await p.locator("#run-need").innerText(), /ระยะและเวลา/);
    await p.evaluate(() => { const k = document.getElementById("run-km"); k.value = "5"; k.dispatchEvent(new Event("input", { bubbles: true })); });
    await p.click("#run-save"); assert.match(await p.locator("#run-need").innerText(), /ขาดเวลา/);
    assert.deepEqual(await p.evaluate(() => [!!fs().tags.run, document.getElementById("run-modal").hidden]), [false, false], "still open, nothing stored");
    await p.evaluate(() => { const k = document.getElementById("run-time"); k.value = "30:00"; k.dispatchEvent(new Event("change", { bubbles: true })); });
    assert.equal(await p.locator("#run-need").isHidden(), true);
    await p.click("#run-save"); assert.deepEqual(await p.evaluate(() => fs().tags.runData), { km: 5, sec: 1800 });
  });

  await tc("A4 how-to: every starter / default exercise has Thai steps in Thai and English ones in English", false, async p => {
    const r = await p.evaluate(() => { const ids = new Map(); Object.values(MOVES).forEach(v => Object.values(v).forEach(m => ids.set(m[0], m[1]))); Object.values(DEFAULT_PROGS).forEach(q => q.ex.forEach(e => ids.set(e.id, e.n)));
      const go = l => { lang = l; return [...ids].map(([id, n]) => { openHowTo(id, n); const s = [...document.querySelectorAll("#gen-body .how-steps li")].map(x => x.textContent); closeGen(); return [id, s]; }); }; const th = go("th"), en = go("en"); lang = "th"; return { th, en }; });
    r.th.forEach(([id, s]) => assert.ok(s.length >= 3 && s.every(x => /[\u0E00-\u0E7F]/.test(x)), "th " + id));
    r.en.forEach(([id, s]) => assert.ok(s.length >= 3 && !s.some(x => /[\u0E00-\u0E7F]/.test(x)), "en " + id));
  });

  await tc("A5 a plan with only targets shows ~Thai dishes; Change offers them; a meal is named as a dish", false, async p => {
    await p.evaluate(() => { MP = { meals: buildMeals(4, 2000, 100), run: EXTRAS_DEF.run, bad: EXTRAS_DEF.bad, k: 2000, p: 100 }; mpApply(); save("mealplan", MP); location.hash = "food"; renderFood(); });
    await p.waitForTimeout(400);
    assert.equal(await p.locator(".en-hero .en-idea span").count(), 3); assert.match(await p.locator(".en-hero .en-idea").innerText(), /~\d+ kcal/);
    await p.click(".en-hero .en-chg"); assert.equal(await p.locator("#gen-body [data-sw^=i]").count(), 5);
    const name = await p.locator("#gen-body [data-sw=i0] b").innerText(); await p.click("#gen-body [data-sw=i0]"); await p.click("#gen-body [data-sw-save]"); await p.waitForTimeout(300);
    assert.ok((await p.locator(".en-hero").innerText()).includes(name), "the picked dish is today's meal");
    assert.equal(await p.evaluate(() => dishName(MEALS_DEF.find(m => m.id === "m2"))), "ข้าวกล้อง + เนื้อวัว + ไข่ต้ม");
  });

  await tc("A6 + A11 flame opens the history; nothing this week = last week's days, never ↓100%", false, async p => {
    await addLog(p, "2026-11-10", { "chest-press": [{ kg: 40, reps: 8 }] }); await addLog(p, "2026-11-14", { "chest-press": [{ kg: 40, reps: 8 }] });
    await p.evaluate(() => { location.hash = "home"; }); await p.waitForTimeout(300); await p.click(".hq-flame"); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => location.hash), "#stats");
    const t = await p.locator("#sessions .r5-wk").innerText(); assert.match(t, /สัปดาห์ก่อนเล่น 2 วัน/); assert.doesNotMatch(t, /%|↓/);
  });

  await tc("A7 a past day shows what was done, and 'log a missed workout' instead of Start", false, async p => {
    await p.evaluate(() => { location.hash = "home"; DAY = "2026-11-17"; renderAll(); }); await p.waitForTimeout(300);
    assert.equal(await p.locator(".hq-quest .hqq-go").count(), 0, "no Start on a past day"); assert.match(await p.locator(".hqq-train").innerText(), /ไม่ได้ออกกำลัง/);
    await p.click("[data-hqback]"); await p.click('#gen-body [data-bk="push"]'); await p.waitForTimeout(300);
    assert.equal(await p.locator("[data-bfdate]").inputValue(), "2026-11-17");
    await p.click("[data-bfback]"); assert.equal(await p.locator("#gen-sheet").isHidden(), true, "Cancel closes");
    await addLog(p, "2026-11-17", { "chest-press": [{ kg: 40, reps: 8 }, { kg: 40, reps: 8 }] }, 1800); await p.waitForTimeout(300);
    assert.match(await p.locator(".hqq-train").innerText(), /2 เซ็ต · 640 kg · 30 นาที/);
  });

  await tc("A8 16px inside meal rows and the BMI box; program sheet full width", false, async p => {
    await p.evaluate(() => { location.hash = "food"; }); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => { const r = document.querySelector(".en-row"); return Math.round(r.querySelector(".en-t").getBoundingClientRect().left - r.getBoundingClientRect().left); }), 16);
    assert.ok(await p.evaluate(() => { pmOnly = null; renderPM(); document.getElementById("pm-modal").hidden = false; return document.querySelector("#pm-modal .modal-in").getBoundingClientRect().width; }) > 370);
  });

  await tc("A9 Today: resume a running workout; after it, a summary with log + share", true, async p => {
    await p.evaluate(() => { location.hash = "home"; }); await p.waitForTimeout(400);
    assert.match(await p.locator(".vk-res").innerText(), /เล่นต่อ/); assert.equal(await p.locator("[data-vk-start]").count(), 0, "no second Start");
    await p.click(".vk-res"); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => location.hash + document.getElementById("wo-top").hidden), "#gymfalse");
    await p.evaluate(() => cancelProg()); await addLog(p, "2026-11-18", { "chest-press": [{ kg: 40, reps: 8 }] }, 600); await p.evaluate(() => { location.hash = "home"; }); await p.waitForTimeout(400);
    assert.match(await p.locator(".vk-sum").innerText(), /วันนี้เล่นแล้ว[\s\S]*1\s*เซ็ต[\s\S]*320\s*kg[\s\S]*10\s*นาที/);
    await p.click('.vk-sum [data-sum="log"]'); assert.equal(await p.evaluate(() => location.hash), "#stats");
  });

  await tc("A10 history shows rest-pause rounds, and their weights when they differ", false, async p => {
    await addLog(p, "2026-11-17", { "chest-press": [{ kg: 40, reps: 17, mini: [8, 4, 3, 2] }, { kg: 40, reps: 8, mini: [5, 3], miniKg: [40, 35] }] });
    await p.evaluate(() => { location.hash = "stats"; document.querySelector("#sessions details").open = true; });
    const t = await p.locator("#sessions details table").first().innerText(); assert.match(t, /40×8\+4\+3\+2/); assert.match(t, /40×5\+35×3/); assert.doesNotMatch(t, /×17/);
  });

  await tc("A12 first-workout tips: one at a time, Next / Skip, the button's own word", false, async p => {
    await p.evaluate(() => { logs.length = 0; save("gymlog", logs); PROFILE = { name: "A", sex: "f", age: 30, h: 160, w: 55, goal: "keep", act: "mid" }; save("profile", PROFILE); location.hash = "gym"; setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); });
    await p.waitForSelector(".gs-tips"); for (const re of [/แตะเซ็ต/, /แตะเลขเซ็ต/, /กด “จบ”/]) { assert.equal(await p.locator(".gs-bub").count(), 1); const t = await p.locator(".gs-bub").innerText(); assert.match(t, re); assert.doesNotMatch(t, /Finish/); await p.click("[data-gsn]"); }
    assert.equal(await p.locator(".gs-tips").count(), 0);
    const m = await p.evaluate(() => { const b = buildPlan({ places: ["gym"], days: 4, plan: "tpl" }); const all = Object.values(b.progs).filter(q => q.ex.length).map(estMin); openOnboarding(); return [Math.min(...all), Math.max(...all)]; });
    await p.fill('#onb [data-p="age"]', "30"); await p.fill('#onb [data-p="h"]', "160"); await p.fill('#onb [data-p="w"]', "55"); await p.click("#onb .onb-next"); await p.click("#onb .onb-next");
    assert.match(await p.locator("#onb .onb-rot").innerText(), new RegExp(m[0] === m[1] ? `~${m[0]} นาที` : `~${m[0]}–${m[1]} นาที`));
  });

  await tc("A13 Ask AI closes the Eat and Train pages, hidden while a workout runs", false, async p => {
    for (const [h, v, k] of [["food", "v-food", "meal"], ["gym", "v-gym", "prog"]]) { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(400);
      assert.equal(await p.locator(`#${v} [data-aikind]`).count(), 1); const r = await p.evaluate(([v, k]) => { const b = document.querySelector(`#${v}>.ai-slot:last-child [data-aikind="${k}"]`); return b && b.getClientRects().length; }, [v, k]); assert.ok(r, v); }
    await p.evaluate(() => { setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); }); await p.waitForTimeout(500); assert.equal(await p.locator("#v-gym .ai-slot").isHidden(), true);
  });

  await tc("A14 1RM starts from my best set (first round of a rest-pause set); English switches the whole More page at once", false, async p => {
    await addLog(p, "2026-11-10", { "chest-press": [{ kg: 60, reps: 12, mini: [6, 4, 2] }], "incline-db": [{ kg: 22, reps: 8 }] });
    await p.evaluate(() => open1RM()); assert.deepEqual(await p.evaluate(() => [document.getElementById("rm-kg").value, document.getElementById("rm-rp").value]), ["60", "6"]);
    assert.match(await p.locator("#rm-out").innerText(), /72/); await p.click('[data-rmb="1"]'); assert.equal(await p.evaluate(() => document.getElementById("rm-kg").value), "22"); await p.evaluate(() => closeGen());
    await p.evaluate(() => { ME = { id: "u", name: "A", email: "a@example.com", password: true }; PROFILE = { name: "A", sex: "f", age: 30, h: 160, w: 55, goal: "keep" }; renderAcct(); location.hash = "more"; }); await p.waitForTimeout(300);
    await p.click('[data-act="lang"]'); await p.waitForTimeout(400);
    const left = await p.evaluate(() => { const w = document.createTreeWalker(document.getElementById("v-more"), 4), o = []; while (w.nextNode()) { const n = w.currentNode; if (/[\u0E00-\u0E7F]/.test(n.data) && n.parentElement.getClientRects().length) o.push(n.data.trim()); } return o; });
    assert.deepEqual(left, []);
  });

  await tc("English: the new texts have no Thai", true, async p => {
    await p.evaluate(() => { lang = "en"; renderAll(); location.hash = "home"; }); await p.waitForTimeout(300); assert.doesNotMatch(await p.locator(".vk-res").innerText(), TH);
    await p.evaluate(() => { cancelProg(); DAY = "2026-11-17"; renderAll(); location.hash = "home"; }); await p.waitForTimeout(300); assert.doesNotMatch(await p.locator(".hqq-train").innerText(), TH);
    await p.evaluate(() => openRun()); await p.click("#run-save"); assert.doesNotMatch(await p.locator("#run-need").innerText(), TH);
  });

  await tc("A7 backfill on a logged day keeps the untouched sets whole (rounds, their weights) and never ticks what was not done", false, async p => {
    const S = [{ kg: 40, reps: 8, mini: [5, 3], miniKg: [40, 35] }, { kg: 40, reps: 9, mini: [6, 3], rir: 1 }];
    await addLog(p, "2026-11-10", { "incline-db": [{ kg: 20, reps: 8 }] }); await addLog(p, "2026-11-17", { "chest-press": S });
    const open = async () => { await p.evaluate(() => { location.hash = "home"; DAY = "2026-11-17"; renderAll(); }); await p.waitForTimeout(200); await p.click("[data-hqback]"); await p.click('#gen-body [data-bk="push"]'); await p.waitForTimeout(200); };
    const saved = () => p.evaluate(() => logs.find(l => l.date === "2026-11-17").ex);
    await open(); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('[data-bfck][aria-pressed="true"]')].map(x => x.closest("[data-bfe]").dataset.bfe)), ["chest-press"], "only what was logged is ticked");
    await p.click("[data-bfsave]"); assert.deepEqual(await saved(), { "chest-press": S }, "nothing changed, nothing lost");
    await open(); await p.fill('[data-bfe="chest-press"] [data-bfrp="0"]', "10"); await p.click("[data-bfsave]"); assert.deepEqual((await saved())["chest-press"], [{ kg: 40, reps: 10 }, S[1]], "only the edited set is rewritten");
    await open(); await p.fill("[data-bfdate]", "2026-11-10"); await p.waitForTimeout(200);
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('[data-bfck][aria-pressed="true"]')].map(x => x.closest("[data-bfe]").dataset.bfe)), ["incline-db"], "another day starts from its own log");
  });

  await tc("A7 same program at two places = two rows; cardio of a deleted program is still listed", false, async p => {
    await p.evaluate(() => { Object.keys(PROGS).forEach(k => { if (PROGS[k].tag === "run") delete PROGS[k]; }); DAY = "2026-11-17"; food[DAY] = { done: {}, tags: { run: true, runData: { km: 5, sec: 1800 } } }; location.hash = "home"; renderAll(); }); await p.waitForTimeout(300);
    assert.match(await p.locator(".hqq-train").innerText(), /วิ่ง[\s\S]*5 km/); await p.click("[data-hqback]");
    const subs = await p.evaluate(() => [...document.querySelectorAll("[data-bk]")].filter(x => PROGS[x.dataset.bk].name === PROGS.push.name).map(x => x.querySelector("small").textContent)); assert.ok(subs.length === 2 && subs[0] !== subs[1], JSON.stringify(subs));
  });

  await tc("A9 a finished workout stores its minutes for the summary; a clock left on for hours does not count", true, async p => {
    const dur = min => p.evaluate(min => { draft.ex = { "chest-press": [{ kg: 40, reps: 8, ok: true }] }; draft.t0 = Date.now() - min * 6e4; return newWorkoutRecord(TODAY, "push").dur; }, min);
    assert.ok(Math.abs(await dur(52) - 3120) < 5); assert.equal(await dur(600), undefined);
  });

  await tc("A9 looking at a past day and back: the running workout resumes with its sets", true, async p => {
    await p.evaluate(() => { draft.ex["chest-press"].forEach(r => { r.kg = 40; r.reps = 8; r.ok = true; }); save("gymdraft", draft); location.hash = "home"; }); await p.waitForTimeout(300);
    const was = await p.locator(".vk-res small").innerText(); assert.doesNotMatch(was, /^0/);
    for (const day of ["2026-11-17", "2026-11-16"]) { await p.locator(`#v-home [data-cd="${day}"], #hdr-cal [data-cd="${day}"]`).first().click(); await p.waitForTimeout(200); assert.equal(await p.locator(".vk-res").count(), 0); }
    await p.locator("[data-backtoday]:visible").first().click(); await p.waitForTimeout(300); assert.equal(await p.locator(".vk-res small").innerText(), was);
  });

  // every other way of leaving today's workout and coming back
  const tick = p => p.evaluate(() => { draft.ex["chest-press"].forEach(r => { r.kg = 40; r.reps = 8; r.ok = true; }); save("gymdraft", draft); location.hash = "home"; renderAll(); });
  const kept = p => p.evaluate(() => [DAY === TODAY, picked, cur, (draft.ex["chest-press"] || []).filter(r => r.ok).length, JSON.parse(localStorage.gymdraft || "{}").prog, localStorage.getItem("draftstash")]);
  const FULLY = [true, true, "push", 5, "push", null];
  await tc("A9 week arrows on Today, Eat, Train and Stats keep the running workout", true, async p => {
    await tick(p);
    for (const [h, sel] of [["home", "#hdr-cal, #v-home"], ["food", "#eat-cal"], ["gym", "#week"], ["stats", "#st-head"]]) {
      await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(200);
      const arrow = d => p.evaluate(([sel, d]) => { const b = document.querySelector(sel.split(", ").map(s => `${s} [data-wk="${d}"]`).join(",")); b.click(); return DAY; }, [sel, d]);
      await arrow(-7); assert.deepEqual(await p.evaluate(() => [DAY === TODAY, picked]), [false, false], h + ": away"); await arrow(7);
      assert.deepEqual(await kept(p), FULLY, h + ": back by arrow");
      await arrow(-7); await p.evaluate(() => { DAY = TODAY; dayDraft(); renderAll(); }); assert.deepEqual(await kept(p), FULLY, h + ": back by button");
    }
  });
  await tc("A9 a history edit (cancelled or saved) gives the running workout back; so does a reload in between", true, async p => {
    await addLog(p, "2026-11-10", { "incline-db": [{ kg: 20, reps: 8 }] }); await tick(p);
    const edit = () => p.evaluate(() => { openHistoryEdit(logs.find(l => l.date === "2026-11-10")); return [DAY, !!draft.fromHist]; });
    assert.deepEqual(await edit(), ["2026-11-10", true]); await p.evaluate(() => cancelProg()); assert.deepEqual(await kept(p), FULLY, "cancel");
    await edit(); await p.evaluate(() => { draft.ex["incline-db"][0].reps = 9; doSave(); }); await p.waitForTimeout(200); assert.deepEqual(await kept(p), FULLY, "save"); assert.equal(await p.evaluate(() => logs.find(l => l.date === "2026-11-10").ex["incline-db"][0].reps), 9);
    await p.evaluate(() => { DAY = "2026-11-17"; dayDraft(); renderAll(); }); await p.reload(); await p.waitForFunction(() => typeof startPlanItem === "function" && DAY === TODAY && picked, null, { timeout: 8000 }); assert.deepEqual(await kept(p), FULLY, "reload");
  });
  await tc("A9 the day ends while the workout is put aside: next morning it is saved once, on its own date, and nothing is running", true, async p => {
    await tick(p); await p.locator('#v-home [data-cd="2026-11-17"], #hdr-cal [data-cd="2026-11-17"]').first().click(); await p.evaluate(() => sessionStorage.setItem("t0", "2026-11-19T08:00:00"));
    await p.reload(); await p.waitForFunction(() => typeof startPlanItem === "function" && TODAY === "2026-11-19" && logs.length); await p.waitForTimeout(500);
    assert.deepEqual(await p.evaluate(() => [logs.map(l => [l.date, Object.values(l.ex)[0].length]), picked, Object.values(draft.ex || {}).flat().filter(r => r.ok).length, localStorage.getItem("draftstash")]), [[["2026-11-18", 5]], false, 0, null]);
  });
  await tc("A9 the empty workout survives a history edit and a reload", false, async p => {
    await addLog(p, "2026-11-10", { "incline-db": [{ kg: 20, reps: 8 }] });
    await p.evaluate(() => { startEmpty(); draft.extra = [{ id: "chest-press", n: "Chest Press Machine", s: 3, r: "8" }]; draft.ex = { "chest-press": [{ kg: 40, reps: 8, ok: true }] }; draft.day = TODAY; draft.prog = "free"; picked = true; cur = "free"; save("gymdraft", draft); openHistoryEdit(logs[0]); });
    await p.reload(); await p.waitForFunction(() => typeof startPlanItem === "function" && picked && draft.fromHist); await p.evaluate(() => { delete PROGS.free; cancelProg(); });
    assert.deepEqual(await p.evaluate(() => [picked, cur, draft.ex["chest-press"].length, localStorage.getItem("draftstash")]), [true, "free", 1, null]);
  });
  await tc("A9 discard-and-switch, Undo, reload: the first workout keeps its sets, and nothing else opens after it is saved", true, async p => {
    await tick(p); await p.evaluate(() => { location.hash = "gym"; const k = Object.keys(PROGS).find(k => k !== "push" && !isCardio(PROGS[k]) && locOf(PROGS[k]) === "gym"); startPlanItem(k, true); }); await p.waitForTimeout(300);
    await p.click('#gen-body [data-sw="drop"]'); await p.waitForTimeout(300); assert.notEqual(await p.evaluate(() => cur), "push"); assert.ok(await p.evaluate(() => { const u = !!undoLast; undoRun(); return u; }), "there is something to undo"); await p.waitForTimeout(300); assert.deepEqual(await kept(p), FULLY, "Undo");
    await p.reload(); await p.waitForFunction(() => typeof startPlanItem === "function" && picked); assert.deepEqual(await kept(p), FULLY, "reload");
    await p.evaluate(() => doSave()); assert.deepEqual(await p.evaluate(() => [logs.length, picked]), [1, false]);
  });
  await tc("A9 Undo right after a history edit ended reopens the edit; the running workout still comes back", true, async p => {
    await addLog(p, "2026-11-10", { "incline-db": [{ kg: 20, reps: 8 }] }); await tick(p);
    for (const end of [() => { userAt = Date.now(); cancelProg(); undoLoud(); }, () => { userAt = Date.now(); draft.ex["incline-db"][0].reps = +draft.ex["incline-db"][0].reps + 1; doSave(); }]) {
      await p.evaluate(() => openHistoryEdit(logs.find(l => l.date === "2026-11-10"))); await p.waitForTimeout(200); await p.evaluate(end); await p.waitForTimeout(200); assert.deepEqual(await kept(p), FULLY);
      assert.deepEqual(await p.evaluate(() => { const u = !!undoLast; undoRun(); return [u, !!draft.fromHist]; }), [true, true], "Undo reopens the edit"); await p.evaluate(() => cancelProg()); await p.waitForTimeout(200); assert.deepEqual(await kept(p), FULLY, "today's sets are still there");
    }
  });
  await tc("A9 on opening the app, the stored open workout wins over one put aside", true, async p => {
    await tick(p); await p.evaluate(() => localStorage.setItem("draftstash", JSON.stringify({ [TODAY]: { cur: "pull", draft: { prog: "pull", day: TODAY, started: 1, ex: {} } } })));
    await p.reload(); await p.waitForFunction(() => typeof startPlanItem === "function" && picked); assert.deepEqual((await kept(p)).slice(0, 5), FULLY.slice(0, 5));
  });
  await tc("A9 a workout logged late on a past day and today's keep apart; a day that ended is saved under its own date", true, async p => {
    await tick(p);
    await p.evaluate(() => { DAY = "2026-11-17"; dayDraft(); cur = "push"; draft = { prog: "push", ex: { "incline-db": [{ kg: 22, reps: 6, ok: true }] }, started: 1, day: DAY }; picked = true; renderAll(); DAY = TODAY; dayDraft(); renderAll(); });
    assert.deepEqual((await kept(p)).slice(0, 4), [true, true, "push", 5]); await p.evaluate(() => { DAY = "2026-11-17"; dayDraft(); renderAll(); }); assert.equal(await p.evaluate(() => draft.ex["incline-db"][0].reps), 6, "the late one is still there");
    await p.evaluate(() => { DAY = "2026-11-16"; dayDraft(); TODAY = "2026-11-19"; autoCommitOld(); });
    assert.deepEqual(await p.evaluate(() => logs.map(l => [l.date, Object.keys(l.ex)[0], Object.values(l.ex)[0].length])), [["2026-11-17", "incline-db", 1], ["2026-11-18", "chest-press", 5]]); assert.equal(await p.evaluate(() => localStorage.getItem("draftstash")), null);
  });

  await tc("A7 Train on a past day: its list and a working log button; a date change drops untouched numbers", false, async p => {
    await addLog(p, "2026-11-10", { "incline-db": [{ kg: 20, reps: 8, mini: [5, 3] }] });
    await p.evaluate(() => { location.hash = "gym"; renderAll(); }); await p.waitForTimeout(300); await p.evaluate(() => { DAY = "2026-11-17"; dayDraft(); renderAll(); }); await p.waitForTimeout(200);
    await p.click("#locpick [data-late]"); await p.click('#gen-body [data-bk="push"]'); await p.click('[data-bfe="chest-press"] [data-bfck]'); await p.fill('[data-bfe="chest-press"] [data-bfkg="0"]', "30"); await p.fill('[data-bfe="chest-press"] [data-bfrp="0"]', "7");
    await p.fill("[data-bfdate]", "2026-11-10"); await p.waitForTimeout(200); await p.click("[data-bfsave]");
    assert.deepEqual(await p.evaluate(() => logs.map(l => [l.date, l.ex])), [["2026-11-10", { "incline-db": [{ kg: 20, reps: 8, mini: [5, 3] }], "chest-press": [{ kg: 30, reps: 7 }] }]]);
  });

  await tc("A5 + A12 a picked dish follows the language and stays selected; no empty minutes in onboarding", false, async p => {
    await p.evaluate(() => { MP = { meals: buildMeals(4, 2000, 100), run: EXTRAS_DEF.run, bad: EXTRAS_DEF.bad, k: 2000, p: 100 }; mpApply(); location.hash = "food"; renderFood(); }); await p.waitForTimeout(300);
    await p.click(".en-hero .en-chg"); await p.click("#gen-body [data-sw=i1]"); await p.click("#gen-body [data-sw-save]"); await p.waitForTimeout(200); assert.match(await p.locator(".en-hero").innerText(), TH);
    await p.evaluate(() => { lang = "en"; renderAll(); }); await p.waitForTimeout(200); assert.doesNotMatch(await p.locator(".en-hero").innerText(), TH); await p.click(".en-hero .en-chg"); assert.equal(await p.locator("#gen-body [data-sw=i1]").getAttribute("aria-pressed"), "true"); await p.evaluate(() => { closeGen(); lang = "th"; });
    await p.evaluate(() => { PROFILE = { name: "A", sex: "f", age: 30, h: 160, w: 55, goal: "keep", act: "mid" }; openOnboarding(); }); for (let i = 0; i < 2; i++) await p.click('#onb [data-onb="next"]');
    assert.match(await p.locator(".onb-rot").innerText(), /~\d+/); for (const x of await p.$$('#onb [data-f="places"][aria-pressed="true"]')) await x.click(); assert.doesNotMatch(await p.locator(".onb-rot").innerText(), /·\s*นาที|·\s*·/);
  });

  await tc("A10 the program sheet shows the rounds too", false, async p => {
    await addLog(p, "2026-11-18", { "chest-press": [{ kg: 40, reps: 8, mini: [5, 3], miniKg: [40, 35] }] }); await p.evaluate(() => { location.hash = "gym"; }); await p.waitForTimeout(400); await p.evaluate(() => { const c = document.querySelector("[data-twcard]"); c.dataset.twcard = "push"; c.click(); }); await p.waitForTimeout(300);
    assert.match(await p.locator("#gen-body .tw-tbs").innerText(), /35–40\s*5\+3/);
  });

  await tc("A14 switching with the real button: workout bar, finish card and empty Stats follow", true, async p => {
    await p.evaluate(() => { sessEx().forEach(e => { draft.ex[e.id] = [{ kg: 20, reps: 8, ok: true }]; }); renderEx(); updWoBar(); location.hash = "stats"; }); await p.waitForTimeout(300);
    assert.match(await p.locator(".gs-stats").innerText(), TH); await p.evaluate(() => { location.hash = "more"; }); await p.click('[data-act="lang"]'); await p.waitForTimeout(300);
    const got = await p.evaluate(() => ["#wo-back", "#wo-top .wt-fin", "#wl-fin", ".gs-stats"].map(s => { const e = document.querySelector(s); return e.textContent + (e.getAttribute("aria-label") || ""); })); got.forEach(x => assert.doesNotMatch(x, TH));
    assert.match(got[1], /^Finish/);
  });

  await b.close(); srv.close();
  if (fails.length) { console.error("review6 failed:", fails.join(", ")); process.exit(1); }
  console.log("review6: all ok");
})();
