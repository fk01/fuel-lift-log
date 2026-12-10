// Workout hint "↑ try +2.5 kg": shown when every recorded set of the last session reached 8 reps (same rule as the Today coach).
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
  const hint = async (sets, range, count = 3) => {
    const ctx = await b.newContext({ viewport: { width: 430, height: 932 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { const T0 = new Date("2026-11-19T10:00:00").getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; localStorage.setItem("scheme", "4"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof renderGym === "function");
    const txt = await p.evaluate(([sets, range, count]) => {
      document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym");
      PROGS.upt = { name: "Up test", loc: "gym", ex: [{ id: "chest-press", n: "Chest Press", z: "🔩", s: count, r: range }] };
      logs.push({ date: "2026-11-18", prog: "upt", loc: "gym", ex: { "chest-press": sets.map(r => (typeof r === "object" ? r : { kg: 40, reps: r })) } });
      startPlanItem("upt", true);
      const c = document.querySelector("#v-gym .ex .up"); return c ? c.textContent : "";
    }, [sets, range, count]);
    await ctx.close();
    if (errs.length) throw new Error("page errors: " + errs.join(" | "));
    return txt;
  };
  const tc = async (name, fn) => { try { await fn(); console.log("ok", name); } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } };
  await tc("all recorded sets >= 8 reps -> hint +2.5 kg (even for a 5-rep target)", async () => assert.match(await hint([8, 8, 9], "5"), /2\.5 kg/));
  await tc("one set under 8 -> no hint", async () => assert.equal(await hint([8, 7, 9], "5"), ""));
  await tc("fewer sets than planned still counts when all recorded reached 8 (Today coach does the same)", async () => assert.match(await hint([8, 8], "5", 3), /2\.5 kg/));
  await tc("rep range top no longer decides: 12 target with 8 reps still hints", async () => assert.match(await hint([8, 8, 8], "8-12"), /2\.5 kg/));
  await tc("a blank-reps or failed row does not block the hint (same sets as the Today coach)", async () => assert.match(await hint([8, 8, { kg: 40, reps: null }, { kg: 40, reps: 3, ok: false }], "5"), /2\.5 kg/));
  await tc("bodyweight lift (kg 0) gets no +2.5 hint", async () => assert.equal(await hint([{ kg: 0, reps: 12 }, { kg: 0, reps: 12 }], "10"), ""));
  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
