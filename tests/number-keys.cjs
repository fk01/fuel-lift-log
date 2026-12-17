// Number pad = plain 0–9 keys (mock tab 77): "." only where decimals make sense (kg, km, body weight),
// "–" for a rep range, nothing extra for sets/reps; time typed like a microwave. Run: node tests/number-keys.cjs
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
  const fresh = async lang => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(l => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", l); }, lang || "en");
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof openPad === "function" && document.querySelector('link[data-number-keys]'), null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true;
      const box = document.createElement("div"); box.id = "nk-test"; box.style.cssText = "position:fixed;top:0;left:0;z-index:1";
      box.innerHTML = ["kg", "sets", "reps", "rng", "km", "time", "bw"].map(k => `<input data-pad="${k}" id="nk-${k}" aria-label="${k}" readonly>`).join("");
      document.body.append(box); PAD.bw = { steps: [.1, .5, 1, 5], def: 70, fix: 1 }; });
    return { p, ctx, errs };
  };
  const tc = async (name, fn, lang) => { const w = await fresh(lang); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n").slice(0,6).join(" ")); } finally { await w.ctx.close(); } };
  const open = async (p, k, v) => { await p.evaluate(([k, v]) => { const i = document.getElementById("nk-" + k); i.value = v ?? ""; openPad(i); }, [k, v]); await p.waitForSelector("#pad-keys button"); };
  const keys = p => p.$$eval("#pad-keys > *", x => x.map(e => e.dataset.k || "_"));
  const type = async (p, s) => { for (const k of s) await p.click(`#pad-keys [data-k="${k === "x" ? "del" : k}"]`); };
  const val = (p, k) => p.$eval("#nk-" + k, e => e.value);

  await tc("kg: 0–9 + decimal point, old chips/steps hidden, typed value saves", async ({ p }) => {
    await open(p, "kg", "20");
    assert.deepEqual(await keys(p), ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"]);
    assert.ok(await p.$eval("#pad-chips", e => e.hidden) && await p.$eval("#pad-steps", e => e.hidden), "no preset chips / ± steps");
    assert.equal(await p.textContent("#pad-v"), "20");
    await type(p, "22.507"); // first key replaces 20; 2 decimals max
    assert.equal(await p.textContent("#pad-v"), "22.50");
    await p.click("#pad-done"); assert.equal(await val(p, "kg"), "22.5");
    assert.ok(await p.$eval("#pad", e => e.hidden));
  });

  await tc("sets/reps: digits only, no dot key; delete removes the last digit", async ({ p }) => {
    await open(p, "sets", "3");
    assert.deepEqual(await keys(p), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "_", "0", "del"]);
    await type(p, "12x"); assert.equal(await p.textContent("#pad-v"), "1");
    await p.click("#pad-done"); assert.equal(await val(p, "sets"), "1");
    await open(p, "reps", "10"); await type(p, "x"); assert.equal(await p.textContent("#pad-v"), "1");
    await p.keyboard.press("5"); await p.keyboard.press("Enter"); assert.equal(await val(p, "reps"), "15");
  });

  await tc("rep range: the extra key is – and saves 8-12", async ({ p }) => {
    await open(p, "rng", "10");
    assert.equal((await keys(p))[9], "-");
    await type(p, "8--12"); assert.equal(await p.textContent("#pad-v"), "8–12");
    await p.click("#pad-done"); assert.equal(await val(p, "rng"), "8-12");
  });

  await tc("time: digits fill from the right (5830 → 58:30), km keeps 2 decimals", async ({ p }) => {
    await open(p, "time", "");
    assert.equal((await keys(p))[9], "_", "no dot for time");
    await type(p, "5830"); assert.equal(await p.textContent("#pad-v"), "58:30");
    await p.click("#pad-done"); assert.equal(await val(p, "time"), "58:30");
    await open(p, "km", "5"); await type(p, "10.5"); await p.click("#pad-done"); assert.equal(await val(p, "km"), "10.50");
  });

  await tc("Clear empties the field; keys are 44px+ and fit 320px", async ({ p }) => {
    await p.setViewportSize({ width: 320, height: 640 });
    await open(p, "kg", "40");
    const boxes = await p.$$eval("#pad-keys button", x => x.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.width, r.height]; }));
    assert.ok(boxes.every(([l, r, w, h]) => l >= 0 && r <= 320 && w >= 44 && h >= 44), "44px keys inside the screen");
    const done = await p.locator("#pad-done").boundingBox(); assert.ok(done.y + done.height <= 640, "Done visible");
    await p.click("#pad-clear"); assert.equal(await val(p, "kg"), "");
  });

  await tc("Thai labels on the keypad", async ({ p }) => {
    await open(p, "kg", "");
    assert.equal(await p.getAttribute("#pad-keys", "aria-label"), "แป้นตัวเลข");
    assert.equal(await p.getAttribute('#pad-keys [data-k="del"]', "aria-label"), "ลบตัวท้าย");
    assert.equal(await p.textContent("#pad-done"), "เสร็จ");
  }, "th");

  await tc("edge cases: 22. → 22, 8- → 8, 10230 → 1:02:30, body weight 1 decimal, refused first key still replaces", async ({ p }) => {
    await open(p, "kg", "20"); await type(p, "22."); await p.click("#pad-done"); assert.equal(await val(p, "kg"), "22");
    await open(p, "rng", "10"); await type(p, "8-"); await p.click("#pad-done"); assert.equal(await val(p, "rng"), "8");
    await open(p, "time", ""); await type(p, "10230"); assert.equal(await p.textContent("#pad-v"), "1:02:30"); await p.click("#pad-done");
    await open(p, "bw", "70"); await type(p, "72.55"); assert.equal(await p.textContent("#pad-v"), "72.5"); await p.click("#pad-done"); assert.equal(await val(p, "bw"), "72.5");
    await open(p, "rng", "10"); await p.keyboard.press("-"); await type(p, "8"); assert.equal(await p.textContent("#pad-v"), "8", "a refused – does not eat the first-key replace");
    await p.click("#pad-done");
    await open(p, "kg", "20"); await p.keyboard.press("-"); await p.keyboard.press("5"); assert.equal(await p.textContent("#pad-v"), "5"); await p.click("#pad-done");
  });

  await tc("keyboard: Backspace / comma / Escape; Enter on a focused Clear clears; backdrop closes", async ({ p }) => {
    await open(p, "kg", "");
    for (const k of ["1", "2", ",", "5", "Backspace"]) await p.keyboard.press(k);
    assert.equal(await p.textContent("#pad-v"), "12.");
    await p.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "/", code: "Digit2", bubbles: true })));   // Thai layout: number row 2 sends "/"
    assert.equal(await p.textContent("#pad-v"), "12.2");
    await p.keyboard.press("Escape"); assert.ok(await p.$eval("#pad", e => e.hidden), "Escape closes"); assert.equal(await val(p, "kg"), "12.2");
    await open(p, "kg", "40");
    await p.focus('#pad-keys [data-k="del"]'); await p.keyboard.press("Tab");
    assert.equal(await p.evaluate(() => document.activeElement?.id), "pad-clear", "Tab reaches Clear");
    await p.keyboard.press("Enter");
    assert.ok(await p.$eval("#pad", e => e.hidden)); assert.equal(await val(p, "kg"), "", "Enter on Clear clears");
    await open(p, "sets", "3"); await type(p, "4"); await p.mouse.click(5, 5); await p.waitForTimeout(100);
    assert.ok(await p.$eval("#pad", e => e.hidden), "backdrop tap closes"); assert.equal(await val(p, "sets"), "4");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log("FAIL", fails.length); process.exit(1); } console.log("PASS");
})();
