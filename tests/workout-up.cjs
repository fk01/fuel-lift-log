// Workout hint "↑ try +2.5 kg": shown when every recorded set of the last session reached 8 reps.
// Run: node tests/workout-up.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const hint = async (sets, range, count = 3, feats = "", id = "chest-press", kg = 40, u = "") => {
    const ctx = await b.newContext({ viewport: { width: 430, height: 932 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(f => { if (f) localStorage.setItem("feats", f); const T0 = new Date("2026-11-19T10:00:00").getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; localStorage.setItem("scheme", "4"); }, feats);
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof renderGym === "function");
    const txt = await p.evaluate(([sets, range, count, id, kg, u]) => {
      document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym");
      PROGS.upt = { name: "Up test", loc: "gym", ex: [{ id, n: "Test move", z: "🔩", s: count, r: range, ...(u ? { u } : {}) }] };
      logs.push({ date: "2026-11-18", prog: "upt", loc: "gym", ex: { [id]: sets.map(r => (typeof r === "object" ? r : { kg, reps: r })) } });
      startPlanItem("upt", true);
      const c = document.querySelector("#v-gym .ex .up"), chip = document.querySelector("#exs .r5-up"), w = document.querySelector("#exs .r5-wait");
      if (!!c !== !!chip) throw new Error("the line and the chip disagree"); return (c ? c.textContent : "") + (chip && w ? "BOTH" : "") + (w ? " wait:" + w.textContent : "") + (localStorage.getItem("feats") && chip ? " to " + chip.dataset.r5up : "");
    }, [sets, range, count, id, kg, u]);
    await ctx.close();
    if (errs.length) throw new Error("page errors: " + errs.join(" | "));
    return txt;
  };
  const tc = async (name, fn) => { try { await fn(); console.log("ok", name); } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } };
  await tc("all recorded sets >= 8 reps -> hint +2.5 kg (even for a 5-rep target)", async () => assert.match(await hint([8, 8, 9], "5"), /2\.5 kg/));
  await tc("one set under 8 -> no hint", async () => assert.equal(await hint([8, 7, 9], "5"), ""));
  await tc("fewer sets than planned still counts when all recorded reached 8", async () => assert.match(await hint([8, 8], "5", 3), /2\.5 kg/));
  await tc("rep range top no longer decides: 12 target with 8 reps still hints", async () => assert.match(await hint([8, 8, 8], "8-12"), /2\.5 kg/));
  await tc("a blank-reps or failed row does not block the hint", async () => assert.match(await hint([8, 8, { kg: 40, reps: null }, { kg: 40, reps: 3, ok: false }], "5"), /2\.5 kg/));
  await tc("bodyweight lift (kg 0) gets no +2.5 hint", async () => assert.equal(await hint([{ kg: 0, reps: 12 }, { kg: 0, reps: 12 }], "10"), ""));
  // switch "step" on (fk01, 2026-12-25, mock tab 96): the top of the move's own range decides
  const on = (sets, range, ...a) => hint(sets, range, 3, "step", ...a);
  await tc("step: 6-8 with 8 in every set -> +2.5 kg", async () => assert.match(await on([8, 8, 8], "6-8"), /\+2\.5 kg.* to 42\.5$/));
  await tc("step: 8-12 with 8 -> not yet, and the card says when", async () => { const x = await on([8, 8, 8], "8-12"); assert.doesNotMatch(x, /2\.5/); assert.match(x, /wait:.*12/); });
  await tc("step: 10-12, one set at 11 -> not yet; all 12 -> up", async () => { assert.doesNotMatch(await on([12, 11, 12], "10-12"), /2\.5/); assert.match(await on([12, 12, 12], "10–12"), /2\.5/); });
  await tc("step: 5x5 done -> up, 4 in one set -> not", async () => { assert.match(await on([5, 5, 5], "5"), /2\.5/); assert.doesNotMatch(await on([5, 4, 5], "5"), /2\.5/); });
  await tc("step: no number in the reps -> 8 as before", async () => { assert.match(await on([8, 8], "max"), /2\.5/); assert.doesNotMatch(await on([7, 8], "max"), /2\.5/); });
  await tc("step: dumbbells under 10 kg go up by 1, from 10 kg by 2.5; lb by 2.5 and 5", async () => {
    assert.match(await on([12, 12], "10-12", "db-bench", 7), /\+1 kg.* to 8$/); assert.match(await on([12, 12], "10-12", "db-bench", 9.5), /\+1 kg.* to 10$/);
    assert.match(await on([12, 12], "10-12", "db-bench", 10), /\+2\.5 kg.* to 12\.5$/); assert.match(await on([12, 12], "10-12", "db-bench", 6.804, "lb"), /\+2\.5 lb.* to 17\.5$/); assert.match(await on([12, 12], "10-12", "chest-press", 45.359, "lb"), /\+5 lb.* to 105$/); });
  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
