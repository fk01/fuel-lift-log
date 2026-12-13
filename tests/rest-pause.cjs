// Rest-pause set (mock tab 58): rounds 8+4+3+2 with a short rest count as ONE set. Run: node tests/rest-pause.cjs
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

  const roundIn = async (p, n) => { await p.evaluate(n => { const i = document.getElementById("rps-in"); i.value = n; i.dispatchEvent(new Event("input", { bubbles: true })); }, n); };
  const logRound = async (p, n) => { await roundIn(p, n); await p.click("#rps-log"); };
  const setKg = async p => { await p.evaluate(() => { const e = sessEx()[0]; for (let i = 0; i < draft.ex[e.id].length; i++) { const k = document.getElementById("kg-" + e.id + "-" + i); k.value = "40"; k.dispatchEvent(new Event("input", { bubbles: true })); } }); };
  const openRp = async (p, keepKg) => { if (!keepKg) await setKg(p); await p.click("#exs .pg-on .st-num:not(.done)"); await p.waitForSelector("#gen-sheet:not([hidden]) #rps-in"); };

  await tc("tap set number opens Rest-pause; no right circle, no bar button, no tick-all; later sets locked", async ({ p }) => {
    const s = await p.evaluate(() => { const c = document.querySelector("#exs .ex.pg-on"), n = [...c.querySelectorAll(".st-num")], ok = c.querySelector(".ls-n"); const r = n[0].getBoundingClientRect(); return { n: n.length, h: r.height, w: r.width, okHidden: getComputedStyle(ok).display === "none", btn: !!c.querySelector(".ls-rp"), locked: n.slice(1).every(x => x.classList.contains("locked")), first: !n[0].classList.contains("locked") }; });
    assert.ok(s.n >= 2); assert.ok(s.h >= 44 && s.w >= 44, "44px target"); assert.ok(s.okHidden, "right circle hidden"); assert.equal(s.btn, false, "no separate button");
    assert.ok(s.locked && s.first, "only the first unticked set is open");
    await p.click("#exs .pg-on .st-num >> nth=2", { force: true }); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => !document.getElementById("rps-in")), true, "locked set does not open the sheet");
    assert.match(await p.evaluate(() => document.getElementById("toast")?.textContent || document.body.textContent), /ทำเซ็ต 1 ก่อน|Do set 1 first/);
    await openRp(p);
    assert.match(await p.textContent("#gen-body .rps-sub"), /1/, "set 1 is the first unticked set");
  });

  await tc("8+7+6+2: ONE set, reps = 23, mini saved, ticked, caption, full rest only after finish", async ({ p }) => {
    await openRp(p);
    assert.equal(await p.isDisabled("#rps-log"), false, "round 1 is prefilled with the target reps");
    assert.equal(await p.inputValue("#rps-in"), "5", "prefilled with program target");
    await logRound(p, 8);
    await p.waitForSelector("#rps-t");
    assert.equal(await p.evaluate(() => document.getElementById("rest").hidden), true, "no full rest page between rounds");
    assert.match(await p.textContent("#rps-t"), /^0:(09|10)$/);
    await p.click("#rps-skip"); await logRound(p, 7); await p.click("#rps-skip"); await logRound(p, 6); await p.click("#rps-skip");
    await roundIn(p, 2); await p.click("#rps-end"); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const e = sessEx()[0], row = draft.ex[e.id][0]; return { reps: row.reps, mini: row.mini, ok: row.ok, sets: draft.ex[e.id].length, ticked: draft.ex[e.id].filter(x => x.ok).length, rest: !document.getElementById("rest").hidden, cap: document.querySelector("#exs .pg-on .rps-cap")?.textContent.trim() }; });
    assert.equal(r.reps, "23"); assert.deepEqual(r.mini, [8, 7, 6, 2]); assert.equal(r.ok, true);
    assert.equal(r.ticked, 1, "counts as one set"); assert.equal(r.rest, true, "the normal rest page starts after the set");
    assert.match(r.cap, /8\+7\+6\+2/);
  });

  await tc("saved workout log keeps total reps and mini; editing reps drops the caption", async ({ p }) => {
    await openRp(p); await logRound(p, 5); await p.click("#rps-skip"); await roundIn(p, 3); await p.click("#rps-end"); await p.waitForTimeout(400);
    const rec = await p.evaluate(() => { const e = sessEx()[0]; return newWorkoutRecord(DAY, draft.prog).ex[e.id][0]; });
    assert.equal(rec.reps, 8); assert.deepEqual(rec.mini, [5, 3]);
    await p.evaluate(() => { const e = sessEx()[0], i = document.getElementById("rp-" + e.id + "-0"); i.value = "9"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    const rec2 = await p.evaluate(() => { const e = sessEx()[0]; return newWorkoutRecord(DAY, draft.prog).ex[e.id][0]; });
    assert.equal(rec2.reps, 9); assert.equal(rec2.mini, undefined, "mini dropped when it no longer adds up");
    await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => document.querySelectorAll("#exs .pg-on .rps-cap").length), 0, "caption hidden when stale");
  });

  await tc("undo last round, rest chip cycles; done set reopens as edit and 'ยกเลิกเซ็ตนี้' unticks it", async ({ p }) => {
    await openRp(p); await logRound(p, 6); await p.click("#rps-skip");
    assert.equal(await p.isHidden("#rps-undo"), false);
    await p.click("#rps-undo");
    assert.equal(await p.evaluate(() => document.querySelector("#gen-body .rps-chip")), null, "round removed");
    await p.click("#rps-rest"); assert.match(await p.textContent("#rps-rest"), /15s/);
    assert.equal(await p.evaluate(() => localStorage.getItem("rprest")), "15");
    await logRound(p, 8); await p.click("#rps-skip"); await roundIn(p, 4); await p.click("#rps-end"); await p.waitForTimeout(500);
    await p.evaluate(() => { const r = document.getElementById("rest"); if (r) r.hidden = true; });
    await p.click("#exs .pg-on .st-num.done >> nth=0"); await p.waitForSelector("#rps-clear");
    assert.equal(await p.evaluate(() => [...document.querySelectorAll("#gen-body .rps-chip b")].map(x => x.textContent).join("+")), "8+4");
    await p.click("#rps-clear"); await p.waitForTimeout(400);
    const row = await p.evaluate(() => draft.ex[sessEx()[0].id][0]);
    assert.equal(row.ok, false); assert.equal(row.mini, undefined);
  });

  await tc("dismissing the sheet mid-rest keeps the rounds; reopening resumes; typed total clears mini", async ({ p }) => {
    await openRp(p); await logRound(p, 8); await p.click("#rps-skip"); await logRound(p, 6);
    await p.evaluate(() => closeGen()); await p.waitForTimeout(400);
    await openRp(p);
    assert.equal(await p.evaluate(() => [...document.querySelectorAll("#gen-body .rps-chip b")].map(x => x.textContent).join("+")), "8+6", "rounds resumed");
    await roundIn(p, 2); await p.click("#rps-end"); await p.waitForTimeout(400);
    assert.deepEqual(await p.evaluate(() => draft.ex[sessEx()[0].id][0].mini), [8, 6, 2]);
    await p.evaluate(() => { const i = document.getElementById("rp-" + sessEx()[0].id + "-0"); i.value = "14"; i.dispatchEvent(new Event("input", { bubbles: true })); i.value = "14"; });
    assert.equal(await p.evaluate(() => draft.ex[sessEx()[0].id][0].mini), undefined, "typed total clears mini (14 again would not resurrect it)");
  });

  await tc("blank weight: suggestion (greyed last weight) is used so the set still ticks; no suggestion → asks for weight first", async ({ p }) => {
    const id = await p.evaluate(() => sessEx()[0].id);
    // no history, no weight: the weight pad opens instead of a sheet that cannot tick
    await p.click("#exs .pg-on .st-num:not(.done)"); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => !document.getElementById("pad").hidden), true, "weight pad opens");
    assert.equal(await p.evaluate(() => document.getElementById("gen-sheet").hidden || !document.getElementById("rps-in")), true, "no sheet");
    await p.evaluate(() => { padClose(); });
    // with a last session the blank box shows a suggestion: use it
    await p.evaluate(id => { const d = new Date(); d.setDate(d.getDate() - 5); localStorage.setItem("gymlog", JSON.stringify([{ date: d.toISOString().slice(0, 10), prog: draft.prog, ex: { [id]: [{ kg: 14, reps: 8 }, { kg: 16, reps: 8 }] }, names: {}, dur: 3000 }])); }, id);
    await p.reload(); await p.waitForFunction(() => typeof startPlanItem === "function");
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); }); await p.waitForTimeout(900);
    await p.evaluate(id => { draft.ex[id].forEach(r => r.kg = ""); save("gymdraft", draft); renderEx(); }, id); await p.waitForTimeout(300);
    await openRp(p, true); await logRound(p, 8); await p.click("#rps-skip"); await roundIn(p, 7); await p.click("#rps-end"); await p.waitForTimeout(600);
    const r = await p.evaluate(id => ({ row: draft.ex[id][0], chk: document.getElementById("ok-" + id + "-0").checked }), id);
    assert.equal(r.row.ok, true, "ticked"); assert.equal(+r.row.kg, 14, "suggested weight used"); assert.equal(r.row.reps, "15"); assert.equal(r.chk, true);
  });

  await tc("a round under 5 reps ends the set at once (button says so; no rest between rounds)", async ({ p }) => {
    await openRp(p); await logRound(p, 8); await p.click("#rps-skip");
    await roundIn(p, 5); assert.match(await p.textContent("#rps-log"), /ทำเสร็จ · พัก|Done · rest/, "5 reps keeps going");
    await roundIn(p, 4); assert.match(await p.textContent("#rps-log"), /ไม่ถึง 5 ครั้ง · จบเซ็ต|Under 5 reps/, "under 5 relabels the main button");
    await p.click("#rps-log"); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ row: draft.ex[sessEx()[0].id][0], sheet: !!document.getElementById("rps-t") }));
    assert.equal(r.row.ok, true); assert.equal(r.row.reps, "12"); assert.deepEqual(r.row.mini, [8, 4]); assert.equal(r.sheet, false, "no round rest after the last round");
  });

  await tc("sheet: no horizontal overflow, buttons >= 44px", async ({ p }) => {
    await openRp(p); await logRound(p, 8);
    const r = await p.evaluate(() => ({ hs: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll("#gen-body .rps button")].filter(b => b.getBoundingClientRect().height && b.getBoundingClientRect().height < 44).map(b => b.id) }));
    assert.equal(r.hs, false); assert.deepEqual(r.small, []);
  });

  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("PASS");
})();
