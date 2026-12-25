// Regression test (UX audit tab 33, High): login / sign-up / PIN fields need a visible <label>, not just a placeholder.
// Run: node tests/a11y-labels.cjs   (wired into npm test via smoke.cjs)
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", gif: "image/gif", json: "application/json" };
(async () => {
  const srv = http.createServer((q, r) => {
    if (q.url.startsWith("/api/auth/status")) { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify({ me: null, googleClientId: "", legacy: false, testSite: true })); }   // the form is on the test site only
    if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
    const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
  });
  await new Promise((res, rej) => { srv.once("error", rej); srv.listen(0, "127.0.0.1", res); });
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  try {
    await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForTimeout(800);
    const label = id => p.evaluate(i => { const e = document.getElementById(i), l = e.labels && e.labels[0]; return l && !l.hidden && l.getBoundingClientRect().height > 0 ? l.textContent.trim() : ""; }, id);
    for (const id of ["acct-email", "acct-pw"]) if (!(await label(id))) throw new Error(`#${id} has no visible label (sign-in)`);
    if (await label("acct-name")) throw new Error("name label must be hidden in sign-in mode");
    await p.click("#acct-sw");
    for (const id of ["acct-name", "acct-email", "acct-pw"]) if (!(await label(id))) throw new Error(`#${id} has no visible label (sign-up)`);
    await p.evaluate(() => { document.getElementById("login").hidden = true; document.getElementById("claim").hidden = false; });
    if (!(await label("claim-pin"))) throw new Error("#claim-pin has no visible label");
    if (errs.length) throw new Error("page errors: " + errs.join(" | "));
    console.log("ok a11y visible labels on login, sign-up and PIN fields");
  } catch (e) { console.error("FAIL", e.message); process.exitCode = 1; }
  await b.close(); srv.close();
})();
