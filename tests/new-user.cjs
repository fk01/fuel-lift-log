// New-user flow: 3-step setup → "plan ready" → first workout with tips; or look around → Getting started on Today,
// Train shows the first program in line (not "No weights today"), Stats explains instead of zeros.
// Run: node tests/new-user.cjs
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
  const fresh = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { const T0 = new Date("2026-11-29T10:00:00").getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; localStorage.setItem("gymlog", "[]"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof openOnboarding === "function" && typeof gsRefresh === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; logs = []; PROFILE = null; openOnboarding(); });
    // review round 2: body numbers start empty (no fake 30/170/70), Next waits for them, counter is out of 4
    const o = await p.evaluate(() => ({ v: [...document.querySelectorAll('#onb [data-p="age"],#onb [data-p="h"],#onb [data-p="w"]')].map(x => x.value), dis: document.querySelector('#onb [data-onb="next"]').disabled, n: document.querySelector("#onb .onb-n").textContent.trim(), need: !document.getElementById("onb-need").hidden }));
    assert.deepEqual(o.v, ["", "", ""], "empty body fields"); assert.equal(o.dis, true, "Next waits"); assert.equal(o.n, "1 / 4"); assert.ok(o.need, "says what is missing");
    await p.fill('#onb [data-p="age"]', "28"); await p.fill('#onb [data-p="h"]', "172"); await p.fill('#onb [data-p="w"]', "68");
    for (let i = 0; i < 3; i++) { await p.locator('#onb [data-onb="next"]').click(); await p.waitForTimeout(120); }
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };

  await tc("plan-ready → Start my first workout opens it, tips show once", async ({ p }) => {
    assert.ok(await p.locator("#onb .onb-ready").isVisible(), "plan-ready screen");
    assert.ok(await p.locator("#onb .onb-q span").count() >= 2, "rotation shown");
    await p.locator('#onb [data-onb="go"]').click(); await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => picked), true, "first workout started");
    assert.equal(await p.locator(".gs-tips .gs-bub").count(), 1, "one tip at a time (review round 2, A12)"); await p.locator("[data-gsn]").click();
    assert.match((await p.locator(".gs-tips").innerText()), /Tap its number|แตะเลขเซ็ต/, "tip points at the set number (review round 1)");
    await p.locator("[data-gsn]").click(); assert.match(await p.locator(".gs-tips").innerText(), /“จบ”|“Finish”/, "last tip uses the button's own word");
    await p.locator("[data-gsn]").click(); await p.waitForTimeout(100);
    const hints = await p.evaluate(() => [...document.querySelectorAll("#exs>.ex")].map((c, i) => ({ first: !!c.querySelector(".mk-first"), bw: allowsBlankWorkoutWeight(sessEx()[i]), txt: (c.querySelector(".mk-first") || {}).textContent || "" })));
    assert.ok(hints.some(h => h.first), "first-weight hint on a weighted exercise (N6)");
    hints.forEach(h => { assert.equal(h.first, !h.bw, "hint only where a weight is picked"); if (h.first) assert.match(h.txt, /2/, "hint says ~2 reps left"); });
    assert.equal(await p.locator(".gs-tips").count(), 0, "closed");
    assert.equal(await p.evaluate(() => localStorage.getItem("tip-wo")), "1", "only once");
  });

  await tc("skip on step 1 → typical numbers marked as an estimate; first-run language follows the phone", async ({ p }) => {
    await p.evaluate(() => { PROFILE = null; openOnboarding(); });
    await p.locator('#onb [data-onb="skip"]').click(); await p.waitForTimeout(150);
    assert.match(await p.locator("#onb .onb-n").first().innerText(), /2 \/ 4/);
    for (let i = 0; i < 2; i++) { await p.locator('#onb [data-onb="next"]').click(); await p.waitForTimeout(120); }
    await p.locator('#onb [data-onb="look"]').click(); await p.waitForTimeout(500);
    const pr = await p.evaluate(() => PROFILE && { age: PROFILE.age, h: PROFILE.h, w: PROFILE.w, est: PROFILE.est });
    assert.deepEqual(pr, { age: 30, h: 170, w: 70, est: 1 });
    const lg = await p.evaluate(() => { const d = Object.getOwnPropertyDescriptor(Navigator.prototype, "language"); Object.defineProperty(Navigator.prototype, "language", { get: () => "th-TH", configurable: true }); const a = devLang(); Object.defineProperty(Navigator.prototype, "language", { get: () => "en-US", configurable: true }); const b2 = devLang(); Object.defineProperty(Navigator.prototype, "language", d); return [a, b2]; });
    assert.deepEqual(lg, ["th", "en"]);
  });

  await tc("skip, then Back and real numbers → no longer an estimate", async ({ p }) => {
    await p.evaluate(() => { PROFILE = null; openOnboarding(); });
    await p.locator('#onb [data-onb="skip"]').click(); await p.waitForTimeout(150);
    await p.locator('#onb [data-onb="back"]').click(); await p.waitForTimeout(150);
    await p.fill('#onb [data-p="age"]', "41"); await p.fill('#onb [data-p="h"]', "160"); await p.fill('#onb [data-p="w"]', "55");
    for (let i = 0; i < 3; i++) { await p.locator('#onb [data-onb="next"]').click(); await p.waitForTimeout(120); }
    await p.locator('#onb [data-onb="look"]').click(); await p.waitForTimeout(500);
    assert.deepEqual(await p.evaluate(() => ({ age: PROFILE.age, h: PROFILE.h, w: PROFILE.w, est: PROFILE.est })), { age: 41, h: 160, w: 55, est: undefined });
  });

  // first-run language: a Thai phone gets Thai, but a saved choice or someone already using the app keeps theirs
  for (const [name, seed, want] of [["new Thai phone → Thai", {}, "th"], ["saved English beats a Thai phone", { lang: "en" }, "en"], ["existing user without a saved language keeps English", { gymlog: "[]" }, "en"]]) {
    const ctx = await b.newContext({ locale: "th-TH" }), p = await ctx.newPage();
    try {
      await p.addInitScript(sd => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.clear(); for (const k in sd) localStorage.setItem(k, sd[k]); } }, seed);
      await p.goto(`http://127.0.0.1:${srv.address().port}/`);
      await p.waitForFunction(() => typeof devLang === "function", null, { timeout: 15000 });
      assert.equal(await p.evaluate(() => lang), want);
      await p.reload(); await p.waitForFunction(() => typeof devLang === "function", null, { timeout: 15000 });
      assert.equal(await p.evaluate(() => lang), want, "same language after the app wrote its data and reopened");
      if (want === "th") assert.deepEqual(await p.evaluate(() => ["ใส่น้ำหนักก่อนติ๊ก", "ยังไม่ได้ติ๊กเซ็ตไหนเลย", "เซ็ตที่ติ๊กยังไม่ได้ใส่น้ำหนัก", "เซ็ตที่ยังไม่ติ๊กจะไม่ถูกบันทึก", "ยังไม่มีเซ็ตที่ติ๊ก", "ล้างน้ำหนักและยกเลิกติ๊กเซ็ตนี้แล้ว"].filter(k => /ติ๊ก/.test(t(k)))), [], "sets are not 'ticked' any more");
      console.log("ok", name);
    } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await ctx.close(); }
  }

  await tc("look around → Getting started, Train has the first program, Stats explains", async ({ p }) => {
    await p.locator('#onb [data-onb="look"]').click(); await p.waitForTimeout(700);
    const gs = await p.evaluate(() => ({ card: !!document.querySelector("#v-home .gs-card"), h: document.querySelector("#v-home .gs-h")?.textContent || "", done: document.querySelectorAll("#v-home .gs-i.done").length }));
    assert.ok(gs.card, "checklist on Today"); assert.match(gs.h, /2\/6/); assert.equal(gs.done, 2, "setup and the weight typed in it are ticked");
    await p.evaluate(() => { location.hash = "gym"; }); await p.waitForTimeout(500);
    assert.ok(await p.locator('#locpick .tw-card [data-tw="start"]').isVisible(), "Start offered right after setup");
    await p.evaluate(() => { location.hash = "stats"; }); await p.waitForTimeout(400);
    assert.ok(!(await p.locator("#v-stats .gs-stats").isVisible()), "no chart promise on the history page (charts removed)");
    // Hide removes the checklist for good
    await p.evaluate(() => { location.hash = ""; }); await p.waitForTimeout(400);
    await p.locator("#v-home .gs-hide").click(); await p.waitForTimeout(100);
    await p.evaluate(() => renderHome()); await p.waitForTimeout(100);
    assert.equal(await p.locator("#v-home .gs-card").count(), 0, "hidden");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
