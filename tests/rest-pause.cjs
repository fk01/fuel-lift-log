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
  const openRp = async (p, keepKg) => { if (!keepKg) await setKg(p); await p.click("#exs .pg-on .ls-rp"); await p.waitForSelector("#gen-sheet:not([hidden]) #rps-in"); };

  await tc("Rest-pause button sits under + / − row, target >= 44px, opens the sheet for the first unticked set", async ({ p }) => {
    const s = await p.evaluate(() => { const c = document.querySelector("#exs .ex.pg-on"), b = c.querySelector(".ls-bar .ls-rp"), a = c.querySelector(".ls-add"), rb = b.getBoundingClientRect(), ra = a.getBoundingClientRect(); return { below: rb.top >= ra.bottom - 1, h: rb.height, w: rb.width }; });
    assert.ok(s.below, "own row under + เพิ่มเซ็ต"); assert.ok(s.h >= 44 && s.w >= 44, "44px target");
    await openRp(p);
    assert.match(await p.textContent("#gen-body .rps-sub"), /1/, "set 1 is the first unticked set");
  });

  await tc("8+4+3+2: ONE set, reps = 17, mini saved, ticked, caption, full rest only after finish", async ({ p }) => {
    await openRp(p);
    assert.equal(await p.isDisabled("#rps-log"), true, "round button needs reps first");
    await logRound(p, 8);
    await p.waitForSelector("#rps-t");
    assert.equal(await p.evaluate(() => document.getElementById("rest").hidden), true, "no full rest page between rounds");
    assert.match(await p.textContent("#rps-t"), /^0:(09|10)$/);
    await p.click("#rps-skip"); await logRound(p, 4); await p.click("#rps-skip"); await logRound(p, 3); await p.click("#rps-skip");
    await roundIn(p, 2); await p.click("#rps-end"); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const e = sessEx()[0], row = draft.ex[e.id][0]; return { reps: row.reps, mini: row.mini, ok: row.ok, sets: draft.ex[e.id].length, ticked: draft.ex[e.id].filter(x => x.ok).length, rest: !document.getElementById("rest").hidden, cap: document.querySelector("#exs .pg-on .rps-cap")?.textContent.trim() }; });
    assert.equal(r.reps, "17"); assert.deepEqual(r.mini, [8, 4, 3, 2]); assert.equal(r.ok, true);
    assert.equal(r.ticked, 1, "counts as one set"); assert.equal(r.rest, true, "the normal rest page starts after the set");
    assert.match(r.cap, /8\+4\+3\+2/);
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

  await tc("undo last round, rest length chip cycles, plain sets still log normally", async ({ p }) => {
    await openRp(p); await logRound(p, 6); await p.click("#rps-skip");
    assert.equal(await p.isHidden("#rps-undo"), false);
    await p.click("#rps-undo");
    assert.equal(await p.evaluate(() => document.querySelector("#gen-body .rps-chip")), null, "round removed");
    await p.click("#rps-rest"); assert.match(await p.textContent("#rps-rest"), /15s/);
    assert.equal(await p.evaluate(() => localStorage.getItem("rprest")), "15");
    await p.evaluate(() => closeGen());
    await p.evaluate(() => { const e = sessEx()[0]; const ok = document.getElementById("ok-" + e.id + "-0"); ok.click(); });
    const row = await p.evaluate(() => { const e = sessEx()[0]; return draft.ex[e.id][0]; });
    assert.equal(row.ok, true); assert.equal(row.mini, undefined, "normal set has no mini");
  });

  await tc("dismissing the sheet mid-rest keeps the rounds; reopening resumes; typed total clears mini", async ({ p }) => {
    await openRp(p); await logRound(p, 8); await p.click("#rps-skip"); await logRound(p, 4);
    await p.evaluate(() => closeGen()); await p.waitForTimeout(400);
    await openRp(p);
    assert.equal(await p.evaluate(() => [...document.querySelectorAll("#gen-body .rps-chip")].map(x => x.textContent).join("+")), "8+4", "rounds resumed");
    await roundIn(p, 2); await p.click("#rps-end"); await p.waitForTimeout(400);
    assert.deepEqual(await p.evaluate(() => draft.ex[sessEx()[0].id][0].mini), [8, 4, 2]);
    await p.evaluate(() => { const i = document.getElementById("rp-" + sessEx()[0].id + "-0"); i.value = "14"; i.dispatchEvent(new Event("input", { bubbles: true })); i.value = "14"; });
    assert.equal(await p.evaluate(() => draft.ex[sessEx()[0].id][0].mini), undefined, "typed total clears mini (14 again would not resurrect it)");
  });

  await tc("blank weight: suggestion (greyed last weight) is used so the set still ticks; no suggestion → asks for weight first", async ({ p }) => {
    const id = await p.evaluate(() => sessEx()[0].id);
    // no history, no weight: the weight pad opens instead of a sheet that cannot tick
    await p.click("#exs .pg-on .ls-rp"); await p.waitForTimeout(300);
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

  await tc("sheet: no horizontal overflow, buttons >= 44px", async ({ p }) => {
    await openRp(p); await logRound(p, 8);
    const r = await p.evaluate(() => ({ hs: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll("#gen-body .rps button")].filter(b => b.getBoundingClientRect().height && b.getBoundingClientRect().height < 44).map(b => b.id) }));
    assert.equal(r.hs, false); assert.deepEqual(r.small, []);
  });

  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("PASS");
})();
