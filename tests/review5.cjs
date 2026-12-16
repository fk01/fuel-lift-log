// Review round 4 part 2 (mock tab 74): progression chip + best e1RM, warm-up guide, RIR, new best, swap suggestions, week summary. Run: node tests/review5.cjs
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
    await p.addInitScript(() => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "th"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof r5Card === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); });
    await p.waitForTimeout(800);
    // last time: every set of the first exercise reached 8 reps at 40 kg
    await p.evaluate(() => { const e = sessEx()[0], d = new Date(DAY + "T12:00:00"); d.setDate(d.getDate() - 3);
      logs.push({ date: dkey(d), prog: cur, loc: workoutLoc(), at: d.getTime(), ex: { [e.id]: [{ kg: 40, reps: 8 }, { kg: 40, reps: 9 }, { kg: 40, reps: 8 }] } });
      save("gymlog", logs); draft.ex[e.id] = null; delete draft.ex[e.id]; renderEx(); });
    await p.waitForTimeout(300);
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", (process.env.FULL ? e.message : e.message.split("\n")[0])); } finally { await w.ctx.close(); } };
  const openSet = async p => { await p.click("#exs .pg-on .st-num:not(.done)"); await p.waitForSelector("#gen-sheet:not([hidden]) #rps-save"); };

  await tc("card: every set reached 8 last time → '↑ try 42.5 kg' fills the sets left; best e1RM shown", async ({ p }) => {
    const c = await p.evaluate(() => { const h = document.querySelector("#exs .ex .mk-h"); return { up: (h.querySelector("[data-r5up]") || {}).textContent || "", e1: (h.querySelector(".r5-e1") || {}).textContent || "" }; });
    assert.match(c.up, /42\.5/); assert.match(c.e1, /e1RM 52/, "40 × (1 + 9/30) = 52");
    await p.click("#exs .ex [data-r5up]"); await p.waitForTimeout(300);
    const kg = await p.evaluate(() => draft.ex[sessEx()[0].id].map(r => +r.kg));
    assert.ok(kg.length && kg.every(v => v === 42.5), "all sets left = 42.5: " + kg);
    assert.match(await p.evaluate(() => document.querySelector("#exs .ex .mk-h .r5-up").textContent), /✓/, "chip turns into a done mark");
  });

  await tc("set sheet: warm-up guide on set 1 only, RIR optional and saved with the set and the log", async ({ p }) => {
    await openSet(p);
    assert.match(await p.locator("#gen-body .r5-wu").innerText(), /20 kg × 8 → 30 kg × 3/);
    await p.click('#gen-body [data-r5rir="2"]'); await p.click("#rps-save"); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => draft.ex[sessEx()[0].id][0].rir), 2);
    await p.evaluate(() => { const o = document.getElementById("rv-skip"); if (o) o.click(); });
    await openSet(p);
    assert.equal(await p.locator("#gen-body .r5-wu").count(), 0, "no warm-up once a set is done");
    assert.equal(await p.locator('#gen-body [data-r5rir][aria-pressed="true"]').count(), 0, "RIR starts empty");
    await p.click("#rps-save"); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => "rir" in draft.ex[sessEx()[0].id][1]), false, "no RIR picked → none stored");
    await p.evaluate(() => { const o = document.getElementById("rv-skip"); if (o) o.click(); });
    await p.click(".wt-fin");
    const ok = p.locator('#gen-sheet:not([hidden]) #fin-ok, #cf-sheet:not([hidden]) [data-cf="1"]'); await ok.first().waitFor({ timeout: 3000 }); await ok.first().click(); await p.waitForTimeout(500);
    const l = await p.evaluate(() => { const L = JSON.parse(localStorage.getItem("gymlog") || "[]"), e = L.filter(x => x.date === DAY).pop(); return e && e.ex; });
    const id = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("gymlog")).filter(x => x.date === DAY).pop().ex)[0]);
    assert.equal(l[id][0].rir, 2, "log keeps RIR"); assert.equal("rir" in l[id][1], false);
  });

  await tc("new best: beating the best e1RM shows on the sheet and as a toast; a rest-pause set counts its first round", async ({ p }) => {
    await openSet(p);
    for (let k = 0; k < 4; k++) await p.click("#rps-kg-p");   // 40 → 50 kg × 5 (the program target): e1RM 58.3 > 52
    const sh = await p.evaluate(() => ({ kg: document.getElementById("rps-kg").value, reps: [...document.querySelectorAll("#gen-body .rps-rows .rps-in")].map(x => x.value), pr: (document.querySelector("#gen-body .r5-pr") || {}).textContent || "" }));
    assert.match(sh.pr, /58\.3/, JSON.stringify(sh));
    await p.click("#rps-save"); await p.waitForTimeout(700);
    assert.match(await p.locator("#toast").innerText(), /สถิติใหม่/);
    // a past rest-pause set 45 kg × 8+4+3+2: e1RM from the first round (45 × 1.27 = 57), not the 17 total (70.5)
    const e1 = await p.evaluate(() => { const e = sessEx()[0], d = new Date(DAY + "T12:00:00"); d.setDate(d.getDate() - 2); logs.length = 0;
      logs.push({ date: dkey(d), prog: cur, loc: workoutLoc(), ex: { [e.id]: [{ kg: 45, reps: 17, mini: [8, 4, 3, 2] }] } }); delete draft.ex[e.id]; renderEx(); return document.querySelector("#exs .ex .mk-h .r5-e1").textContent; });
    assert.match(e1, /e1RM 57\b/, e1);
  });

  await tc("swap picker: up to 4 suggestions for the same main muscle on top, tap = pick", async ({ p }) => {
    const r = await p.evaluate(async () => { const e = sessEx()[0]; let got = null; openLib({ skip: new Set(sessEx().map(q => q.id)), like: e, onPick: x => { got = x.n; } });
      await new Promise(res => { const t0 = Date.now(), w = () => Array.isArray(CAT) && CAT.length || Date.now() - t0 > 8000 ? res() : setTimeout(w, 100); w(); }); renderLib();
      const L = [...document.querySelectorAll("#lib-list .r5-sug [data-r5s]")], names = L.map(b => b.querySelector("b").textContent), m = (musOf(e)[0] || [])[0];
      const ok = names.every(n => { const x = EXLIB.concat(CAT || []).find(q => q.n === n); const [pp, ss] = musOf(x); return pp.concat(ss).includes(m); });
      const first = names[0]; L[0] && L[0].click(); return { n: names.length, ok, first, got, open: !document.getElementById("lib-modal").hidden }; });
    assert.ok(r.n >= 2 && r.n <= 4, "suggestions: " + r.n); assert.ok(r.ok, "all work the same main muscle"); assert.equal(r.got, r.first, "tap picks it"); assert.equal(r.open, false);
  });

  await tc("history: 'this week' card with days, sets, volume and the same days of last week", async ({ p }) => {
    const r = await p.evaluate(() => { const L = []; const d = (n) => { const x = new Date(TODAY + "T12:00:00"); x.setDate(x.getDate() + n); return dkey(x); };
      const id = sessEx()[0].id; logs.length = 0;
      logs.push({ date: TODAY, prog: cur, ex: { [id]: [{ kg: 50, reps: 10 }, { kg: 50, reps: 10 }] } }, { date: d(-7), prog: cur, ex: { [id]: [{ kg: 50, reps: 10 }] } });
      renderSessions(); const c = document.querySelector("#sessions .r5-wk"); return c && c.innerText; });
    assert.ok(r, "card shown"); assert.ok(!/_[a-z0-9]/i.test(r), "no raw keys: " + r); assert.match(r, /1\s*วัน/); assert.match(r, /2\s*เซ็ต/); assert.match(r, /1,000/); assert.match(r, /↑ 100%/);
  });

  await tc("cancelling a done set clears its RIR; History edit keeps, changes and clears RIR in the log", async ({ p }) => {
    await openSet(p); await p.click('#gen-body [data-r5rir="1"]'); await p.click("#rps-save"); await p.waitForTimeout(400);
    await p.evaluate(() => { const o = document.getElementById("rv-skip"); if (o) o.click(); });
    await p.click("#exs .pg-on .st-num.done"); await p.waitForSelector("#gen-body #rps-clear");
    assert.equal(await p.locator('#gen-body [data-r5rir="1"]').getAttribute("aria-pressed"), "true", "editing shows the stored RIR");
    await p.click("#gen-body #rps-clear"); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => "rir" in draft.ex[sessEx()[0].id][0]), false, "cancel clears RIR");
    // History edit: a logged set with RIR 2 → change to 0 → saved; untouched set keeps none
    await p.evaluate(() => { cancelProg(); const e = PROGS.push.ex[0]; logs = [{ date: "2026-01-05", prog: "push", ex: { [e.id]: [{ kg: 30, reps: 8, rir: 2 }, { kg: 30, reps: 8 }] } }]; save("gymlog", logs); renderSessions(); });
    await p.locator("#tab-more").dispatchEvent("click"); await p.locator('[data-sv-go="hist"]').dispatchEvent("click");
    const row = p.locator("#sessions details").first(); if (!await row.evaluate(el => el.open)) await row.locator("summary").click();
    assert.match(await row.innerText(), /RIR 2/, "history table shows RIR");
    await row.locator("[data-ed]").click(); await p.locator("#v-gym").waitFor(); await p.waitForTimeout(800);
    await p.evaluate(() => openRestPause(document.querySelector("#exs .ex"), sessEx()[0], 0)); await p.waitForSelector("#gen-sheet:not([hidden]) #rps-save");   // a done card is folded: open set 1 the way its number does
    assert.equal(await p.locator('#gen-body [data-r5rir="2"]').getAttribute("aria-pressed"), "true", "edit sheet shows the logged RIR");
    await p.click('#gen-body [data-r5rir="0"]'); await p.click("#rps-save"); await p.waitForTimeout(300);
    await p.evaluate(() => { const o = document.getElementById("rv-skip"); if (o) o.click(); });
    await p.click(".wt-fin"); await p.waitForTimeout(600);
    const ok = p.locator('#gen-sheet:not([hidden]) #fin-ok, #cf-sheet:not([hidden]) [data-cf="1"]'); if (await ok.count()) { await ok.first().click(); await p.waitForTimeout(400); }
    const L = await p.evaluate(() => JSON.parse(localStorage.getItem("gymlog")).find(x => x.date === "2026-01-05").ex);
    const s = Object.values(L)[0]; assert.equal(s[0].rir, 0, "changed RIR saved"); assert.equal("rir" in s[1], false);
  });

  await tc("English: new text has no Thai; week card counts only the same weekdays of last week", async ({ p }) => {
    const r = await p.evaluate(() => { lang = "en"; applyStatic(); const id = sessEx()[0].id, d = n => { const x = new Date(TODAY + "T12:00:00"); x.setDate(x.getDate() + n); return dkey(x); };
      const wd = (new Date(TODAY + "T12:00:00").getDay() + 6) % 7;   // 0 = Monday
      const keep = logs.slice(); logs.length = 0;
      logs.push({ date: TODAY, prog: cur, ex: { [id]: [{ kg: 50, reps: 10 }] } }, { date: d(-7), prog: cur, ex: { [id]: [{ kg: 50, reps: 10 }] } });
      if (wd < 6) logs.push({ date: d(-7 + (6 - wd)), prog: cur, ex: { [id]: [{ kg: 100, reps: 10 }] } });   // last week's Sunday: after today's weekday → not counted
      renderSessions(); const wk = document.querySelector("#sessions .r5-wk").innerText;
      logs.length = 0; keep.forEach(x => logs.push(x)); delete draft.ex[id]; renderEx();
      const card = document.querySelector("#exs .ex .mk-h .r5-pg").innerText;
      openLib({ skip: new Set(sessEx().map(q => q.id)), like: sessEx()[0], onPick: () => {} }); renderLib();
      const sug = (document.querySelector("#lib-list .r5-sug-h") || {}).textContent || ""; closeLib();
      return { wk, card, sug }; });
    const TH = /[\u0E00-\u0E7F]/;
    assert.ok(!TH.test(r.wk), r.wk); assert.ok(!TH.test(r.card), r.card); assert.ok(!TH.test(r.sug), r.sug);
    assert.match(r.wk, /1\s*day(?!s)/); assert.match(r.wk, /1\s*set(?!s)/); assert.match(r.wk, /500 kg · 1 set/, "last week up to today's weekday = 500 kg only");
    await openSet(p); assert.ok(!TH.test(await p.locator("#gen-body .r5-sh").innerText()), "sheet extras in English");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
