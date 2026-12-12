// UX round 3 (mock tab 49): tab-bar toggle, − ลบเซ็ต next to + เพิ่มเซ็ต, ▶ how-to in the set header,
// change-exercise sheet as image cards, change button is a text button. Run: node tests/ux-round3.cjs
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
  const fresh = async () => {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem("scheme", "4"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof woListify === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); });
    await p.waitForTimeout(800);
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };
  const barOff = p => p.evaluate(() => document.documentElement.classList.contains("bar-off"));

  await tc("plan sheet ▶ Start: label visible (not accent on accent)", async ({ p }) => {
    await p.evaluate(() => { location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); });
    await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector("[data-twcard]").click()); await p.waitForTimeout(500);
    const c = await p.evaluate(() => { const b = document.querySelector("[data-twgo]"), s = getComputedStyle(b); return { fg: s.color, bg: s.backgroundColor, w: b.getBoundingClientRect().width }; });
    assert.notEqual(c.fg, c.bg, "label colour differs from fill: " + c.fg);
    assert.equal(c.fg, "rgb(0, 0, 0)");
  });

  await tc("tab bar: tap active tab hides it, ▲ brings it back, another tab navigates", async ({ p }) => {
    await p.evaluate(() => { location.hash = "home"; });
    await p.waitForTimeout(300);
    await p.locator("#tab-home").dispatchEvent("pointerdown"); await p.locator("#tab-home").dispatchEvent("click");
    assert.equal(await barOff(p), true, "active tab tap hides the bar");
    await p.click("#bar-handle");
    assert.equal(await barOff(p), false, "handle shows the bar");
    await p.locator("#tab-home").dispatchEvent("pointerdown"); await p.locator("#tab-home").dispatchEvent("click");
    assert.equal(await barOff(p), true);
    await p.evaluate(() => { location.hash = "stats"; }); await p.waitForTimeout(200);
    assert.equal(await barOff(p), false, "changing tab shows the bar again");
    await p.locator("#tab-gym").click(); await p.waitForTimeout(200);
    assert.equal(await barOff(p), false, "tapping another tab keeps the bar");
    assert.equal(await p.evaluate(() => location.hash), "#gym");
  });

  await tc("− ลบเซ็ต sits in one row with + เพิ่มเซ็ต and removes the last set", async ({ p }) => {
    const s = await p.evaluate(() => { const c = document.querySelector("#exs .ex.pg-on"), a = c.querySelector(".ls-add"), r = c.querySelector(".ls-rm");
      const ra = a.getBoundingClientRect(), rr = r.getBoundingClientRect();
      return { same: Math.abs(ra.top - rr.top) < 2, h: rr.height, n: c.querySelectorAll(".sets .st-d, .sets [data-set], .ls-del").length, dis: r.disabled }; });
    assert.ok(s.same, "same row"); assert.ok(s.h >= 44, "target >= 44px");
    const before = await p.evaluate(() => sessEx()[0].s);
    await p.click("#exs .pg-on .ls-rm");
    await p.waitForSelector("#cf-sheet:not([hidden])");
    await p.click('#cf-sheet [data-cf="1"]'); await p.waitForTimeout(300);
    const after = await p.evaluate(() => document.querySelectorAll("#exs .pg-on .ls-del").length);
    assert.equal(after, before - 1, "one set removed");
  });

  await tc("▶ how-to button is in the set header and opens the how-to sheet", async ({ p }) => {
    const has = await p.evaluate(() => { const c = document.querySelector("#exs .ex.pg-on"); const b = c.querySelector(".mk-h .mk-how"); const r = b && b.getBoundingClientRect(); return b ? { w: r.width, h: r.height } : null; });
    if (!has) { console.log("  (no demo on first exercise: how-to button check skipped)"); return; }
    assert.ok(has.w >= 44 && has.h >= 44, "44px target");
    await p.click("#exs .pg-on .mk-how");
    await p.waitForTimeout(500);
    assert.ok(await p.evaluate(() => !!document.querySelector("#how-modal:not([hidden]), #gen-sheet:not([hidden]), .how-sheet")), "how-to opens");
  });

  await tc("change exercise: text button + image cards, pick still replaces", async ({ p }) => {
    const label = await p.evaluate(() => getComputedStyle(document.querySelector("#exs .pg-on .wl-rep"), "::after").content);
    assert.ok(/เปลี่ยน|Change|Replace/.test(label), "text label on change button: " + label);
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    await p.waitForTimeout(200);
    assert.ok(await p.evaluate(() => document.querySelectorAll("#gen-sheet .rp-opt.lib-row").length > 0), "cards use the library card");
    const picked = await p.evaluate(() => document.querySelector("#gen-sheet .rp-opt").dataset.rp);
    await p.click("#gen-sheet .rp-opt"); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => sessEx()[0].id), picked);
  });

  await tc("pill tab bar: selected tab shows its label, the others are 44px circles; bar fits the screen", async ({ p }) => {
    const r = await p.evaluate(() => { const n = document.querySelector("nav.tabbar"), tabs = [...n.querySelectorAll(".tab")], sel = tabs.find(t => t.getAttribute("aria-selected") === "true");
      const rect = e => e.getBoundingClientRect(), lab = e => rect(e.querySelector("small"));
      return { fits: n.scrollWidth <= n.clientWidth + 1, radius: getComputedStyle(n).borderRadius, selLabel: lab(sel).width, others: tabs.filter(t => t !== sel).map(t => [Math.round(rect(t).width), Math.round(rect(t).height), lab(t).width <= 1]) }; });
    assert.ok(r.fits, "no overflow"); assert.ok(parseFloat(r.radius) >= 30, "pill radius " + r.radius);
    assert.ok(r.selLabel > 20, "selected label visible"); r.others.forEach(o => { assert.equal(o[0], 44); assert.equal(o[1], 44); assert.ok(o[2], "label hidden visually"); });
  });

  await tc("pill tab bar: label never spills out of the capsule at 320/360/375/430, every tab", async ({ p }) => {
    for (const [lg, w] of [["th", 320], ["th", 360], ["th", 375], ["th", 430], ["en", 320], ["en", 375]]) {
      await p.evaluate(x => { lang = x; applyStatic(); }, lg);
      await p.setViewportSize({ width: w, height: 812 });
      for (const h of ["home", "food", "gym", "stats", "more"]) {
        await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(150);
        const r = await p.evaluate(() => { const n = document.querySelector("nav.tabbar"), nr = n.getBoundingClientRect(), sel = n.querySelector('.tab[aria-selected="true"]');
          if (!sel) return null; const sr = sel.getBoundingClientRect(), l = sel.querySelector("small").getBoundingClientRect(), c = sel.querySelector("span").getBoundingClientRect();
          const tabs = [...n.querySelectorAll(".tab")].map(t => t.getBoundingClientRect());
          return { inNav: tabs.every(t => t.left >= nr.left - 1 && t.right <= nr.right + 1), labelIn: l.width <= 1 || (l.right <= c.left + 1 && l.left >= sr.left - 1), chipIn: c.right <= sr.right + 1 }; });
        if (!r) continue;
        assert.ok(r.inNav && r.labelIn && r.chipIn, `${lg} ${h} @${w}: ${JSON.stringify(r)}`);
      }
    }
  });

  await tc("change exercise: a card without a demo keeps its muscle map inside the picture (no stray caption)", async ({ p }) => {
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt"); await p.waitForTimeout(250);
    const r = await p.evaluate(() => [...document.querySelectorAll("#gen-sheet .rp-list .lib-img.nog")].map(i => { const mm = i.querySelector(".lib-mm"), mt = i.querySelector(".lib-mt"), a = i.getBoundingClientRect();
      const inside = e => { const b = e.getBoundingClientRect(); return b.left >= a.left - 1 && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1; };
      return { mm: mm && getComputedStyle(mm).position, inside: (!mm || inside(mm)) && (!mt || inside(mt)), color: mt && getComputedStyle(mt).color }; }));
    r.forEach(x => { assert.equal(x.mm, "absolute"); assert.ok(x.inside, "inside the picture"); });
  });

  await tc("every modal sits on a solid surface with a dim backdrop, above the tab bar", async ({ p }) => {
    await p.evaluate(() => { cfm("t", "s"); });   // dynamic #cf-sheet
    await p.waitForSelector("#cf-sheet:not([hidden])");
    await p.evaluate(() => { document.getElementById("cf-sheet").hidden = true; const d = document.createElement("div"); d.id = "tx-ask"; d.className = "tx-ask"; d.innerHTML = '<div class="tx-ask-in"><b>x</b></div>'; document.body.appendChild(d); });
    const r = await p.evaluate(() => { const a = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const v = m[1].split(/[ ,\/]+/).filter(Boolean); return v.length > 3 ? parseFloat(v[3]) : 1; };
      const tab = +getComputedStyle(document.querySelector("nav.tabbar")).zIndex;
      return [...document.querySelectorAll(".modal,#tx-ask")].map(m => { const i = m.firstElementChild, mc = getComputedStyle(m), ic = i && getComputedStyle(i);
        return { id: m.id, z: +mc.zIndex, tab, surface: ic ? Math.max(a(ic.backgroundColor), a(mc.backgroundColor)) : 1, flat: !ic || (ic.backgroundImage === "none" && (ic.backdropFilter || "none") === "none"), backdrop: a(mc.backgroundColor) }; }); });
    r.forEach(m => { assert.ok(m.z > m.tab, m.id + " above the tab bar (" + m.z + " vs " + m.tab + ")"); assert.equal(m.surface, 1, m.id + " solid surface"); assert.ok(m.flat || ["login", "onb", "claim"].includes(m.id), m.id + " no gradient / blur on the surface"); });
    ["pad", "prog-sheet", "day-sheet", "bad-modal", "gen-sheet", "cf-sheet", "tx-ask"].forEach(id => { const m = r.find(x => x.id === id); assert.ok(m && m.backdrop >= 0.6, id + " dim backdrop " + (m && m.backdrop)); });
  });

  await b.close(); srv.close();
  if (fails.length) { console.log("FAILED:", fails.join(", ")); process.exit(1); }
  console.log("PASS");
})();
