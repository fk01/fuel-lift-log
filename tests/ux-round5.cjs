// UX round 5 (mock tab 53): every modal/sheet has the same ✕ (44x44, 8px from the panel's top-right) and it closes.
// Run: node tests/ux-round5.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", gif: "image/gif", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const OPEN = {
  "prog-sheet": () => openSheet(Object.keys(PROGS)[0]),
  "bad-modal": () => openBad(),
  "run-modal": () => openRun(),
  "day-sheet": () => openDay(TODAY),
  "gen-sheet": () => openBadges(),
  "share-modal": () => openShare(logs[0]),
  "chart-modal": () => { document.getElementById("chart-modal").hidden = false; },
  "cf-sheet": () => { cfm("Delete?", "Sure?", "Delete", true, "Cancel"); },
  "pm-modal": () => { show("more"); document.getElementById("pm-open").click(); },
  "lib-modal": () => { show("more"); document.getElementById("lib-open").click(); },
};
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  for (const [id, fn] of Object.entries(OPEN)) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "th");
      localStorage.setItem("gymlog", JSON.stringify([{ date: "2026-11-23", prog: "pull", ex: { "lat-pulldown": [{ kg: 50, reps: 10, ok: true }] } }])); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    try {
      await p.waitForFunction(() => typeof show === "function" && typeof openShare === "function" && document.querySelector("#v-home .vk"), null, { timeout: 15000 });
      await p.evaluate(() => { document.getElementById("login").hidden = true; });
      await p.evaluate(`(${fn.toString()})()`); await p.waitForTimeout(900);
      const r = await p.evaluate(mid => {
        const m = document.getElementById(mid), inn = m.querySelector(".sheet-in,.modal-in,.pad-in"), ib = inn.getBoundingClientRect();
        const xs = [...m.querySelectorAll(".m-x,#pm-close,#chart-close,#lib-close,#run-close,.sh-x")].filter(x => x.getBoundingClientRect().width > 0);
        const x = xs[0], c = x && x.getBoundingClientRect();
        return { n: xs.length, top: c && Math.round(c.top - ib.top), right: c && Math.round(ib.right - c.right), w: c && Math.round(c.width), h: c && Math.round(c.height), open: !m.hidden };
      }, id);
      assert.ok(r.open, "modal did not open");
      assert.equal(r.n, 1, "exactly one ✕ (got " + r.n + ")");
      assert.ok(Math.abs(r.top - 9) <= 1 && Math.abs(r.right - 9) <= 1, `✕ at top ${r.top} / right ${r.right} (want 9/9)`);
      assert.ok(r.w >= 44 && r.h >= 44, `✕ size ${r.w}x${r.h}`);
      const closed = await p.evaluate(mid => { const m = document.getElementById(mid); m.querySelector(".m-x,#pm-close,#chart-close,#lib-close,#run-close,.sh-x").click(); return m.hidden || getComputedStyle(m).display === "none"; }, id);
      assert.ok(closed, "✕ did not close");
      if (errs.length) throw new Error("page errors: " + errs.join(" | "));
      console.log("ok", id);
    } catch (e) { fails.push(id); console.log("FAIL", id, "→", e.message.split("\n")[0]); }
    await ctx.close();
  }
  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("PASS");
})();
