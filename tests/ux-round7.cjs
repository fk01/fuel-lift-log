// UX round 7: (a) More "ข้อมูลของฉัน" rows are translated in English mode; (b) week strip day cells line up
// (letter + number at the same y) whether or not the day shows the dot.
// Run: node tests/ux-round7.cjs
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
  const open = async lang => {
    const p = await (await b.newContext({ viewport: { width: 375, height: 812 } })).newPage();
    await p.addInitScript(l => { localStorage.setItem("scheme", "4"); localStorage.setItem("lang", l); }, lang);
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof show === "function" && document.querySelector("#v-home .vk") && document.getElementById("sv-menu"), null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; });
    return p;
  };
  const en = await open("en");
  await tc("English: new More rows are translated", async () => {
    await en.evaluate(() => show("more"));
    const txt = await en.evaluate(() => document.getElementById("sv-menu").previousElementSibling.textContent + "|" + [...document.querySelectorAll('#sv-menu [data-sv-go] b, #sv-menu [data-sv-go] small')].map(e => e.textContent).join("|"));
    assert.ok(!/[฀-๿]/.test(txt), "Thai left: " + txt);
    assert.ok(txt.startsWith("My data|Workout history|View and edit past sessions"), txt);
    assert.ok(!/[฀-๿]/.test(await en.evaluate(() => document.querySelector("#sv-back").textContent)), "back label");
  });
  await tc("English: switching language back and forth keeps rows translated", async () => {
    await en.evaluate(() => { lang = "th"; renderAll(); });
    assert.equal(await en.locator("#sv-menu [data-sv-go] b").first().textContent(), "ประวัติการฝึก");
    await en.evaluate(() => { lang = "en"; renderAll(); });
    assert.equal(await en.locator("#sv-menu [data-sv-go] b").first().textContent(), "Workout history");
  });
  const th = await open("th");
  await tc("week strip: letter and number at the same y on every day (dot or not)", async () => {
    const r = await th.evaluate(() => [...document.querySelectorAll("#v-home .hq-day")].map(d => {
      const s = d.querySelectorAll("small"), y = e => Math.round(e.getBoundingClientRect().top);
      return { c: d.className, num: y(s[0]), let: y(s[1]), dot: getComputedStyle(d.querySelector(".hq-dot")).position }; }));
    assert.ok(r.length >= 7, "7 days");
    assert.equal(new Set(r.map(x => x.num)).size, 1, JSON.stringify(r)); assert.equal(new Set(r.map(x => x.let)).size, 1, JSON.stringify(r));
    assert.ok(r.every(x => x.dot === "absolute"), "dot out of flow");
    assert.ok(r.some(x => /\b(now|part)\b/.test(x.c)), "fixture has a now/part day");
  });
  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join("; ")); process.exit(1); }
})();
