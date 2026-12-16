// Program screens in the app's sheet style (mock tab 76): Manage programs + Edit program are a bottom sheet, the ⋯ menu is grouped,
// Time of day says Morning/Midday/Evening/Night (not meal names), the Cancel/Save bar is the Log set footer. Run: node tests/pm-sheet.cjs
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
    await p.waitForFunction(() => typeof renderPM === "function" && document.querySelector('link[data-pm-sheet]'), null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; document.getElementById("pm-open").click(); });
    await p.waitForSelector("#pm-body .pm-li"); await p.waitForTimeout(300);
    return { p, ctx, errs };
  };
  const tc = async (name, fn, lang) => { const w = await fresh(lang); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };
  const css = (p, sel, props) => p.$eval(sel, (e, props) => { const c = getComputedStyle(e); return props.map(k => c[k]); }, props);

  await tc("Manage programs is a bottom sheet with one card per program", async ({ p }) => {
    const [bg, r] = await css(p, "#pm-modal > .modal-in", ["backgroundColor", "borderTopLeftRadius"]);
    assert.equal(bg, "rgb(24, 24, 24)"); assert.equal(r, "22px");
    const box = await p.locator("#pm-modal > .modal-in").boundingBox();
    assert.ok(Math.abs(box.y + box.height - 844) <= 1, "sheet sits on the bottom edge"); assert.ok(box.x >= 0 && box.x + box.width <= 390, "no overflow");
    const li = await css(p, "#pm-body .pm-li", ["borderTopLeftRadius", "minHeight"]);
    assert.deepEqual(li, ["12px", "72px"]);
    const more = await p.locator("#pm-body .pm-li .pm-more").first().boundingBox();
    assert.ok(more.width >= 44 && more.height >= 44, "••• is 44×44");
  });

  await tc("⋯ menu: grouped cards, no extra Close button, actions still work", async ({ p }) => {
    await p.locator("#pm-body .pm-li [data-menu]").first().click(); await p.waitForSelector("#gen-body .pm-grp");
    const groups = await p.$$eval("#gen-body .pm-grp", g => g.map(x => [...x.querySelectorAll("[data-m]")].map(b => b.dataset.m).join(",")));
    assert.equal(groups[0], "view,edit"); assert.equal(groups.at(-1), "del"); assert.ok(groups.includes("share,copy,move"));
    assert.equal(await p.locator("#gen-body > .btn[data-gen-close]").count(), 0, "no bottom Close");
    assert.equal(await p.locator("#gen-sheet [data-gen-close]").count(), 1, "the ✕ stays");
    await p.click('#gen-body [data-m="edit"]'); await p.waitForTimeout(200);
    assert.ok(await p.locator("#pm-body .pm-row").count() > 0, "Edit program opened");
  });

  await tc("Time of day uses its own words (EN) and is a segmented control; Save bar is the yellow footer", async ({ p }) => {
    await p.locator("#pm-body .pm-li .pm-open").first().click(); await p.waitForSelector("[data-tod]");
    assert.deepEqual(await p.$$eval("[data-tod]", x => x.map(e => e.textContent)), ["Morning", "Midday", "Evening", "Night"]);
    const seg = await p.locator("[data-todc]").boundingBox(), chips = await p.$$eval("[data-tod]", x => x.map(e => e.getBoundingClientRect().top));
    assert.ok(chips.every(t => Math.abs(t - chips[0]) < 1) && seg.height <= 56, "one row");
    assert.equal(await p.$eval(".pm-n small", e => e.textContent), "sets");
    assert.ok(await p.$eval("#tx-bar [data-tx-save]", e => e.disabled), "Save off until a change");
    await p.click('[data-tod="am"]');
    const [bg] = await css(p, "#tx-bar [data-tx-save]", ["backgroundColor"]);
    assert.equal(bg, "rgb(255, 201, 60)", "Save is the yellow button");
    const days = await p.$$eval(".chips.days .chip", x => x.map(e => e.getBoundingClientRect().height));
    assert.ok(days.length === 7 && days.every(h => h >= 44), "day chips 44 tall");
  });

  await tc("while editing, the last row and + Add exercise stay above the Cancel/Save bar (clean and unsaved)", async ({ p }) => {
    await p.locator("#pm-body .pm-li .pm-open").first().click(); await p.waitForSelector("#pm-body [data-add]");
    const check = async label => {
      await p.evaluate(() => { const i = document.querySelector("#pm-modal > .modal-in"); i.scrollTop = i.scrollHeight; }); await p.waitForTimeout(150);
      const add = await p.locator("#pm-body [data-add]").boundingBox(), bar = await p.locator("#tx-bar").boundingBox();
      assert.ok(add.y + add.height <= bar.y + 0.5, `${label}: + Add exercise ends at ${Math.round(add.y + add.height)}, bar starts at ${Math.round(bar.y)}`);
    };
    await check("clean");
    await p.click('[data-tod="am"]'); await check("unsaved");
  });

  await tc("opening a program from a scrolled list starts the editor at the top", async ({ p }) => {
    const s0 = await p.evaluate(() => { const i = document.querySelector("#pm-modal > .modal-in"); i.scrollTop = i.scrollHeight; return i.scrollTop; });
    assert.ok(s0 > 0, "list is scrolled");
    const k = await p.evaluate(() => Object.keys(PROGS).find(q => q !== "free" && !isCardio(PROGS[q])));
    await p.locator(`#pm-body .pm-li .pm-open[aria-label$="${await p.evaluate(k => PROGS[k].name, k)}"]`).first().click({ force: true });
    await p.waitForSelector('#pm-body [data-f="name"]'); await p.waitForTimeout(150);   // after pm-drag's late scroll restore (rAF / 80 ms)
    assert.equal(await p.evaluate(() => document.querySelector("#pm-modal > .modal-in").scrollTop), 0);
  });

  await tc("⋯ menu: Move down reorders, Delete asks first then removes", async ({ p }) => {
    const order = () => p.$$eval("#pm-body .pm-li .pm-open b", x => x.map(e => e.textContent));
    const o0 = await order();
    await p.locator("#pm-body .pm-li [data-menu]").first().click(); await p.click('#gen-body [data-m="down"]'); await p.waitForTimeout(200);
    const o1 = await order(); assert.equal(o1[1], o0[0], "first moved down"); assert.equal(o1[0], o0[1]);
    const n = await p.evaluate(() => Object.keys(PROGS).length);
    const victim = await p.evaluate(() => Object.keys(PROGS).find(q => q !== "free" && !PROGS[q].ex.some(e => isLocked(q, e))));
    assert.ok(victim, "a program without a locked main lift");
    const name = await p.evaluate(k => PROGS[k].name, victim);
    await p.locator(".pm-li", { has: p.locator(`.pm-open[aria-label$="${name}"]`) }).first().locator("[data-menu]").click();
    await p.click('#gen-body [data-m="del"]'); await p.waitForSelector("#cf-sheet:not([hidden]) [data-cf]");
    assert.ok(await p.evaluate(k => !!PROGS[k], victim), "nothing removed before confirming");
    await p.click('#cf-sheet [data-cf="1"]'); await p.waitForTimeout(250);
    assert.equal(await p.evaluate(k => !!PROGS[k], victim), false, "removed after confirm");
    assert.equal(await p.evaluate(() => Object.keys(PROGS).length), n - 1);
  });

  await tc("Thai keeps the old time-of-day words", async ({ p }) => {
    await p.locator("#pm-body .pm-li .pm-open").first().click(); await p.waitForSelector("[data-tod]");
    assert.deepEqual(await p.$$eval("[data-tod]", x => x.map(e => e.textContent)), ["เช้า", "กลางวัน", "เย็น", "ค่ำ"]);
  }, "th");

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
