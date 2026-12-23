// One-page workout list + "Replace" (today only).
// Checks: every exercise is on the page (current card + one-line rows); tapping a row opens that exercise;
// Replace swaps the exercise for today without touching the program; the saved workout uses the new
// exercise; Undo restores the original; the old "paired exercise" (⇄ alt) button is gone.
// Run: node tests/workout-replace.cjs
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
    const ctx = await b.newContext({ viewport: { width: 430, height: 932 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { const T0 = new Date("2026-11-19T10:00:00").getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; localStorage.setItem("scheme", "4"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof startPlanItem === "function" && typeof woListify === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; cancelProg(); setDayMode("train"); pickLoc("gym"); startPlanItem("push", true); });
    await p.waitForTimeout(700);
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };

  await tc("exercise search matches word starts (review round 4, L6): 'row' finds rows, not 'Throw'", async ({ p }) => {
    await p.evaluate(() => openLib());
    await p.waitForFunction(() => Array.isArray(CAT) && CAT.length > 0, null, { timeout: 15000 });   // the big catalog holds the "Throw" moves
    assert.ok(await p.evaluate(() => CAT.some(c => /throw/i.test(c.n))), "catalog has Throw moves (else this test proves nothing)");
    const look = q => p.evaluate(q => { libQ = q; renderLib(); return document.getElementById("lib-list").innerText; }, q);
    await look("row");   // check the whole filtered list, not only the first 80 rows drawn
    const all = await p.evaluate(() => (window.__libAll || []).map(x => x.n || ""));
    assert.ok(all.filter(n => /\brow\b/i.test(n)).length > 3, "rows listed"); assert.equal(all.filter(n => /throw/i.test(n)).length, 0, "no Throw");
    // a hyphenated word still finds its exercise ("one-arm", "pull-up")
    const hy = await p.evaluate(() => { const x = EXLIB.concat(CAT || []).find(x => /[a-z]-[a-z]/i.test(x.n || "")); return x && { n: x.n, q: x.n.match(/[a-z]+-[a-z]+/i)[0] }; });
    assert.ok(hy, "a hyphenated name exists"); assert.ok((await look(hy.q)).includes(hy.n), `"${hy.q}" finds ${hy.n}`);
    await p.evaluate(() => { try { closeLib(); } catch (e) { document.getElementById("lib-modal").hidden = true; } });
  });

  await tc("all exercises on one page", async ({ p }) => {
    const s = await p.evaluate(() => ({ cards: document.querySelectorAll("#exs>.ex").length, mini: document.querySelectorAll("#exs>.ex.wl-mini .wl-row").length,
      cur: document.querySelectorAll("#exs>.ex.pg-on").length, n: sessEx().length, alt: document.querySelectorAll("#exs [data-alt]").length,
      vis: [...document.querySelectorAll("#exs .wl-row")].filter(r => r.getBoundingClientRect().height > 0).length }));
    assert.equal(s.cur, 1, "one expanded card");
    assert.equal(s.mini, s.n - 1, "every other exercise is a one-line row");
    assert.equal(s.vis, s.n - 1, "rows are visible");
    assert.equal(s.alt, 0, "no paired-exercise (alt) button");
  });

  await tc("tap a row opens that exercise", async ({ p }) => {
    const want = await p.evaluate(() => sessEx()[2].id);
    await p.locator("#exs>.ex").nth(2).locator(".wl-row").click();
    await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => sessEx()[woIdx].id), want);
    assert.ok(await p.evaluate(() => document.querySelectorAll("#exs>.ex")[2].classList.contains("pg-on")));
  });

  await tc("replace is today only and saved with the new exercise", async ({ p }) => {
    const before = await p.evaluate(() => ({ prog: PROGS.push.ex[0].id, cur: sessEx()[0].id }));
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    const picked = await p.evaluate(() => document.querySelector("#gen-sheet .rp-opt").dataset.rp);
    await p.click("#gen-sheet .rp-opt");
    await p.waitForTimeout(250);
    const after = await p.evaluate(() => ({ prog: PROGS.push.ex[0].id, cur: sessEx()[0].id, was: !!document.querySelector("#exs .pg-on .wl-was") }));
    assert.equal(after.prog, before.prog, "program untouched");
    assert.equal(after.cur, picked, "session uses the replacement");
    assert.ok(after.was, "card shows 'replaced …' tag");
    // log one set of the new exercise and save
    const rec = await p.evaluate(() => { const e = sessEx()[0]; draft.ex[e.id] = [{ kg: 20, reps: "8", ok: true }]; save("gymdraft", draft); return newWorkoutRecord(TODAY, "push"); });
    assert.ok(rec && rec.ex[picked], "saved record has the new exercise");
    assert.ok(!rec.ex[before.cur], "untouched original is not in the record");
  });

  await tc("undo bar restores the original exercise", async ({ p }) => {
    const orig = await p.evaluate(() => sessEx()[0].id);
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    await p.click("#gen-sheet .rp-opt");
    await p.waitForSelector("#undo-bar:not([hidden]) [data-undo]", { timeout: 3000, state: "attached" });
    assert.notEqual(await p.evaluate(() => sessEx()[0].id), orig);
    await p.evaluate(() => document.querySelector("#undo-bar [data-undo]").click());
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => sessEx()[0].id), orig, "undo brings the original back");
  });

  await tc("ticked original is kept in the record when replaced", async ({ p }) => {
    const orig = await p.evaluate(() => { const e = sessEx()[0]; draft.ex[e.id] = [{ kg: 30, reps: "8", ok: true }]; save("gymdraft", draft); renderEx(); return e.id; });
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    const picked = await p.evaluate(() => document.querySelector("#gen-sheet .rp-opt").dataset.rp);
    await p.click("#gen-sheet .rp-opt");
    await p.waitForTimeout(200);
    const rec = await p.evaluate(id => { draft.ex[id] = [{ kg: 20, reps: "8", ok: true }]; return newWorkoutRecord(TODAY, "push"); }, picked);
    assert.ok(rec.ex[orig], "ticked original kept");
    assert.ok(rec.ex[picked], "replacement saved");
  });

  await tc("search finds catalog exercises (not only the own library) and picks one", async ({ p }) => {
    await p.waitForFunction(() => Array.isArray(CAT) && CAT.length > 100, null, { timeout: 10000 });
    const want = await p.evaluate(() => { const own = new Set(EXLIB.map(x => x.id));
      const c = CAT.find(x => /^barbell lunge$/i.test(x.n)); return c && !own.has(c.id) ? c.id : null; });
    assert.ok(want, "Barbell Lunge is a catalog-only exercise in this fixture");
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    await p.click("#gen-sheet .rp-q");
    await p.keyboard.type("lunge");
    await p.waitForSelector(`#gen-sheet .rp-opt[data-rp="${want}"]`, { timeout: 3000 });
    const s = await p.evaluate(() => [...document.querySelectorAll("#gen-sheet .rp-list .rp-opt")].map(o => ({ n: o.querySelector("b") && o.querySelector("b").textContent, card: o.classList.contains("lib-row") })));
    assert.ok(s.length > 1, "several lunge results");
    assert.ok(s.every(x => /lunge/i.test(x.n)), "every result matches the query: " + s.map(x => x.n).join(", "));
    assert.ok(s.every(x => x.card), "catalog results use the image cards");
    await p.click(`#gen-sheet .rp-opt[data-rp="${want}"]`);
    await p.waitForTimeout(250);
    const after = await p.evaluate(id => ({ cur: sessEx()[0].id, inLib: EXLIB.some(x => x.id === id), saved: JSON.parse(localStorage.getItem("exlib")).some(x => x.id === id) }), want);
    assert.equal(after.cur, want, "session uses the catalog exercise");
    assert.ok(after.inLib && after.saved, "picked catalog exercise joins the library");
  });

  await tc("search typed before the catalog loads fills in once it arrives; cancel stops it", async ({ p }) => {
    await p.waitForFunction(() => Array.isArray(CAT) && CAT.length > 100, null, { timeout: 10000 });
    await p.evaluate(() => { window.__cat = CAT; CAT = null; catLoading = true; });   // pretend the catalog is still loading
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-q");
    await p.click("#gen-sheet .rp-q"); await p.keyboard.type("lunge");
    await p.waitForTimeout(150);
    await p.evaluate(() => { CAT = window.__cat; catLoading = false; });
    await p.waitForFunction(() => [...document.querySelectorAll("#gen-sheet .rp-opt b")].some(b => /barbell lunge/i.test(b.textContent)), null, { timeout: 3000 });
    await p.evaluate(() => { CAT = null; catLoading = true; });
    await p.fill("#gen-sheet .rp-q", "squat");
    await p.click("#gen-sheet [data-gen-close]");
    await p.evaluate(() => { CAT = window.__cat; catLoading = false; });
    await p.waitForTimeout(900);   // the pending redraw must not throw or reopen anything
    assert.ok(await p.evaluate(() => document.getElementById("gen-sheet").hidden), "sheet stays closed");
  });

  await tc("search with no match shows the empty note; a chip clears the search", async ({ p }) => {
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    await p.fill("#gen-sheet .rp-q", "zzqxnotanexercise");
    await p.waitForTimeout(150);
    assert.equal(await p.locator("#gen-sheet .rp-list .rp-opt").count(), 0);
    await p.click('#gen-sheet [data-rm="all"]');
    await p.waitForTimeout(150);
    assert.equal(await p.inputValue("#gen-sheet .rp-q"), "");
    assert.ok(await p.locator("#gen-sheet .rp-list .rp-opt").count() > 0);
  });

  // mock tab 87: the name keeps the card's width, actions sit under it, folded rows say what they stand in for
  for (const l of ["en", "th"]) for (const w of [320, 390]) await tc(`swap UI is readable at ${w}px (${l})`, async ({ p }) => {
    await p.setViewportSize({ width: w, height: 844 });
    await p.evaluate(l => { lang = l; renderAll(); goEx(1); }, l); await p.waitForTimeout(300);
    const m = await p.evaluate(() => { const r = q => document.querySelector("#exs .pg-on " + q).getBoundingClientRect(), hd = r(".mk-h"), rep = r(".wl-rep"), how = document.querySelector("#exs .pg-on .mk-how")?.getBoundingClientRect();
      return { hd: hd.width, name: r(".mk-t>b").width, hint: r(".mk-t>small").width, below: rep.top - r(".mk-t>small").bottom, inCard: rep.right <= hd.right + 1, h: rep.height, apart: !how || how.right <= rep.left, rows: [...document.querySelectorAll("#exs .wl-row .wl-sw")].map(b => Math.round(b.getBoundingClientRect().right)), over: document.documentElement.scrollWidth - innerWidth }; });
    assert.ok(m.name >= m.hd - 60, `name gets the width: ${m.name} of ${m.hd}`); assert.ok(m.hint >= m.hd - 1, "hint gets the full width");
    assert.ok(m.below >= 0 && m.inCard && m.h >= 44 && m.apart, "Change sits under the text, 44px, not over How to: " + JSON.stringify(m));
    assert.ok(m.rows.length > 1 && new Set(m.rows).size === 1, "Change lines up in every row: " + m.rows); assert.ok(m.over <= 0, "no sideways scroll");
  });

  await tc("Change on a folded row replaces that exercise; the row says what it replaced; labels follow the language", async ({ p }) => {
    const was = await p.evaluate(() => sessEx()[2].n), open = await p.evaluate(() => sessEx()[woIdx].id);
    await p.locator("#exs>.ex").nth(2).locator(".wl-sw").click();
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    assert.equal(await p.textContent("#gen-sheet .rp-now b"), was, "sheet names the exercise being replaced");
    const picked = await p.evaluate(() => document.querySelector("#gen-sheet .rp-opt").dataset.rp);
    await p.click("#gen-sheet .rp-opt"); await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(() => [sessEx()[2].id, sessEx()[woIdx].id]), [picked, open], "only that row changed");
    for (const [l, chg, tag] of [["en", "Change", "Replaces "], ["th", "เปลี่ยน", "แทน "]]) {
      await p.evaluate(l => { lang = l; renderAll(); }, l); await p.waitForTimeout(300);
      const tx = await p.evaluate(() => { const r = document.querySelectorAll("#exs>.ex")[2]; return [r.querySelector(".wl-sw").textContent, r.querySelector(".wl-s").textContent, document.querySelector("#exs .pg-on .wl-rep").textContent]; });
      assert.equal(tx[0], chg); assert.ok(tx[1].includes(tag + was), tx[1]); assert.ok(tx[2].startsWith(chg), tx[2]);
    }
    await p.evaluate(() => goEx(2)); await p.waitForTimeout(300);
    assert.equal(await p.textContent("#exs .pg-on .wl-was span"), `แทน ${was} · เฉพาะวันนี้`, "open card says it too");
  });

  await tc("sheet shows the current exercise's picture; a name with HTML stays text", async ({ p }) => {
    await p.click("#exs .pg-on .wl-rep"); await p.waitForSelector("#gen-sheet:not([hidden]) .rp-now");
    const [want, src] = await p.evaluate(() => { const e = sessEx()[woIdx]; return [gifOf(EXLIB.find(z => z.id === e.id) || e) || null, document.querySelector(".rp-now img")?.getAttribute("src") || null]; });
    assert.equal(src, want); await p.evaluate(() => closeGen());
    const bad = `<img src=x onerror="window.__xss=1">`;
    await p.evaluate(n => { PROGS[cur].ex[1].n = n; PROGS[cur].ex[2].n = n; draft.swap = { prog: cur, map: { [PROGS[cur].ex[2].id]: { ...PROGS[cur].ex[2], id: "x-swap", n } } }; renderEx(); goEx(1); }, bad);
    await p.waitForTimeout(300); await p.click("#exs .pg-on .wl-rep"); await p.waitForTimeout(300);
    assert.equal(await p.textContent(".rp-now b"), bad); assert.ok((await p.locator("#exs>.ex").nth(2).locator(".wl-s").textContent()).includes(bad));
    assert.equal(await p.evaluate(() => window.__xss), undefined, "no script ran");
  });

  await tc("replace while editing a past workout moves its sets", async ({ p }) => {
    await p.evaluate(() => { cancelProg(); logs = [{ date: "2026-11-12", prog: "push", loc: "gym", ex: { "chest-press": [{ kg: 40, reps: 8 }, { kg: 40, reps: 7 }], "incline-db": [{ kg: 12, reps: 8 }] } }]; save("gymlog", logs); renderSessions(); });
    await p.locator("#tab-more").dispatchEvent("click"); await p.locator('[data-sv-go="hist"]').dispatchEvent("click");
    await p.locator('#hist-mode [data-m="list"]').dispatchEvent("click");
    const row = p.locator("#sessions details").first();
    if (!await row.evaluate(el => el.open)) await row.locator("summary").click();
    await row.locator("[data-ed]").click();
    await p.waitForTimeout(600);
    const first = await p.evaluate(() => sessEx()[woIdx].id);
    assert.equal(first, "chest-press");
    assert.ok(await p.locator("#exs .pg-on .wl-rep").isVisible(), "Replace offered in history edit");
    await p.click("#exs .pg-on .wl-rep");
    await p.waitForSelector("#gen-sheet:not([hidden]) .rp-opt");
    const picked = await p.evaluate(() => document.querySelector("#gen-sheet .rp-opt").dataset.rp);
    await p.click("#gen-sheet .rp-opt");
    await p.waitForTimeout(300);
    assert.ok(await p.evaluate(() => !!document.querySelector("#exs .pg-on .wl-was")), "replaced tag");
    await p.locator(".wt-fin").click();
    const ok = p.locator('#gen-sheet:not([hidden]) #fin-ok, #cf-sheet:not([hidden]) [data-cf="1"]').first();
    if (await ok.isVisible().catch(() => false)) await ok.click();
    await p.waitForTimeout(400);
    const log = await p.evaluate(() => JSON.parse(localStorage.getItem("gymlog")).find(l => l.date === "2026-11-12"));
    assert.ok(log, "log still there");
    assert.ok(!log.ex["chest-press"], "old exercise gone from the log");
    assert.deepEqual(log.ex[picked].map(x => [x.kg, x.reps]), [[40, 8], [40, 7]], "sets moved to the new exercise");
    assert.ok(log.ex["incline-db"], "other exercises untouched");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
