// UX round 8: (a) the modal ✕ stays in the same screen spot while a long sheet scrolls; (b) the background picker no longer offers the removed Stats tab.
// Run: node tests/ux-round8.cjs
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
  const tc = async (name, fn) => { try { await fn(); console.log("ok", name); } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } };
  const p = await (await b.newContext({ viewport: { width: 375, height: 812 } })).newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "th"); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => typeof show === "function" && document.getElementById("sv-menu"), null, { timeout: 15000 });
  await p.evaluate(() => { document.getElementById("login").hidden = true; document.getElementById("tab-more").dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  const corner = () => p.evaluate(() => { const m = [...document.querySelectorAll(".modal")].find(x => !x.hidden && x.id !== "login"), inn = m.querySelector(".sheet-in,.modal-in,.pad-in"), ib = inn.getBoundingClientRect(),
    x = m.querySelector(".m-x,#pm-close,#chart-close,#lib-close,#run-close,.sh-x"), r = x.getBoundingClientRect(); return { top: Math.round(r.top - ib.top), right: Math.round(ib.right - r.right), st: inn.scrollTop, sh: inn.scrollHeight, ch: inn.clientHeight }; });
  await tc("long sheet: ✕ keeps its corner while scrolled, and returns at the top", async () => {
    await p.evaluate(() => document.querySelector('#v-more [data-act="meal"]').click()); await p.waitForTimeout(500);
    const a = await corner(); assert.ok(a.sh > a.ch + 200, "fixture: sheet must scroll " + JSON.stringify(a));
    await p.evaluate(() => { document.querySelector("#gen-sheet .sheet-in").scrollTop = 500; }); await p.waitForTimeout(150);
    const c = await corner(); assert.ok(c.st >= 400, "scrolled " + JSON.stringify(c));
    assert.deepEqual([c.top, c.right], [a.top, a.right], JSON.stringify({ a, c }));
    await p.evaluate(() => { document.querySelector("#gen-sheet .sheet-in").scrollTop = 0; }); await p.waitForTimeout(150);
    assert.deepEqual([(await corner()).top, (await corner()).right], [a.top, a.right]);
  });
  await tc("scrolled ✕ still closes the sheet", async () => {
    await p.evaluate(() => { document.querySelector("#gen-sheet .sheet-in").scrollTop = 500; }); await p.waitForTimeout(150);
    await p.evaluate(() => document.querySelector("#gen-sheet .sh-x").click()); await p.waitForTimeout(200);
    assert.ok(await p.evaluate(() => document.getElementById("gen-sheet").hidden), "closed");
  });
  await tc("reopening a modal scrolled earlier: reused ✕ is back in its corner", async () => {
    await p.evaluate(() => { const m = document.getElementById("pm-modal"); m.hidden = false; const x = document.getElementById("pm-close"); x.style.translate = "0 240px"; m.hidden = true; });
    await p.evaluate(() => { document.getElementById("pm-modal").hidden = false; }); await p.waitForTimeout(250);
    assert.equal(await p.evaluate(() => document.getElementById("pm-close").style.translate), "", "stale translate cleared");
    await p.evaluate(() => { document.getElementById("pm-modal").hidden = true; });
  });
  await tc("background picker: no Stats tab option", async () => {
    await p.evaluate(() => openBg()); await p.waitForTimeout(400);
    const v = await p.evaluate(() => [...document.querySelectorAll('.bgp-opts[data-grp="on"] [data-v]')].map(e => e.dataset.v));
    assert.deepEqual(v, ["all", "home", "food", "gym", "more"], JSON.stringify(v));
  });
  await tc("no page errors", async () => assert.deepEqual(errs, [], errs.join(" | ")));
  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join("; ")); process.exit(1); }
})();
