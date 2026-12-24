// A workout program written by someone else is text, never code: markup in its names, equipment, unit, ids or reps must not reach
// the page as HTML. Ways in: pasted JSON (Ask AI), a shared link / community plan (openImport), and a bad one saved before the fix.
// Run: node tests/program-safe.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
// each fits the length its field is cut to on import: names 40-80, z / u 12, reps 16, place icon 4
const X = '<img src=x onerror=__x=1>', Q = '"><img src=x onerror=__x=1>', B = "<b q1=1>", A = '" q1=1 z="', I = "<q>";
const ex = [{ id: "e1" + Q, n: X + " one", z: B, u: B, g: B, s: 3, r: B }, { id: "e2" + Q, n: Q + " two", z: A, u: A, g: A, s: 2, r: A }, { id: "e3", n: "Curl & press < 10", z: "🔩", u: "lb", s: 1, r: "8-12" }];
const LINK = { v: 1, place: { name: X, icon: I, eq: ["db"] }, progs: [{ name: X, sub: X, ex: ex.map(({ id, n, s, r }) => ({ id, n, s, r })) }, { name: Q, sub: Q, ex: [{ id: "free" + Q, n: X + " no lib", s: 2, r: "8" }] }], lib: ex };
const PASTE = { type: "weightgram.programs", version: 1, plan_name: X, programs: [{ name: X, place: X, days: [1], exercises: ex.map(e => ({ name: e.n, sets: 3, reps: e.r })) }, { name: Q, place: "gym", days: [2], exercises: [{ name: X + " solo", method: "myo_reps", sets: 1, reps: X, rest_sec: 40 }] }] };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
// records every HTML write that carries the plan's markup unescaped, with the line that wrote it (also when it is replaced at once)
const spy = () => { window.__bad = new Set();
  const look = h => { if (/<img src=x|<b q1|" q1=|<q>/.test(String(h))) { const at = new Error().stack.split("\n").filter(l => /\/js\//.test(l)).slice(0, 5).map(l => l.replace(/^.*\/js\//, "").replace(/\?v=\w+/, "").replace(/\)$/, "")).join(" < "); window.__bad.add(at); } };
  for (const k of ["innerHTML", "outerHTML"]) { const d = Object.getOwnPropertyDescriptor(Element.prototype, k); Object.defineProperty(Element.prototype, k, { ...d, set(v) { look(v); d.set.call(this, v); } }); }
  const ia = Element.prototype.insertAdjacentHTML; Element.prototype.insertAdjacentHTML = function (w, h) { look(h); return ia.call(this, w, h); }; };
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const open = async p => { await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => typeof openAICoach === "function" && typeof openImport === "function" && typeof openPlanView === "function", null, { timeout: 15000 }); await p.evaluate(() => { document.getElementById("login").hidden = true; }); };
  const tc = async (name, seed, fn) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [], probs = p.probs = new Set(); p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(spy);
    await p.addInitScript(s => { if (localStorage.getItem("scheme")) return; localStorage.setItem("scheme", "4"); localStorage.setItem("gymlog", "[]"); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v))); }, seed);
    try { await open(p); await fn(p); if (probs.size) throw new Error([...probs].join("\n")); if (errs.length) throw new Error("page errors: " + errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n").slice(0, 40).join("\n   ")); } finally { await ctx.close(); }
  };
  const clean = async (p, where) => { await p.waitForTimeout(80);
    const r = await p.evaluate(() => ({ ran: window.__x === 1, wrote: [...window.__bad], els: [...document.querySelectorAll('img[src="x"],[q1],q')].map(e => (e.closest("[id]") || document.body).id) }));
    if (r.ran || r.wrote.length || r.els.length) p.probs.add(`${where}: ${JSON.stringify(r)}`); };
  // every screen that shows a program, its exercises or their history
  const walk = async (p, tag) => { for (const lg of ["th", "en"]) {
    const go = async (name, fn, arg) => { const e = await p.evaluate(([src, arg]) => { try { (0, eval)("(" + src + ")")(arg); return ""; } catch (e) { return e.stack.split("\n").slice(0, 3).join(" "); } }, [fn.toString(), arg]); if (e) p.probs.add(`${name}: ${e}`); await p.waitForTimeout(30); };
    await go("start", lg => { lang = lg; homeSeg = "plan"; closeGen(); cancelProg(); logs.length = 0; window.__K = Object.keys(PROGS).filter(k => /img src=x/.test(PROGS[k].name)); window.__E = [...new Set(__K.flatMap(k => PROGS[k].ex.map(e => e.id)))]; curLoc = locOf(PROGS[__K[0]]); setDayMode("train"); pickLoc(curLoc); __K.forEach(k => planAdd(k)); renderAll(); }, lg);
    assert.ok(await p.evaluate(() => __K.length >= 2 && __E.length >= 3), "the programs are there");
    const tabs = async w => { for (const v of ["home", "gym", "stats", "body", "food", "more"]) await go(`${w}: ${v}`, v => show(v), v); await go(`${w}: week`, () => { show("home"); homeSeg = "week"; renderHome(); homeSeg = "plan"; renderHome(); }); };
    await tabs("planned");
    const n = await p.evaluate(() => __K.length);
    for (let i = 0; i < n; i++) {
      await go("program sheet", i => { openSheet(__K[i]); closeSheet(); }, i); await go("plan item", i => { openPlanItem(__K[i]); closeGen(); }, i);
      await go("move", i => { openProgMove(__K[i]); closeGen(); }, i); await go("switch", i => { openSwitchAsk(__K[i]); closeGen(); }, i);
      await go("missed workout", i => { wgBackfill(__K[i]); document.querySelectorAll("#gen-body [data-bfck]").forEach((_, j) => { const c = document.querySelectorAll("#gen-body [data-bfck]")[j]; if (c && c.getAttribute("aria-pressed") !== "true") c.click(); }); closeGen(); }, i);
      await go("manage one", i => { pmOnly = __K[i]; pmFromList = false; renderPM(); pmOnly = null; }, i);
      await go("workout", i => { cancelProg(); show("gym"); startPlanItem(__K[i], true); }, i); await p.waitForTimeout(120);
      // left running: the Resume card on Home, and the question before another program starts, both count its sets
      await go("home while it runs", () => { show("home"); renderHome(); if (!document.querySelector("#v-home [data-resume]")) throw new Error("no Resume card"); });
      await go("switch while it runs", i => { openSwitchAsk(__K[(i + 1) % __K.length]); closeGen(); }, i); await go("back to the workout", () => { show("gym"); renderGym(); });
      const m = await p.evaluate(() => sessEx().length);
      for (let j = 0; j < m; j++) {
        await go("one exercise", j => { goEx(j); renderEx(); }, j); await go("exercise menu", () => { document.querySelector("#exs .mk-more")?.click(); closeGen(); });
        await go("replace", j => { goEx(j); document.querySelector("#exs .wl-rep")?.click(); closeGen(); }, j); await go("how to", j => { const e = sessEx()[j]; openHowTo(e.id, e.n); closeGen(); openMusPick(e.id, e.n); closeGen(); }, j);
        await go("rest timer", j => { const e = sessEx()[j], rows = draft.ex[e.id] || []; rows.forEach(r => { r.kg = 20; r.reps = 8; }); if (!rows.length) return; startRest(e, 0, rows); startRest(e, rows.length - 1, rows); stopRest(); }, j); await p.waitForTimeout(420);
        // a set ticked with no reps typed takes them from the program's text: one set, then all
        await go("tick a set", j => { goEx(j); const e = sessEx()[j], rs = draft.ex[e.id] || []; rs.forEach(r => { r.kg = 20; r.reps = ""; r.ok = false; }); renderEx(); const c = document.getElementById(`ok-${e.id}-0`); if (c) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); } stopRest(); }, j);
        await go("tick all", j => { const e = sessEx()[j]; (draft.ex[e.id] || []).forEach(r => { r.reps = ""; r.ok = false; }); renderEx(); document.querySelector("#exs [data-all]")?.click(); stopRest(); renderEx(); }, j); await p.waitForTimeout(420);
        await go("edit exercise", j => { goEx(j); editId = sessEx()[j].id; renderEx(); editId = null; txCancel(); renderEx(); }, j);
      }
      // one exercise ticked, the others untouched: the sheet lists what will be skipped (closed again, nothing is saved)
      await go("finish early", () => { const es = sessEx(), n = logs.length; es.forEach((e, j) => { draft.ex[e.id] = [{ kg: 20, reps: j ? "" : 8, ok: !j }]; }); renderEx(); if (es.length < 2) return;
        document.getElementById("save-w").click(); const li = document.querySelectorAll("#gen-body .prog-ex li").length; if (document.getElementById("gen-sheet").hidden || !document.querySelector("#gen-body #fin-ok") || li !== es.length - 1 || logs.length !== n) throw new Error(`no finish sheet (${li} of ${es.length - 1} listed)`); });
      await go("sheet away", () => closeGen());
      await go("edit list", () => { cancelProg(); }); await go("edit list", i => { cur = __K[i]; editing = true; renderGym(); editing = false; txCancel(); renderGym(); }, i);
    }
    await go("pickers", () => { openProgPick(); closeGen(); openPlanAdd(); closeGen(); openAddProg(); closeGen(); if (SCHED) openPlanPick(); closeGen(); openPlaces(); closeGen(); openLocChange(); closeGen(); openLocEdit(curLoc); closeGen(); openCreateProg(); closeGen(); wgBackPick(); closeGen(); });
    await go("weekly plan", () => { closeGen(); show("gym"); if (!SCHED || !SCHED.plans.length) wgPlanFrom("<img src=x onerror=__x=1>", __K.map(k => PROGS[k].name)); cancelProg(); setDayMode(null); renderGym(); const m = document.querySelector('[data-tw="manage"]'); if (!m) throw new Error("no plan row"); m.click(); });
    await go("weekly plan: edit", () => { for (const a of ["[data-pe]", "[data-open]", "[data-sl]"]) document.querySelector("#gen-body " + a)?.click(); }); await go("weekly plan away", () => { closeGen(); setDayMode("train"); pickLoc(curLoc); });
    await go("manage", () => { pmOnly = null; pmFromList = true; renderPM(); renderProgs(); });
    await go("library", () => { libQ = ""; openLib(); }); for (const id of await p.evaluate(() => __E)) await go("library: edit", id => { libEdit = id; renderLib(); libEdit = null; }, id);
    await go("library away", () => { document.getElementById("lib-modal").hidden = true; while (txTop()) txCancel(); });
    // with history: yesterday and today, twice per exercise
    await go("logs", () => { const y = dkey(addDays(TODAY, -1)); for (const d of [y, TODAY]) for (const k of __K) logs.push({ date: d, prog: k, pn: PROGS[k].name, loc: locOf(PROGS[k]), dur: 1800, names: Object.fromEntries(PROGS[k].ex.map(e => [e.id, e.n])), ex: Object.fromEntries(PROGS[k].ex.map(e => [e.id, [{ kg: 20, reps: 10 }, { kg: 25, reps: 8 }]])) }); renderAll(); });
    await tabs("done");
    for (const id of await p.evaluate(() => __E)) await go("chart", id => { histEx = id; renderProgress(); renderStatsExtra(); const s = document.createElement("div"); renderHistInto(s); exHistory(id); }, id);
    await go("day", () => { openDay(TODAY); closeGen(); openDay(dkey(addDays(TODAY, -1))); closeGen(); });
    for (let i = 0; i < n; i++) { await go("done item", i => { openDoneItem(__K[i]); closeGen(); openSheet(__K[i]); closeSheet(); wgBackfill(__K[i]); closeGen(); }, i); await go("workout again", i => { cancelProg(); show("gym"); startPlanItem(__K[i], true); goEx(0); renderEx(); }, i); await go("away", () => cancelProg()); }
    await go("history edit", () => { openHistoryEdit(logs[0]); }); await go("history edit away", () => { while (txTop()) txCancel(); renderAll(); });
    await go("share picture", () => { openShare(logs[0]); }); await p.waitForTimeout(150); await go("share away", () => closeGen());
    for (const m of ["chest", "lats", "delt", "bi", "tri", "quad"]) await go("muscle", m => { openMuscle(m); closeGen(); }, m);
    await go("past day", () => { DAY = dkey(addDays(TODAY, -1)); dayDraft(); renderAll(); show("gym"); show("home"); DAY = TODAY; dayDraft(); renderAll(); });
    await clean(p, `${tag}, ${lg}`);
  } };

  await Promise.all([tc("pasted programs: markup stays text on every screen", { lang: "th" }, async p => {
    await p.evaluate(() => openAICoach("prog")); await p.fill("#gen-body .aj-in", "```json\n" + JSON.stringify(PASTE) + "\n```"); await p.waitForSelector("#gen-body [data-ajok]:not([disabled])"); await p.click("#gen-body [data-ajok]");
    await clean(p, "import"); await walk(p, "pasted"); await open(p); await clean(p, "after a reload");
  }),
  tc("shared link / community programs: name, place, icon, equipment, unit and ids stay text", { lang: "th" }, async p => {
    await p.evaluate(d => openImport(d), LINK); await p.click("#gen-body [data-igo]"); await clean(p, "import"); await walk(p, "link"); await open(p); await clean(p, "after a reload");
  }),
  tc("bad programs saved earlier are harmless too", { lang: "th", exlib: ex, progs: { ["pa" + Q]: { name: X, sub: X, loc: "gym", days: [], ex: ex.map((e, i) => i === 1 ? { ...e, s: A } : e) }, pb: { name: Q, sub: Q, loc: "gym", days: [], ex: ex.slice(0, 2).map(e => ({ ...e, s: B })) } } }, async p => { await clean(p, "start"); await walk(p, "saved");
    // a set count that is no number reads as 3 on the sheet, as in the plan and the week
    await p.evaluate(() => { lang = "en"; openSheet("pb"); }); assert.doesNotMatch(await p.locator("#sheet-body").textContent(), /(^|\D)0 sets?/i); assert.match(await p.locator("#sheet-body").textContent(), /3 sets × /); }),
  tc("a bad cardio program saved earlier is harmless too: name, icon, goal", { lang: "th", progs: { ["cx" + Q]: { name: X, icon: X, goal: X, kind: "cardio", track: "dist", loc: "*", days: [], ex: [] }, c2: { name: Q, icon: Q, goal: Q, kind: "cardio", track: "dist", loc: "*", days: [], ex: [] }, c3: { name: "Run", icon: "🏃", goal: 7.5, kind: "cardio", track: "dist", loc: "*", days: [], ex: [] } } }, async p => {
    await clean(p, "start");
    for (const lg of ["th", "en"]) {
      const step = async (name, fn) => { const e = await p.evaluate(src => { try { (0, eval)("(" + src + ")")(); return ""; } catch (e) { return e.stack.split("\n").slice(0, 3).join(" "); } }, fn.toString()); if (e) p.probs.add(`${name}: ${e}`); await clean(p, `${name}, ${lg}`); };
      await p.evaluate(lg => { lang = lg; cancelProg(); window.__C = Object.keys(PROGS).filter(k => isCardio(PROGS[k]) && /^c[x23]/.test(k)); LOCS.forEach(l => { l.types = ["gym", "cardio"]; }); __C.forEach(k => cxSet(k, null)); }, lg); assert.equal(await p.evaluate(() => __C.length), 3);
      await step("train list", () => { setDayMode("train"); pickLoc(curLoc); show("gym"); renderProgs(); if (document.querySelectorAll(".prog.cardio").length < 3) throw new Error("no cardio rows"); });
      assert.match(await p.locator(".prog.cardio", { hasText: "Run" }).locator("small").textContent(), / 7\.5 km · /);
      await step("cardio editor", () => { for (const k of __C) { openCardioEdit(k); const v = document.querySelector('#gen-body [data-f="goal"]').value; if (v !== (k === "c3" ? "7.5" : "")) throw new Error("goal " + v); closeGen(); } });
      await step("cardio screens", () => { for (const k of __C) { openCardio(k); closeGen(); openPlanItem(k); closeGen(); openProgMove(k); closeGen(); pmOnly = k; renderPM(); pmOnly = null; } openProgPick(); closeGen(); openPlanAdd(); closeGen(); if (SCHED) openPlanPick(); closeGen(); pmFromList = true; renderPM(); });
      await step("planned", () => { __C.forEach(k => planAdd(k)); for (const v of ["home", "gym", "stats"]) show(v); renderAll(); });
      // the place list names the program planned there (cardio is moved to "*" on load, so set after it)
      await step("place list", () => { __C.forEach(k => { PROGS[k].loc = curLoc; }); setDayMode("train"); dayKind = {}; for (const k of __C) { __C.forEach(q => { PROGS[q].days = q === k ? [0, 1, 2, 3, 4, 5, 6] : []; }); show("gym"); pickAnyway = true; renderLocPick(); if (!document.getElementById("locpick").textContent.includes(PROGS[k].name)) throw new Error("not in the place list"); } });
      await step("done", () => { __C.forEach(k => { PROGS[k].loc = "*"; PROGS[k].days = []; cxSet(k, { km: 5, sec: 1800 }); }); pickAnyway = false; renderAll(); for (const v of ["home", "gym", "stats"]) show(v); });
    }
  }),
  tc("ordinary programs look the same: & and <, equipment icon, lb and kg", { lang: "en", exlib: [ex[2], { id: "e4", n: "Row", z: "🔗" }], progs: { pa: { name: "A & B", sub: "", loc: "gym", days: [], ex: [ex[2], { id: "e4", n: "Row", z: "🔗", s: 2, r: "10" }] } } }, async p => {
    const r = await p.evaluate(() => { setDayMode("train"); pickLoc("gym"); show("gym"); planAdd("pa"); startPlanItem("pa", true); goEx(0); const e = sessEx()[0]; draft.ex[e.id].forEach(x => { x.kg = 20; x.reps = 8; }); startRest(e, draft.ex[e.id].length - 1, draft.ex[e.id]);
      const o = [uOf("e3"), uOf("e4"), document.getElementById("rest-next").textContent, document.querySelector("#exs .ex-name").textContent.includes("🔩") || !!document.querySelector("#exs .ex-name svg")]; stopRest(); return o; });
    assert.deepEqual([r[0], r[1], r[3]], ["lb", "kg", true]); assert.match(r[2], /Row$/);
    // typed characters show once, not as entities
    assert.ok((await p.locator("#exs .mk-t b").first().textContent()).startsWith("Curl & press < 10"));
    await p.evaluate(() => { const e = sessEx()[0], n = draft.ex[e.id]; startRest(e, 0, [...n, ...n]); }); assert.match(await p.locator("#rest-next b").textContent(), /^Curl & press < 10$/); await p.evaluate(() => stopRest());
    await p.evaluate(() => openSheet("pa")); assert.match(await p.locator("#prog-sheet").textContent(), /A & B[^]*Curl & press < 10/); await p.evaluate(() => closeSheet());
    // the unit button still goes lb → kg → lb
    const units = []; for (let i = 0; i < 2; i++) { await p.evaluate(() => document.querySelector("#exs [data-unit]").click()); units.push(await p.evaluate(() => uOf("e3"))); } assert.deepEqual(units, ["kg", "lb"]);
  })]);
  await b.close(); srv.close(); console.log(fails.length ? `${fails.length} failed` : "all passed"); process.exit(fails.length ? 1 : 0);
})();
