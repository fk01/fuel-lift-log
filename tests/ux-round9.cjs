// UX round 9: More → account group no longer has the "ความเป็นส่วนตัว" row (Explore/followers are gone). Run: node tests/ux-round9.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", gif: "image/gif", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api/auth/status")) { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify({ me: { id: "demo", name: "Fk", email: "fk@example.com", owner: true }, googleClientId: null, legacy: false })); }
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 375, height: 812 } })).newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", "th"); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => document.querySelector("#acct-menu [data-profile]"), null, { timeout: 15000 });
  let ok = true; const t = (n, c) => { console.log(c ? "ok" : "FAIL", n); if (!c) ok = false; };
  t("profile + logout rows stay", await p.locator("#acct-menu [data-profile]").count() === 1 && await p.locator("#acct-menu [data-logout]").count() === 1);
  t("no privacy row", await p.locator("#acct-menu [data-privacy]").count() === 0);
  t("no page errors", errs.length === 0 && !console.log(errs.join("|")));
  await b.close(); srv.close(); if (!ok) process.exit(1);
})();
