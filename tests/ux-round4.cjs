// UX round 4 (mock tab 52): AI row slim, title one line, empty "บัญชี" heading hidden. Run: node tests/ux-round4.cjs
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
  const ctx = await b.newContext({ viewport: { width: 375, height: 812 } }), p = await ctx.newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "th"); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => typeof show === "function" && typeof renderHome === "function", null, { timeout: 15000 });
  await p.evaluate(() => { document.getElementById("login").hidden = true; });
  const tc = async (name, fn) => { try { await fn(); console.log("ok", name); } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } };
  for (const v of ["food", "gym"]) {
    await tc(v + ": AI row is slim (≤56px) and left-aligned", async () => {
      await p.evaluate(x => show(x), v); await p.waitForTimeout(300);
      const r = await p.evaluate(x => { const e = document.querySelector("#v-" + x + " .st-ai"), c = e.getBoundingClientRect(); return { h: c.height, ta: getComputedStyle(e).textAlign }; }, v);
      assert.ok(r.h >= 44 && r.h <= 56, "height " + r.h); assert.equal(r.ta, "left");
    });
  }
  for (const v of ["home", "food", "gym"]) {
    await tc(v + ": page title on one line", async () => {
      await p.evaluate(x => show(x), v); await p.waitForTimeout(300);
      const r = await p.evaluate(x => { const e = document.querySelector("#v-" + x + " .hq-hi b"); if (!e) return 99; return e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight); }, v);
      assert.ok(r < 1.5, "lines " + r.toFixed(2));
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "horizontal overflow");
    });
  }
  await tc("more: empty account group heading hidden", async () => {
    await p.evaluate(() => { show("more"); document.getElementById("acct-menu").innerHTML = ""; }); await p.waitForTimeout(200);
    const d = await p.evaluate(() => getComputedStyle(document.querySelector("#v-more .grp-h")).display);
    assert.equal(d, "none");
    await p.evaluate(() => { document.getElementById("acct-menu").innerHTML = "<button class=menu-row>x</button>"; });
    assert.notEqual(await p.evaluate(() => getComputedStyle(document.querySelector("#v-more .grp-h")).display), "none", "heading stays when menu has rows");
  });
  if (errs.length) { fails.push("page errors"); console.log("FAIL page errors:", errs.join(" | ")); }
  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("PASS");
})();
