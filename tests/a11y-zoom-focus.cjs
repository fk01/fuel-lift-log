// Regression test (UX audit tab 29, High): pinch-zoom must stay allowed, buttons restyled by
// clean-controls.css must keep a visible keyboard focus ring, and text inputs must be >= 16px
// (iOS zooms on focus below 16px once zoom is allowed).
// Run: node tests/a11y-zoom-focus.cjs   (wired into npm test via smoke.cjs)
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", gif: "image/gif", json: "application/json" };
(async () => {
  const srv = http.createServer((q, r) => {
    if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
    const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
  });
  await new Promise((res, rej) => { srv.once("error", rej); srv.listen(0, "127.0.0.1", res); });
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 430, height: 932 } })).newPage(), errs = [];
  p.on("pageerror", e => errs.push(e.message));
  try {
    await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForTimeout(800);
    await p.evaluate(() => (document.getElementById("login").hidden = true));
    const vp = await p.$eval('meta[name="viewport"]', m => m.content);
    if (/maximum-scale|user-scalable\s*=\s*(no|0)/.test(vp)) throw new Error("viewport blocks zoom: " + vp);
    await p.waitForSelector("link[data-clean-controls]", { state: "attached", timeout: 5000 });
    await p.waitForSelector("link[data-modal-theme]", { state: "attached", timeout: 5000 });
    await p.waitForTimeout(500);
    // synthetic nodes matching the selectors that used to carry `outline:none !important`
    await p.evaluate(() => {
      const h = document.createElement("div");
      h.innerHTML = '<button class="prog-add" id="zz-add">x</button><button class="pc-go" id="zz-go">x</button><button class="mc-btn" id="zz-mc">x</button><button data-today="x" id="zz-today">x</button><div class="mp-open-row"><button class="btn" id="zz-mp">x</button></div><button class="td-rest" id="zz-rest">x</button><button class="td-x" id="zz-x">x</button><button class="td-b" id="zz-b">x</button>' +
        '<div id="run-modal"><div class="run-f" style="width:300px"><input id="zz-run" style="min-width:200px"></div></div>' +
        '<div id="pm-modal"><div id="pm-body"><input data-f="sub" id="zz-sub"></div></div>' +
        '<div id="gen-body"><button class="sh-x" id="zz-shx">x</button></div>';
      document.documentElement.append(h);
      for (const m of h.querySelectorAll("#run-modal,#pm-modal")) for (const [k, v] of [["display", "block"], ["position", "static"], ["visibility", "visible"], ["opacity", "1"]]) m.style.setProperty(k, v, "important");
      const g = document.querySelector("#v-gym") || document.body, n = document.createElement("input");
      n.placeholder = "note"; n.id = "zz-note"; g.append(n);
    });
    await p.evaluate(() => { const m = document.getElementById("lib-modal"); m.hidden = false; for (const [k, v] of [["display", "block"], ["position", "static"], ["visibility", "visible"], ["opacity", "1"]]) m.style.setProperty(k, v, "important"); });
    await p.keyboard.press("Tab");   // keyboard modality, so :focus-visible matches on focus()
    for (const id of ["zz-add", "zz-go", "zz-mc", "zz-today", "zz-mp", "zz-rest", "zz-x", "zz-b", "zz-run", "zz-shx", "lib-q"]) {
      await p.evaluate(i => document.getElementById(i).focus(), id);
      const o = await p.$eval("#" + id, e => { const c = getComputedStyle(e); return [c.outlineStyle, parseFloat(c.outlineWidth)]; });
      if (o[0] === "none" || !(o[1] >= 2)) throw new Error(`#${id} has no visible focus ring: ${o}`);
    }
    for (const id of ["zz-sub", "zz-note", "zz-run"]) {
      const fs16 = await p.$eval("#" + id, e => parseFloat(getComputedStyle(e).fontSize));
      if (fs16 < 16) throw new Error(`#${id} font-size ${fs16}px < 16px (iOS focus zoom)`);
    }
    if (errs.length) throw new Error("page errors: " + errs.join(" | "));
    console.log("ok a11y zoom + focus ring + 16px inputs");
  } catch (e) { console.error("FAIL", e.message); process.exitCode = 1; }
  await b.close(); srv.close();
})();
