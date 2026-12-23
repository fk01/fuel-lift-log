// Rest-pause set (mock tab 66 C): do every round, then enter them all at once (8+4+3+2 = ONE set, no timer). Run: node tests/rest-pause.cjs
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
    await p.addInitScript(() => { localStorage.setItem("scheme", "4"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof woListify === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); });
    await p.waitForTimeout(800);
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", (process.env.FULL ? e.message : e.message.split("\n")[0])); } finally { await w.ctx.close(); } };
  const barOff = p => p.evaluate(() => document.documentElement.classList.contains("bar-off"));

  const rows = p => p.evaluate(() => [...document.querySelectorAll("#gen-body .rps-rows .rps-in:not(.rps-kgv)")].map(x => +x.value));
  // set the sheet's round rows to exactly these numbers (✕ / + add round / type), like a user would
  const setRounds = (p, rs) => p.evaluate(rs => { const q = () => document.querySelectorAll("#gen-body .rps-rows li");
    while (q().length > rs.length) document.querySelector("#gen-body .rps-x[data-x]").click();
    while (q().length < rs.length) document.getElementById("rps-add").click();
    rs.forEach((n, k) => { const x = document.getElementById("rps-in-" + k); x.value = n; x.dispatchEvent(new Event("input", { bubbles: true })); }); }, rs);
  const enter = async (p, rs) => { await setRounds(p, rs); await p.click("#rps-save"); };
  const setKg = async p => { await p.evaluate(() => { const e = sessEx()[0]; for (let i = 0; i < draft.ex[e.id].length; i++) { const k = document.getElementById("kg-" + e.id + "-" + i); k.value = "40"; k.dispatchEvent(new Event("input", { bubbles: true })); } }); };
  const openRp = async (p, keepKg) => { if (!keepKg) await setKg(p); await p.click("#exs .pg-on .st-num:not(.done)"); await p.waitForSelector("#gen-sheet:not([hidden]) #rps-save"); };

  await tc("tap set number opens Rest-pause; no right circle, no bar button, no tick-all; later sets locked", async ({ p }) => {
    const s = await p.evaluate(() => { const c = document.querySelector("#exs .ex.pg-on"), n = [...c.querySelectorAll(".st-num")], ok = c.querySelector(".ls-n"); const r = n[0].getBoundingClientRect(); return { n: n.length, h: r.height, w: r.width, okHidden: getComputedStyle(ok).display === "none", btn: !!c.querySelector(".ls-rp"), locked: n.slice(1).every(x => x.classList.contains("locked")), first: !n[0].classList.contains("locked") }; });
    assert.ok(s.n >= 2); assert.ok(s.h >= 44 && s.w >= 44, "44px target"); assert.ok(s.okHidden, "right circle hidden"); assert.equal(s.btn, false, "no separate button");
    assert.ok(s.locked && s.first, "only the first unticked set is open");
    await p.click("#exs .pg-on .st-num >> nth=2", { force: true }); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => !document.querySelector("#gen-body .rps-in")), true, "locked set does not open the sheet");
    assert.match(await p.evaluate(() => document.getElementById("toast")?.textContent || document.body.textContent), /ทำเซ็ต 1 ก่อน|Do set 1 first/);
    await openRp(p);
    assert.match(await p.textContent("#gen-body .rps-sub"), /1/, "set 1 is the first unticked set");
  });

  await tc("8+4+3+2 entered at once: ONE set, reps = 17, mini saved, ticked, caption; no timer; full rest only after the set", async ({ p }) => {
    await openRp(p);
    assert.equal(await p.evaluate(() => !!document.getElementById("rps-t") || !!document.getElementById("rps-log")), false, "no round timer / per-round button");
    await enter(p, [8, 4, 3, 2]); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const e = sessEx()[0], row = draft.ex[e.id][0]; return { reps: row.reps, mini: row.mini, ok: row.ok, ticked: draft.ex[e.id].filter(x => x.ok).length, rest: !document.getElementById("rest").hidden, cap: document.querySelector("#exs .pg-on .rps-cap")?.textContent.trim() }; });
    assert.equal(r.reps, "17"); assert.deepEqual(r.mini, [8, 4, 3, 2]); assert.equal(r.ok, true);
    assert.equal(r.ticked, 1, "counts as one set"); assert.equal(r.rest, true, "the normal rest page starts after the set");
    assert.match(r.cap, /8\+4\+3\+2/);
  });

  await tc("review round 1: rounds shown as 8+4+3 only when they add up; English sheet says Log set / Reps", async ({ p }) => {
    const r = await p.evaluate(() => [repTxt({ reps: 17, mini: [8, 4, 3, 2] }), repTxt({ reps: 20, mini: [8, 4, 3, 2] }), repTxt({ reps: 8, mini: [8] }), repTxt({ reps: 10 }), repTxt(null)]);
    assert.deepEqual(r, ["8+4+3+2", "20", "8", "10", ""], "stale mini falls back to the total");
    await p.evaluate(() => { lang = "en"; });
    await openRp(p);
    const s = await p.evaluate(() => ({ title: document.querySelector("#gen-sheet .sheet-h b, #gen-sheet h3, #gen-sheet b").innerText, body: document.getElementById("gen-body").innerText }));
    assert.match(s.title, /Log set/); assert.match(s.body, /\bReps\b/); assert.match(s.body, /Add round · Rest-pause/);
  });

  await tc("plain set by default: ONE reps row = the row's suggestion; + add round turns it into rest-pause; − / + / ✕; total and button follow", async ({ p }) => {
    await openRp(p);
    const sug = await p.evaluate(() => { const e = sessEx()[0], ph = +document.getElementById("rp-" + e.id + "-0").placeholder; return ph > 0 ? ph : parseInt(e.r, 10) || 8; });
    assert.deepEqual(await rows(p), [sug], "one round = the reps the row suggests");
    assert.equal(await p.evaluate(() => !!document.getElementById("rps-sum") || !!document.querySelector("#gen-body .rps-hint")), false, "plain set: no rest-pause total / hint");
    await p.click("#rps-add"); let r = await rows(p); assert.deepEqual(r, [sug, Math.max(1, Math.round(sug / 2))], "new round = half of the last");
    await p.click('#gen-body [data-p="0"]'); assert.equal((await rows(p))[0], sug + 1, "+ adds one");
    await p.click('#gen-body [data-m="1"]'); assert.equal((await rows(p))[1], Math.max(1, Math.round(sug / 2) - 1), "− takes one");
    await p.click("#rps-add"); assert.equal((await rows(p)).length, 3);
    await p.click('#gen-body [data-x="2"]'); assert.equal((await rows(p)).length, 2, "✕ removes the round");
    r = await rows(p); const sum = r.reduce((a, b) => a + b, 0);
    assert.equal(await p.textContent("#rps-sum"), String(sum)); assert.match(await p.textContent("#rps-save"), new RegExp("· " + sum + " (reps|ครั้ง)"), "Save shows the total only");
    await setRounds(p, [0]); assert.equal(await p.isDisabled("#rps-save"), true, "nothing to save at 0");
  });

  await tc("nothing jumps (mock tab 88): round 1's − / +, the sheet and Save keep their place when rounds, warm-up or 'same as last time' come and go", async ({ p }) => {
    const id = await p.evaluate(() => sessEx()[0].id);
    await p.evaluate(id => { logs.push({ date: "2026-01-01", prog: draft.prog, ex: { [id]: [{ kg: 25, reps: 17, mini: [9, 5, 3] }] }, names: {}, dur: 3000 }); }, id);
    await setKg(p); await p.evaluate(id => { const k = document.getElementById("kg-" + id + "-0"); k.value = "25"; k.dispatchEvent(new Event("input", { bubbles: true })); }, id);
    for (const [w, h] of [[375, 812], [320, 568], [768, 1024]]) {
      await p.setViewportSize({ width: w, height: h }); await openRp(p, true); await p.waitForTimeout(400);
      const at = () => p.evaluate(() => Object.fromEntries([["sheet", "#gen-sheet .sheet-in"], ["kg−", "#rps-kg-m"], ["kg", "#rps-kg"], ["kg+", "#rps-kg-p"], ["reps−", '[data-m="0"]'], ["reps", "#rps-in-0"], ["reps+", '[data-p="0"]'], ["save", "#rps-save"]]
        .map(([k, s]) => { const r = document.querySelector("#gen-sheet " + s.replace("#gen-sheet ", "")).getBoundingClientRect(); return [k, [r.left, r.top, r.width].map(Math.round)]; })));
      const tap = s => p.evaluate(s => document.querySelector("#gen-body " + s).click(), s), same = async (a, why) => { const b = await at(); for (const k in a) a[k].forEach((v, i) => assert.ok(Math.abs(v - b[k][i]) <= 1, `${w}px ${why}: ${k} moved ${a[k]} → ${b[k]}`)); };
      const fits = async why => { const f = await p.evaluate(() => { const out = []; for (const s of [".sheet-in", ".rps-set", ".rps-pair", "#rps-kg", "#rps-save"]) document.querySelectorAll("#gen-sheet " + s).forEach(x => { if (x.scrollWidth > x.clientWidth + 1) out.push(s + " overflows " + x.scrollWidth + ">" + x.clientWidth); });
        document.querySelectorAll("#gen-body .rps-set button").forEach(x => { const r = x.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) out.push((x.id || x.className) + " " + r.width + "x" + r.height); }); return out; }); assert.deepEqual(f, [], `${w}px ${why}: fits, targets >= 44px`); };
      await fits("one round"); const a = await at(), n0 = (await rows(p))[0];
      assert.equal(await p.isVisible("#rps-last"), true); assert.equal(await p.locator("#gen-body .r5-wu").count(), 0);
      await tap("#rps-kg-p"); await tap("#rps-kg-p"); assert.equal(await p.locator("#gen-body .r5-wu").count(), 1, "warm-up line shows from 30 kg"); await same(a, "warm-up appears");
      await tap("#rps-add"); assert.equal((await rows(p))[0], n0, "adding a round leaves round 1's reps alone"); await same(a, "round 2 added");
      await tap("#rps-last"); assert.deepEqual(await rows(p), [9, 5, 3]); await same(a, "same as last time taken"); assert.equal(await p.locator("#rps-last").count(), 0);
      await tap('[data-p="0"]'); await same(a, "+ rep, 'same as last time' is back"); await tap("#rps-add"); await same(a, "round 4 added"); await fits("four rounds");
      for (const k of [3, 2, 1]) await tap(`[data-x="${k}"]`); await same(a, "back to one round");
      await p.evaluate(() => closeGen()); await p.waitForTimeout(200);
    }
  });

  await tc("last session's rounds are one tap away ('same as last time'); reps typed in the row win (one round, no mini)", async ({ p }) => {
    const id = await p.evaluate(() => sessEx()[0].id);
    await p.evaluate(id => { logs.push({ date: "2026-01-01", prog: draft.prog, ex: { [id]: [{ kg: 40, reps: 17, mini: [9, 5, 3] }] }, names: {}, dur: 3000 }); }, id);
    await openRp(p);
    assert.equal((await rows(p)).length, 1, "starts as a plain set");
    await p.click("#rps-last"); assert.deepEqual(await rows(p), [9, 5, 3], "same as last time");
    await p.evaluate(() => closeGen());
    await p.evaluate(id => { const i = document.getElementById("rp-" + id + "-0"); i.value = "11"; i.dispatchEvent(new Event("input", { bubbles: true })); }, id);
    await openRp(p, true);
    assert.deepEqual(await rows(p), [11], "typed reps prefill one round");
    assert.equal(await p.isVisible("#rps-last"), true, "'same as last time' chip offered");
    await p.click("#rps-save"); await p.waitForTimeout(400);
    const row = await p.evaluate(id => draft.ex[id][0], id);
    assert.equal(row.reps, "11"); assert.equal(row.ok, true); assert.equal(row.mini, undefined, "a single round is a normal set");
  });

  await tc("Save stays on screen with 4 rounds (sticky at the sheet bottom, 375x812)", async ({ p }) => {
    await openRp(p); await setRounds(p, [8, 4, 3, 2]);
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => { const bar = document.querySelector("#gen-body .rps-act"), sh = bar.closest(".sheet-in");
      return { b: document.getElementById("rps-save").getBoundingClientRect().bottom, gap: sh.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom, sc: sh.scrollHeight > sh.clientHeight }; });
    assert.ok(m.b <= 812, "save bottom " + m.b + " inside the 812px viewport");
    assert.ok(m.sc, "4 rounds make the sheet scroll"); assert.ok(Math.abs(m.gap) <= 1.01, "bar sits on the sheet's bottom edge, no gap for rows to show through (gap " + m.gap + ")");
  });

  await tc("saved workout log keeps total reps and mini; editing reps drops the caption", async ({ p }) => {
    await openRp(p); await enter(p, [5, 3]); await p.waitForTimeout(400);
    const rec = await p.evaluate(() => { const e = sessEx()[0]; return newWorkoutRecord(DAY, draft.prog).ex[e.id][0]; });
    assert.equal(rec.reps, 8); assert.deepEqual(rec.mini, [5, 3]);
    await p.evaluate(() => { const e = sessEx()[0], i = document.getElementById("rp-" + e.id + "-0"); i.value = "9"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    const rec2 = await p.evaluate(() => { const e = sessEx()[0]; return newWorkoutRecord(DAY, draft.prog).ex[e.id][0]; });
    assert.equal(rec2.reps, 9); assert.equal(rec2.mini, undefined, "mini dropped when it no longer adds up");
    await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => document.querySelectorAll("#exs .pg-on .rps-cap").length), 0, "caption hidden when stale");
  });

  await tc("done set reopens with its rounds to edit; 'ยกเลิกเซ็ตนี้' unticks it", async ({ p }) => {
    await openRp(p); await enter(p, [8, 4]); await p.waitForTimeout(500);
    await p.evaluate(() => { const r = document.getElementById("rest"); if (r) r.hidden = true; });
    await p.click("#exs .pg-on .st-num.done >> nth=0"); await p.waitForSelector("#rps-clear");
    assert.deepEqual(await rows(p), [8, 4]);
    const top = () => p.evaluate(() => Math.round(document.getElementById("rps-save").getBoundingClientRect().top)); await p.waitForTimeout(300); const y2 = await top();
    await setRounds(p, [8]); assert.ok(Math.abs(await top() - y2) <= 1, "Save stays put on a done set too (2 → 1 round)");
    await setRounds(p, [8, 4, 2]); await p.click("#rps-save"); await p.waitForTimeout(400);
    assert.deepEqual(await p.evaluate(() => draft.ex[sessEx()[0].id][0].mini), [8, 4, 2], "edited");
    await p.click("#exs .pg-on .st-num.done >> nth=0"); await p.waitForSelector("#rps-clear");
    await p.click("#rps-clear"); await p.waitForTimeout(400);
    const row = await p.evaluate(() => draft.ex[sessEx()[0].id][0]);
    assert.equal(row.ok, false); assert.equal(row.mini, undefined);
  });

  await tc("blank weight: suggestion (greyed last weight) is used so the set still ticks; no suggestion → the sheet asks for the weight first", async ({ p }) => {
    const id = await p.evaluate(() => sessEx()[0].id);
    // no history, no weight: the sheet opens WITHOUT a keypad on top (user 2026-12-17: it popped up at once); Save waits for a weight and asks for it
    await p.click("#exs .pg-on .st-num:not(.done)"); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => !document.getElementById("gen-sheet").hidden && !!document.getElementById("rps-kg")), true, "sheet opens");
    assert.equal(await p.evaluate(() => document.getElementById("pad").hidden), true, "no keypad pops up on open");
    await p.click("#rps-save"); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(id => draft.ex[id][0].ok, id), false, "blank weight: Save refused");
    assert.equal(await p.evaluate(() => !document.getElementById("pad").hidden), true, "pad asks again");
    await p.evaluate(() => { padClose(); closeGen(); }); await p.waitForTimeout(200);
    // with a last session the blank box shows a suggestion: use it
    await p.evaluate(id => { const d = new Date(); d.setDate(d.getDate() - 5); localStorage.setItem("gymlog", JSON.stringify([{ date: d.toISOString().slice(0, 10), prog: draft.prog, ex: { [id]: [{ kg: 14, reps: 8 }, { kg: 16, reps: 8 }] }, names: {}, dur: 3000 }])); }, id);
    await p.reload(); await p.waitForFunction(() => typeof startPlanItem === "function");
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); }); await p.waitForTimeout(900);
    await p.evaluate(id => { draft.ex[id].forEach(r => r.kg = ""); save("gymdraft", draft); renderEx(); }, id); await p.waitForTimeout(300);
    await openRp(p, true); await enter(p, [8, 7]); await p.waitForTimeout(600);
    const r = await p.evaluate(id => ({ row: draft.ex[id][0], chk: document.getElementById("ok-" + id + "-0").checked }), id);
    assert.equal(r.row.ok, true, "ticked"); assert.equal(+r.row.kg, 14, "suggested weight used"); assert.equal(r.row.reps, "15"); assert.equal(r.chk, true);
  });

  // share card = receipt (mock tab 82 design 4): helper draws one card and returns every fillText [text, y, width, maxWidth] + fonts
  const drawTexts = (p, log, units) => p.evaluate(async ({ log, units }) => { const seen = [], fonts = [], f = CanvasRenderingContext2D.prototype.fillText, u0 = window.uOf;
    CanvasRenderingContext2D.prototype.fillText = function (t, x, y, m) { seen.push([String(t), y, this.measureText(String(t)).width, m]); fonts.push(this.font); return f.apply(this, arguments); };
    if (units) window.uOf = id => units[id] || "kg";
    try { await drawCard(log); } finally { CanvasRenderingContext2D.prototype.fillText = f; window.uOf = u0; } return { seen, fonts, txt: seen.map(q => q[0]) }; }, { log, units });

  await tc("share card: a rest-pause set reads 'kg × total' + 'RP 8+4+3+2'; rounds only when they add up to the total", async ({ p }) => {
    const { txt } = await drawTexts(p, { date: "2026-12-13", prog: "Push A", dur: 0, names: { a: "A", b: "B" }, ex: { a: [{ kg: 40, reps: 17, mini: [8, 4, 3, 2] }, { kg: 40, reps: 9, mini: [5, 3] }], b: [{ kg: 20, reps: 12 }, { kg: 20, reps: 12, mini: [6, 5] }] } });
    assert.ok(txt.includes("40 kg × 17") && txt.includes("RP 8+4+3+2"), txt.join(" | ")); assert.ok(txt.includes("40 kg × 9"));
    assert.equal(txt.filter(x => x.startsWith("RP ")).length, 1, "5+3 ≠ 9 and 6+5 ≠ 12 → no RP"); assert.equal(txt.filter(x => x === "20 kg × 12").length, 2);
  });

  await tc("share card: rounds with their own weights → range in the line, every round on the right", async ({ p }) => {
    const { txt } = await drawTexts(p, { date: "2026-12-13", prog: "Push A", dur: 0, names: { a: "A" }, ex: { a: [{ kg: 40, reps: 10, mini: [5, 3, 2], miniKg: [40, 40, 35] }, { kg: 40, reps: 10, mini: [5, 3, 2], miniKg: [40, 37.5, 35] }] } });
    assert.equal(txt.filter(x => x === "35–40 kg × 10").length, 2, txt.join(" | "));
    assert.ok(txt.includes("RP 40×5+40×3+35×2") && txt.includes("RP 40×5+37.5×3+35×2"));
  });

  await tc("share card: shipped font weights only; no zero padding; same weight every round → 'RP 5+2'; totals + time", async ({ p }) => {
    const r = await drawTexts(p, { date: "2026-12-13", prog: "Push A", dur: 1800, names: { a: "A", b: "B" }, ex: { a: [{ kg: 5, reps: 9 }, { kg: 40, reps: 7, mini: [5, 2], miniKg: [40, 40] }], b: [{ kg: 20, reps: 5 }] } });
    assert.equal(r.fonts.filter(x => /\b(bold|bolder|[6-9]00)\b.*Plex Mono/.test(x)).length, 0, "no Plex Mono weight above 500 (only 400/500 ship)");
    assert.ok(r.txt.includes("5 kg × 9") && !r.txt.some(x => / 0\d/.test(x) && / × /.test(x)), r.txt.join(" | "));
    assert.ok(r.txt.includes("40 kg × 7") && r.txt.includes("RP 5+2"));
    assert.ok(r.txt.includes("325 kg") && r.txt.includes("100 kg") && r.txt.includes("425 KG"), "volume per exercise + total");
    assert.ok(r.txt.includes("3") && r.txt.includes("2") && r.txt.some(x => x.endsWith("·  30:00")), "sets, exercises and time");
  });

  await tc("share card: lb sets carry the unit (rounds too); bodyweight reads BW", async ({ p }) => {
    const { txt } = await drawTexts(p, { date: "2026-12-13", prog: "Push A", dur: 0, names: { a: "A", b: "B" }, ex: { a: [{ kg: 45.36, reps: 5 }, { kg: 45.36, reps: 10, mini: [5, 5], miniKg: [45.36, 40.82] }], b: [{ kg: 0, reps: 12 }, { kg: 0, reps: 7, mini: [5, 2] }] } }, { a: "lb" });
    assert.ok(txt.includes("100 lb × 5") && txt.includes("90–100 lb × 10") && txt.includes("RP 100×5+90×5"), txt.join(" | "));
    assert.ok(txt.includes("BW × 12") && txt.includes("BW × 7") && txt.includes("RP 5+2"));
  });

  await tc("share card: a long session shrinks and stays inside the Story safe area; '+n more' only when it cannot fit", async ({ p }) => {
    const mk = (n, sets) => { const ex = {}, names = {}; for (let i = 0; i < n; i++) { names["e" + i] = "Exercise number " + i + " with a fairly long name"; ex["e" + i] = Array.from({ length: sets }, () => ({ kg: 60, reps: 8 })); } return { date: "2026-12-13", prog: "Push A", dur: 3600, names, ex }; };
    for (const [k, n, sets, more] of [["fits", 4, 3, false], ["long", 9, 4, false], ["huge", 30, 6, true]]) {
      const { seen, txt } = await drawTexts(p, mk(n, sets));
      const ys = seen.map(q => q[1]); assert.ok(Math.min(...ys) >= 210 && Math.max(...ys) <= 1710, k + ": text inside y 210–1710");
      assert.equal(txt.some(x => /^\+\d+ more$/.test(x)), more, k);
      const bad = seen.filter(([, , w, m]) => m != null && w > m + 0.5); assert.deepEqual(bad, [], k + ": no text squeezed");
      const dash = seen.find(([t]) => /^(- )+-$/.test(t)); assert.ok(dash && dash[2] <= 848.5, k + ": dashed rule fits the paper");
    }
    const short = await drawTexts(p, mk(4, 3)), long = await drawTexts(p, mk(9, 4));
    assert.ok(!short.txt.some(t => /^\s*\d+–\d+$/.test(t)), "a session that fits keeps one line per set");
    assert.ok(long.txt.includes("  1–4") && long.txt.filter(t => t === "60 kg × 8").length === 9, "a long session groups identical sets: '1–4  60 kg × 8'");
  });

  await tc("share card: Thai words use the shipped Thai face; the file parses on older Safari (no lookbehind)", async ({ p }) => {
    const r = await p.evaluate(async () => { const out = [], f = CanvasRenderingContext2D.prototype.fillText, l0 = lang, fl = document.fonts.load, asked = []; lang = "th";
      document.fonts.load = function (font, ...a) { asked.push(font); return fl.call(this, font, ...a); };
      CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { if (/[\u0E00-\u0E7F]/.test(String(t))) out.push(this.font); return f.call(this, t, ...a); };
      try { await drawCard({ date: "2026-12-13", prog: "Push A", dur: 600, names: { a: "สควอท" }, ex: { a: [{ kg: 60, reps: 5 }] } }); } finally { CanvasRenderingContext2D.prototype.fillText = f; lang = l0; document.fonts.load = fl; } return { fonts: out, asked }; });
    assert.ok(r.asked.some(f => /^500 .*IBM Plex Mono.*IBM Plex Sans Thai/.test(f)) && r.asked.some(f => /^700 .*IBM Plex Sans Thai/.test(f)), "card faces are loaded before drawing: " + r.asked.join(" | "));
    assert.ok(r.fonts.length >= 4, "date, labels, thank-you are Thai"); assert.ok(r.fonts.every(f => /IBM Plex Sans Thai/.test(f)), r.fonts.join(" | "));
    const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "public/js/share-ui.js"), "utf8");
    assert.ok(!/\(\?<[=!]/.test(src), "no regex lookbehind (Safari < 16.4 rejects the whole file)");
  });

  await tc("Cancel | ✓ Save bar stays after edits; max 8 rounds; shared EN words untouched", async ({ p }) => {
    await openRp(p);
    const bar = () => p.evaluate(() => { const b = document.querySelector("#gen-body .sheet-act"); return b ? { n: b.querySelectorAll("button").length, cancel: !!b.querySelector("[data-gen-close]"), tick: /^\s*✓/.test(document.getElementById("rps-save").textContent) } : null; });
    const before = await bar();
    await p.click('#gen-body [data-p="0"]'); await setRounds(p, [9, 4]);
    assert.deepEqual(await bar(), before); assert.deepEqual(before, { n: 2, cancel: true, tick: true });
    await setRounds(p, [9, 8, 7, 6, 5, 4, 3, 2]);
    assert.equal(await p.evaluate(() => !document.getElementById("rps-add")), true, "no add button at 8 rounds");
    const en = await p.evaluate(() => ({ del: EN["ลบ"], reps: EN["ครั้ง"], goal: EN["เป้า"] }));
    assert.notEqual(en.del, "Remove round"); assert.equal(en.reps, "Reps", "shared EN word unchanged"); assert.notEqual(en.goal, "target");
    assert.equal(await p.evaluate(() => EN["ครั้ง_r"]), "reps");
    await p.evaluate(() => { lang = "th"; }); await p.click('#gen-body [data-m="0"]');
    const th = await p.textContent("#gen-body .rps");   // Thai mode shows the plain words (t() drops the _r suffix)
    assert.match(th, /เป้า \d/); assert.match(th, / ครั้ง/); assert.doesNotMatch(th, /_r|ครั้งรวม|เป้าครั้ง/);
  });

  await tc("share card: a long rounds line moves under its set instead of overlapping", async ({ p }) => {
    const m = [12, 11, 10, 10, 10, 10, 10, 10];
    const { seen } = await drawTexts(p, { date: "2026-12-13", prog: "Push A", dur: 0, names: { a: "A" }, ex: { a: [{ kg: 40, reps: 83, mini: m, miniKg: [40, 37.5, 35, 32.5, 30, 27.5, 25, 22.5] }] } });
    const left = seen.find(q => q[0] === "22.5–40 kg × 83"), rp = seen.filter(q => /^RP 40×12\+|^\d+(\.\d)?×\d+/.test(q[0]));
    assert.ok(left && rp.length > 1, seen.map(q => q[0]).join(" | ")); assert.ok(rp.every(q => q[1] > left[1]), "rounds on their own lines under the set");
    assert.equal(rp.map(q => q[0]).join(""), "RP 40×12+37.5×11+35×10+32.5×10+30×10+27.5×10+25×10+22.5×10", "every round, broken after a +");
    assert.ok(rp.every(q => q[2] <= q[3] + 0.5), "each line fits");
  });

  await tc("live clock hh:mm:ss on the sheet ticks every second; stops when the sheet closes", async ({ p }) => {
    await openRp(p);
    const a = (await p.textContent("#rps-clock")).trim();
    assert.match(a, /^\d{2}:\d{2}:\d{2}$/, "hh:mm:ss");
    const now = await p.evaluate(() => { const d = new Date(), z = n => String(n).padStart(2, "0"); return z(d.getHours()) + ":" + z(d.getMinutes()); });
    assert.ok(a.startsWith(now) || a.slice(0, 5) <= now, "device local time");
    await p.waitForTimeout(1300);
    assert.notEqual((await p.textContent("#rps-clock")).trim(), a, "ticks");
    await p.click('#gen-body [data-p="0"]');   // re-render keeps the clock running
    const b = (await p.textContent("#rps-clock")).trim(); await p.waitForTimeout(1200);
    assert.notEqual((await p.textContent("#rps-clock")).trim(), b, "still ticks after a re-render");
    // closing: the next tick sees the sheet hidden and schedules nothing more
    await p.evaluate(() => { window.__clk = 0; const st = window.setTimeout; window.setTimeout = function (f, ms, ...a) { if (ms >= 5 && ms <= 1005 && String(f).includes("tick")) window.__clk++; return st.call(this, f, ms, ...a); }; });
    await p.evaluate(() => closeGen()); await p.waitForTimeout(1300); const n1 = await p.evaluate(() => window.__clk);
    await p.waitForTimeout(2200); assert.equal(await p.evaluate(() => window.__clk), n1, "no more ticks after close");
    assert.ok(n1 <= 1, "stops by the next second");
  });

  await tc("weight row on the sheet: prefilled, − / + by 2.5 kg, Save writes it to the set; Cancel keeps the old weight", async ({ p }) => {
    await openRp(p);
    const id = await p.evaluate(() => sessEx()[0].id);
    assert.equal(await p.inputValue("#rps-kg"), "40", "prefilled from the set");
    assert.doesNotMatch(await p.textContent("#gen-body .rps-sub"), /40/, "weight not repeated in the subtitle");
    await p.click("#rps-kg-p"); await p.click("#rps-kg-p"); assert.equal(await p.inputValue("#rps-kg"), "45");
    await p.click("#rps-kg-m"); assert.equal(await p.inputValue("#rps-kg"), "42.5");
    await p.click('#gen-body [data-p="0"]'); assert.equal(await p.inputValue("#rps-kg"), "42.5", "kept across a re-render");
    await p.click('#gen-body [data-gen-close]'); await p.waitForTimeout(200);
    assert.equal(+(await p.evaluate(id => draft.ex[id][0].kg, id)), 40, "Cancel: unchanged");
    await openRp(p, true); assert.equal(await p.inputValue("#rps-kg"), "40");
    await p.click("#rps-kg-p"); await enter(p, [8, 4]); await p.waitForTimeout(500);
    const r = await p.evaluate(id => ({ row: draft.ex[id][0], box: document.getElementById("kg-" + id + "-0").value }), id);
    assert.equal(+r.row.kg, 42.5, "saved weight"); assert.equal(r.box, "42.5"); assert.equal(r.row.ok, true); assert.deepEqual(r.row.mini, [8, 4]); assert.equal(r.row.reps, "12");
  });

  await tc("weight row: tap value opens the number pad and its value comes back; cleared weight blocks Save; lb steps by 5", async ({ p }) => {
    await openRp(p);
    const id = await p.evaluate(() => sessEx()[0].id);
    await p.click("#rps-kg"); await p.waitForFunction(() => !document.getElementById("pad").hidden);
    await p.evaluate(() => { pad.v = 50; pad.dirty = true; padClose(); }); await p.waitForTimeout(150);
    assert.equal(await p.inputValue("#rps-kg"), "50", "pad value lands in the row");
    await p.click('#gen-body [data-p="0"]'); assert.equal(await p.inputValue("#rps-kg"), "50", "kept in state");
    await p.click("#rps-kg"); await p.waitForFunction(() => !document.getElementById("pad").hidden);
    await p.click("#pad-clear"); await p.waitForTimeout(150);
    assert.equal(await p.inputValue("#rps-kg"), "");
    await p.click("#rps-save"); await p.waitForTimeout(250);
    const r = await p.evaluate(id => ({ open: !!document.querySelector("#gen-body .rps"), pad: !document.getElementById("pad").hidden, ok: !!draft.ex[id][0].ok, kg: draft.ex[id][0].kg }), id);
    assert.equal(r.open, true, "sheet stays open"); assert.equal(r.pad, true, "asks for the weight"); assert.equal(r.ok, false); assert.equal(+r.kg, 40, "set weight untouched");
    await p.evaluate(() => padClose()); await p.evaluate(() => closeGen());
    await p.evaluate(() => { sessEx()[0].u = "lb"; renderEx(); }); await p.waitForTimeout(200);
    await openRp(p, true); const v0 = +(await p.inputValue("#rps-kg")); await p.click("#rps-kg-p");
    assert.equal(+(await p.inputValue("#rps-kg")), v0 + 5, "lb step 5");
    assert.match(await p.textContent("#gen-body .rps-li2 .rps-rl"), /lb/);
  });

  await tc("each round is a pair [kg × reps]: + add round copies the last weight; different weights saved as miniKg and summed in volume", async ({ p }) => {
    await openRp(p);
    await p.click("#rps-add"); await p.click("#rps-add");
    const kgs = () => p.evaluate(() => [...document.querySelectorAll("#gen-body .rps-rows .rps-kgv")].map(x => +x.value));
    assert.deepEqual(await kgs(), [40, 40, 40], "new round copies the weight before it");
    await p.click('#gen-body [data-km="2"]'); await p.click('#gen-body [data-km="2"]');
    assert.deepEqual(await kgs(), [40, 40, 35], "round 3 steps down on its own");
    await setRounds(p, [6, 3, 2]); await p.click("#rps-save"); await p.waitForTimeout(400);
    const id = await p.evaluate(() => sessEx()[0].id);
    const row = await p.evaluate(id => draft.ex[id][0], id);
    assert.equal(+row.kg, 40); assert.deepEqual(row.mini, [6, 3, 2]); assert.deepEqual(row.miniKg, [40, 40, 35]);
    assert.equal(await p.evaluate(id => setVol(draft.ex[id][0]), id), 40 * 9 + 35 * 2, "volume = sum of kg × reps per round");
    assert.match(await p.evaluate(() => document.querySelector("#exs .pg-on .rps-cap").textContent), /40×6 \+ 40×3 \+ 35×2/);
    const rec = await p.evaluate(id => newWorkoutRecord(DAY, draft.prog).ex[id][0], id);
    assert.deepEqual(rec.miniKg, [40, 40, 35], "log keeps the weights per round");
    await p.evaluate(id => { const k = document.getElementById("kg-" + id + "-0"); k.value = "45"; k.dispatchEvent(new Event("input", { bubbles: true })); }, id);
    assert.equal(await p.evaluate(id => draft.ex[id][0].miniKg, id), undefined, "typing the set weight drops the per-round weights");
  });

  await tc("same weight in every round → no miniKg; 'same as last time' brings back the weights too", async ({ p }) => {
    const id = await p.evaluate(() => sessEx()[0].id);
    await openRp(p); await enter(p, [8, 4]); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(id => draft.ex[id][0].miniKg, id), undefined, "one weight for all rounds stays as kg only");
    await p.evaluate(id => { logs.push({ date: "2026-01-01", prog: draft.prog, ex: { [id]: [{ kg: 40, reps: 12, mini: [8, 4], miniKg: [40, 37.5] }, { kg: 40, reps: 12, mini: [8, 4], miniKg: [40, 37.5] }] }, names: {}, dur: 3000 }); }, id);
    await p.evaluate(() => { const r = document.getElementById("rest"); if (r) r.hidden = true; });
    await openRp(p);
    assert.match(await p.textContent("#rps-last"), /40×8 \+ 37\.5×4/);
    await p.click("#rps-last");
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll("#gen-body .rps-rows .rps-kgv")].map(x => +x.value)), [40, 37.5]);
  });

  await tc("lb: per-round weights survive the kg↔lb round trip (round 1 = the stored kg); ✕ drops that round's weight; cancel set clears miniKg", async ({ p }) => {
    const id = await p.evaluate(() => sessEx()[0].id);
    await p.evaluate(id => { draft.ex[id].forEach(r => { r.kg = 40; }); sessEx()[0].u = "lb"; renderEx(); }, id); await p.waitForTimeout(200);
    await openRp(p, true);
    await p.click("#rps-add"); await p.click("#rps-add"); await p.click('#gen-body [data-km="1"]');
    const k0 = +(await p.inputValue("#rps-kg"));
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll("#gen-body .rps-rows .rps-kgv")].map(x => +x.value)), [k0, k0 - 5, k0]);
    await p.click('#gen-body [data-x="2"]');
    assert.equal(await p.evaluate(() => document.querySelectorAll("#gen-body .rps-rows .rps-kgv").length), 2, "✕ removes the round with its weight");
    await setRounds(p, [6, 3]); await p.click("#rps-save"); await p.waitForTimeout(400);
    const row = await p.evaluate(id => draft.ex[id][0], id);
    assert.equal(+row.kg, 40, "stored kg untouched"); assert.equal(row.miniKg.length, 2); assert.equal(+row.miniKg[0], 40);
    assert.ok(row.miniKg[1] < 40, "round 2 lighter");
    assert.equal(await p.evaluate(id => miniKgOk(draft.ex[id][0]), id), true, "valid → caption / volume / log keep the weights");
    await p.evaluate(() => { const r = document.getElementById("rest"); if (r) r.hidden = true; });
    await p.click("#exs .pg-on .st-num.done >> nth=0"); await p.waitForSelector("#rps-clear");
    await p.click("#rps-clear"); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(id => draft.ex[id][0].miniKg, id), undefined, "cancel set clears miniKg");
  });

  await tc("sheet: no horizontal overflow, buttons >= 44px", async ({ p }) => {
    await openRp(p);
    const r = await p.evaluate(() => ({ hs: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll("#gen-body .rps button")].filter(b => b.getBoundingClientRect().height && b.getBoundingClientRect().height < 44).map(b => b.id || b.className) }));
    assert.equal(r.hs, false); assert.deepEqual(r.small, []);
  });

  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("PASS");
})();
