// Ask your AI (every tab): copy the request, paste the AI's JSON reply, preview, Import.
// Run: node tests/ai-json.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const PROG = 'Sure! Here you go:\n```json\n{"type":"weightgram.programs","version":1,"programs":[{"name":"AI Push","place":"gym","days":[1],"exercises":[{"name":"Barbell Bench Press","sets":4,"reps":"6-8"},{"name":"Brand New Move","sets":3,"reps":"10"}]}]}\n```\nGood luck';
const MEAL = '```json\n{"type":"weightgram.mealplan","version":1,"daily_kcal":2000,"daily_protein_g":150,"meals":[{"time":"8:00","name":"Breakfast","kcal":500,"protein_g":40,"items":["Oats 80 g"]},{"time":"13:00","name":"Lunch","kcal":700,"protein_g":50,"items":["Rice"]}]}\n```';
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const fresh = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof openAICoach === "function" && typeof aiParse === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; });
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };

  await tc("every tab's card opens the same 2-step sheet", async ({ p }) => {
    for (const [h, sel] of [["gym", '#v-gym [data-aikind="prog"]'], ["food", '#v-food [data-aikind="meal"]'], ["stats", "#st-head [data-ai]"]]) {
      await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(400);
      await p.locator(sel).first().click(); await p.waitForSelector("#gen-sheet:not([hidden]) [data-ajcopy]");
      assert.equal(await p.locator("#gen-body .aj-in").count(), 1, h + ": paste box");
      assert.ok(await p.locator("#gen-body [data-ajok]").isDisabled(), h + ": Import waits for JSON");
      await p.evaluate(() => closeGen());
    }
  });

  await tc("paste programs JSON → preview → Import creates them", async ({ p }) => {
    await p.evaluate(() => openAICoach("prog"));
    await p.locator("#gen-body .aj-in").fill(PROG); await p.waitForTimeout(150);
    assert.match(await p.locator("#gen-body .aj-ok").innerText(), /1 program/);
    await p.locator("#gen-body [data-ajok]").click(); await p.waitForTimeout(250);
    assert.ok(await p.evaluate(() => Object.values(PROGS).some(x => x.name === "AI Push" && x.ex.length === 2)), "program created");
  });

  await tc("meal plan JSON works from the Stats sheet too; bad text shows an error", async ({ p }) => {
    await p.evaluate(() => openAICoach("analyse"));
    assert.match(await p.locator("#gen-body .aj-req").inputValue(), /weightgram\.mealplan/, "check-up request includes the JSON formats");
    await p.locator("#gen-body .aj-in").fill("no json here"); await p.waitForTimeout(100);
    assert.ok(await p.locator("#gen-body .aj-err").isVisible(), "error shown");
    await p.locator("#gen-body .aj-in").fill(MEAL); await p.waitForTimeout(150);
    await p.locator("#gen-body [data-ajok]").click(); await p.waitForTimeout(250);
    assert.equal(await p.evaluate(() => K_GOAL), 2000, "meal plan in use");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
