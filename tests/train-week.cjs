// Train, option G: the week as rows, today as a card. Start / switch place / rest / ⇄ weekly schedule / all programs.
// Run: node tests/train-week.cjs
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
    const ctx = await b.newContext({ viewport: { width: 430, height: 932 } }), p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(() => { const T0 = new Date("2026-11-24T10:00:00").getTime(), real = Date.now(), R = Date;   // a Tuesday
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; localStorage.setItem("scheme", "4"); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof renderPlan === "function" && typeof planList === "function", null, { timeout: 15000 });
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "gym"; });
    await p.waitForSelector("#locpick .tw", { timeout: 5000 });
    return { p, ctx, errs };
  };
  const tc = async (name, fn) => { const w = await fresh(); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n").slice(0, 14).join(" ")); } finally { await w.ctx.close(); } };

  await tc("rotation boxes + today's card, old list hidden", async ({ p }) => {
    const s = await p.evaluate(() => ({ boxes: document.querySelectorAll("#locpick .tw-q button").length, card: document.querySelectorAll("#locpick .tw-card").length,
      old: [...document.querySelectorAll("#locpick .pl-row")].filter(r => r.getBoundingClientRect().height > 0).length,
      ex: document.querySelectorAll("#locpick .tw-card .tw-ex > div").length, nx: document.querySelectorAll("#locpick .tw-q .nx").length }));
    assert.ok(s.boxes >= 2, "rotation boxes"); assert.equal(s.card, 1); assert.equal(s.old, 0, "old rows hidden");
    assert.equal(s.nx, 1, "today's box highlighted"); assert.ok(s.ex >= 3, "today's exercises listed");
    // review round 1: today's box says "today", and rest / pick another / Start sit above the exercise list
    const r1 = await p.evaluate(() => { const c = document.querySelector("#locpick .tw-card"), a = c.querySelector(".tw-act"), x = c.querySelector(".tw-ex");
      return { tile: document.querySelector("#locpick .tw-q .nx small").textContent.trim(), above: !!(a && x && a.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
    assert.match(r1.tile, /^(today|วันนี้)$/); assert.ok(r1.above, "actions above the exercise list");
  });

  await tc("after a break, today is the next one in line; tapping a box picks another", async ({ p }) => {
    const names = await p.evaluate(() => [...document.querySelectorAll("#locpick .tw-q button b")].map(x => x.textContent));
    const [first, second, third] = names;
    await p.evaluate(([n]) => { const k = Object.keys(PROGS).find(q => PROGS[q].name.startsWith(n) && !isCardio(PROGS[q]));
      logs.push({ date: "2026-11-14", prog: k, loc: locOf(PROGS[k]), ex: { x: [{ kg: 10, reps: 8 }] } }); save("gymlog", logs);
      dayPlan = { date: TODAY, add: [], del: [] }; save("dayplan", dayPlan); renderGym(); }, [first]);
    await p.waitForTimeout(300);
    assert.equal((await p.locator("#locpick .tw-card .tw-ch b").innerText()).trim(), second, "today = next in line");
    await p.locator("#locpick .tw-q button").nth(2).click(); await p.waitForTimeout(300);
    assert.equal((await p.locator("#locpick .tw-card .tw-ch b").innerText()).trim(), third, "picked box → today's program");
    assert.equal(await p.locator("#locpick .tw-q button").nth(2).evaluate(b => b.classList.contains("nx")), true);
  });

  await tc("a day with no schedule still gets the next program", async ({ p }) => {
    await p.evaluate(() => { Object.values(PROGS).forEach(P => { if (!isCardio(P)) P.days = (P.days || []).filter(d => d !== 2); }); saveProgs();
      dayPlan = { date: TODAY, add: [], del: [] }; save("dayplan", dayPlan); renderGym(); });
    await p.waitForTimeout(300);
    assert.ok(await p.locator('#locpick .tw-card [data-tw="start"]').isVisible(), "Start offered on an unscheduled day");
  });

  await tc("place switch + Start starts that program", async ({ p }) => {
    const tabs = p.locator("#locpick .tw-tabs [data-twk]");
    if (await tabs.count() > 1) { await tabs.nth(1).click(); await p.waitForTimeout(150); }
    const k = await p.locator('#locpick [data-tw="start"]').getAttribute("data-k");
    await p.locator('#locpick [data-tw="start"]').click(); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => cur), k, "started the chosen program");
    assert.ok(await p.evaluate(() => picked), "workout open");
  });

  await tc("rest today, then train instead", async ({ p }) => {
    await p.locator('#locpick [data-tw="rest"]').click(); await p.waitForTimeout(250);
    assert.equal(await p.evaluate(() => dayMode()), "rest");
    assert.ok(await p.locator('#locpick [data-tw="unrest"]').isVisible());
    await p.locator('#locpick [data-tw="unrest"]').click(); await p.waitForTimeout(250);
    assert.equal(await p.evaluate(() => dayMode()), null);
  });

  await tc("no program list on the page; extra programs today show under Also today and ✕ takes them off", async ({ p }) => {
    const vis = () => p.evaluate(() => { const e = document.querySelector("#locpick .pl-all"); return !!e && e.getBoundingClientRect().height > 0; });
    assert.equal(await vis(), false, "All programs list gone");
    assert.ok(await p.locator('#locpick [data-tw="manage"]').isVisible(), "Manage › still there");
    const extra = await p.evaluate(() => { const card = document.querySelector("#locpick .tw-card .tw-ch b").textContent;
      const k = Object.keys(PROGS).find(q => !isCardio(PROGS[q]) && (PROGS[q].ex || []).length && !PROGS[q].name.startsWith(card)); planAdd(k); renderGym(); return k; });
    await p.waitForTimeout(250);
    const row = p.locator(`#locpick .tw-also [data-tw="drop"][data-k="${extra}"]`);
    assert.ok(await row.isVisible(), "extra program listed under Also today");
    await row.click(); await p.waitForTimeout(250);
    assert.equal(await p.evaluate(k => planList().includes(k), extra), false, "✕ removed it from today");
  });

  await tc("in-progress workout: Back, then Discard from the week card", async ({ p }) => {
    await p.locator('#locpick [data-tw="start"]').click(); await p.waitForTimeout(500);
    await p.evaluate(() => { const e = sessEx()[0]; draft.ex[e.id] = [{ kg: 20, reps: "8", ok: true }]; save("gymdraft", draft); });
    await p.locator("#wo-back").click(); await p.waitForTimeout(500);
    const d = p.locator('#locpick [data-tw="discard"]');
    assert.ok(await d.isVisible(), "Discard offered on the card");
    assert.ok(await p.locator('#locpick [data-tw="resume"]').isVisible(), "Resume offered");
    assert.equal(await p.locator("#wo-top").isVisible(), false, "workout bar not floating under the week");
    assert.equal(await p.locator("#locpick .tw-tabs").count(), 0, "card locked to the open workout");
    await d.click();
    await p.locator('#cf-sheet:not([hidden]) [data-cf="1"]').click(); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => picked), false, "workout cancelled");
    assert.ok(await p.locator('#locpick [data-tw="start"]').isVisible(), "back to Start");
  });

  await tc("Today card lists every exercise — no fold button", async ({ p }) => {
    const k = await p.evaluate(() => document.querySelector("#locpick [data-twcard]").dataset.twcard), n = await p.evaluate(k => PROGS[k].ex.length, k);
    assert.ok(n > 5, "program has more than 5 exercises");
    assert.equal(await p.locator("#locpick .tw-card .tw-ex > div").count(), n, "all exercises listed");
    assert.equal(await p.locator("#locpick [data-twmore], #locpick .tw-more").count(), 0, "no Show more / Show less");
  });

  await tc("tap the card: not started → targets + last time, Start; done → set tables + Share", async ({ p }) => {
    const k = await p.evaluate(() => { const k = document.querySelector("#locpick [data-twcard]").dataset.twcard, id = PROGS[k].ex[0].id;
      logs.push({ date: "2026-11-20", prog: k, loc: locOf(PROGS[k]), ex: { [id]: [{ kg: 15, reps: 8 }, { kg: 17.5, reps: 8 }] } }); save("gymlog", logs); renderGym(); return k; });
    await p.waitForTimeout(250);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.locator('#gen-body [data-twtab="hist"]').click();
    await p.waitForSelector("#gen-sheet:not([hidden]) .tw-tb");
    const t1 = await p.evaluate(() => ({ n: document.querySelectorAll("#gen-body .tw-tb").length, first: document.querySelector("#gen-body .tw-tb table")?.innerText || "", go: !!document.querySelector("#gen-body [data-twgo]") }));
    assert.ok(t1.n >= 3, "every exercise listed"); assert.match(t1.first, /\b15\b/); assert.match(t1.first, /17\.5/); assert.ok(t1.go, "Start in the sheet");
    await p.evaluate(() => closeGen());
    // the same exercise done TODAY in another program → that's the latest "last time" (Push A today → Push B's sheet)
    await p.evaluate(k => { const id = PROGS[k].ex[0].id; logs.push({ date: TODAY, prog: "zz-other", loc: locOf(PROGS[k]), ex: { [id]: [{ kg: 22.5, reps: 6 }] } }); save("gymlog", logs); renderGym(); }, k);
    await p.waitForTimeout(250);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.waitForSelector("#gen-sheet:not([hidden]) [data-twgo]");
    assert.match(await p.locator("#gen-body .tw-tb table").first().innerText(), /22\.5\s+6\b/, "today's sets from another program count");
    await p.evaluate(() => { closeGen(); logs = logs.filter(l => l.prog !== "zz-other"); save("gymlog", logs); renderGym(); });
    await p.waitForTimeout(150);
    // finish it today → the sheet shows today's sets and Share
    await p.evaluate(k => { const id = PROGS[k].ex[0].id; logs.push({ date: TODAY, prog: k, loc: locOf(PROGS[k]), ex: { [id]: [{ kg: 20, reps: 5 }] } }); save("gymlog", logs); renderGym(); }, k);
    await p.waitForTimeout(250);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.waitForSelector("#gen-sheet:not([hidden]) [data-twsh]");
    assert.match(await p.locator("#gen-body .tw-tb table").first().innerText(), /20\s+5\b/);
  });

  await tc("History tab: week strip — dots on logged days, tap a day for its sets, ‹ › weeks, month view, edit that day", async ({ p }) => {
    const k = await p.evaluate(() => { const k = document.querySelector("#locpick [data-twcard]").dataset.twcard, P = PROGS[k], a = P.ex[0].id, b2 = P.ex[1].id, L0 = locOf(P);
      const d = n => { const x = new Date(TODAY + "T12:00:00"); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
      window.__d = { w1: d(7), w2: d(14), o: d(3) };
      logs.push({ date: __d.w2, prog: k, loc: L0, ex: { [a]: [{ kg: 12, reps: 8 }] } }, { date: __d.w1, prog: k, loc: L0, ex: { [a]: [{ kg: 14, reps: 8 }, { kg: 16, reps: 5 }] } },
        { date: __d.o, prog: "zz-other", pn: "Pull A", loc: L0, ex: { [b2]: [{ kg: 45, reps: 8 }] } }, { date: __d.o, prog: "zz-legs", pn: "Legs", loc: L0, ex: { "zz-none": [{ kg: 50, reps: 5 }] } });
      logs.sort((x, y) => x.date.localeCompare(y.date)); save("gymlog", logs); renderGym(); return k; });
    const D = await p.evaluate(() => __d);
    await p.waitForTimeout(250);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.locator('#gen-body [data-twtab="hist"]').click();
    await p.waitForSelector("#gen-body .tw-ws");
    // opens on the latest day any of these exercises was done: Pull A, 3 days ago (silver dot) — 2nd exercise has sets, 1st "not done that day"
    const s1 = await p.evaluate(() => ({ sel: document.querySelector("#gen-body .tw-dd.sel")?.dataset.hday, head: document.querySelector("#gen-body .tw-hdh").innerText,
      t: [...document.querySelectorAll("#gen-body .tw-tbs .tw-tb")].slice(0, 2).map(x => x.innerText) }));
    assert.equal(s1.sel, D.o); assert.match(s1.head, /Pull A/); assert.match(s1.t[0], /not done that day/); assert.match(s1.t[1], /45\s+8\b/);
    assert.equal(await p.locator(`#gen-body .tw-dd.o[data-hday="${D.o}"]`).count() + await p.locator(`#gen-body .tw-dd.sel[data-hday="${D.o}"]`).count() >= 1, true);
    // 7 day buttons; › disabled on this week; days without a workout (or only unrelated ones) can't be tapped
    assert.equal(await p.locator("#gen-body .tw-ws .tw-dd").count(), 7);
    const thisWk = await p.evaluate(D => { const m = s => { const x = new Date(s + "T12:00:00"); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toDateString(); }; return m(D.o) === m(TODAY); }, D);
    assert.equal(await p.locator('#gen-body [data-hwk="1"]').isDisabled(), thisWk, "› only goes up to this week");
    // the week with w1 (same weekday last week): yellow dot, tap → this program's sets
    const sameWk = await p.evaluate(D => { const m = s => { const x = new Date(s + "T12:00:00"); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toDateString(); }; return m(D.w1) === m(D.o); }, D);
    if (!sameWk) await p.locator('#gen-body [data-hwk="-1"]').click();
    await p.locator(`#gen-body .tw-dd.t[data-hday="${D.w1}"]`).click();
    await p.waitForTimeout(100);
    assert.match(await p.locator("#gen-body .tw-tbs .tw-tb").first().innerText(), /14\s+8\b[\s\S]*16\s+5\b/);
    assert.match(await p.locator("#gen-body .tw-tbs .tw-tb").first().locator("b small").innerText(), /^\d+×\d+/, "target as plain numbers, own line");
    // month view: dots on both logged days; tap w2 → strip jumps to that week
    await p.locator("#gen-body [data-hcal]").click();
    await p.waitForSelector("#gen-body .tw-cal");
    if (!(await p.locator(`#gen-body .tw-cal [data-hday="${D.w2}"]`).count())) await p.locator('#gen-body [data-hmo="-1"]').click();
    assert.ok(await p.locator(`#gen-body .tw-cal .tw-dd.t[data-hday="${D.w2}"]`).isEnabled());
    await p.locator(`#gen-body .tw-cal [data-hday="${D.w2}"]`).click();
    await p.waitForTimeout(100);
    assert.equal(await p.locator("#gen-body .tw-cal").count(), 0, "month view folds after picking");
    assert.equal(await p.locator(`#gen-body .tw-ws .tw-dd.sel[data-hday="${D.w2}"]`).count(), 1, "strip shows that week, day picked");
    assert.match(await p.locator("#gen-body .tw-tbs .tw-tb").first().innerText(), /12\s+8\b/);
    // tap that table → Log a missed workout for that day, starting from what was logged then
    await p.locator("#gen-body .tw-tbs .tw-tb").first().click();
    await p.waitForSelector("#gen-body .tw-bfe");
    assert.equal(await p.locator("#gen-body [data-bfdate]").inputValue(), D.w2);
    assert.equal(await p.locator("#gen-body .tw-bfe").first().locator("[data-bfkg]").first().inputValue(), "12");
  });

  await tc("forgot to log: ✎ Log a missed workout saves a past day, exercise by exercise", async ({ p }) => {
    const k = await p.evaluate(() => { const k = document.querySelector("#locpick [data-twcard]").dataset.twcard;
      logs.push({ date: "2026-11-20", prog: k, loc: locOf(PROGS[k]), ex: { [PROGS[k].ex[0].id]: [{ kg: 15, reps: 8 }, { kg: 17.5, reps: 8 }] } }); save("gymlog", logs); renderGym(); return k; });
    await p.waitForTimeout(250);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.locator('#gen-body [data-twtab="hist"]').click();
    await p.waitForSelector("#gen-sheet:not([hidden]) .tw-bfgo");
    await p.locator("#gen-body .tw-bfgo").click();
    await p.waitForSelector("#gen-body .tw-bfe");
    const info = await p.evaluate(k => ({ n: document.querySelectorAll("#gen-body .tw-bfe").length, ex: PROGS[k].ex.length, yd: document.querySelector('#gen-body [data-bfday][aria-pressed="true"]')?.dataset.bfday,
      kg0: document.querySelector("#gen-body .tw-bfe [data-bfkg]").value }), k);
    assert.equal(info.n, info.ex, "every exercise of the program"); assert.ok(info.yd < await p.evaluate(() => TODAY), "defaults to yesterday");
    assert.equal(info.kg0, "15", "starts from last time (15 kg)");
    // second exercise: never done → off and folded (name only); tick opens its rows
    const e2 = p.locator("#gen-body .tw-bfe").nth(1);
    assert.equal(await e2.locator("[data-bfkg]").count(), 0, "off = folded");
    await e2.locator("[data-bfck]").click();
    assert.equal(await e2.locator("[data-bfck]").getAttribute("aria-pressed"), "true");
    await e2.locator("[data-bfkg]").first().fill("30"); await e2.locator("[data-bfrp]").first().fill("10");
    const n2 = await e2.locator("[data-bfkg]").count();
    await e2.locator("[data-bfadd]").click();
    assert.equal(await p.locator("#gen-body .tw-bfe").nth(1).locator("[data-bfkg]").count(), n2 + 1, "+ Set adds a row");
    await p.locator("#gen-body [data-bfsave]").click(); await p.waitForTimeout(250);
    const r = await p.evaluate(k => { const y = logs.find(l => l.prog === k && l.date < TODAY && l.back); const id1 = PROGS[k].ex[0].id, id2 = PROGS[k].ex[1].id; return y && { date: y.date, a: y.ex[id1], b: y.ex[id2], hidden: document.getElementById("gen-sheet").hidden }; }, k);
    assert.ok(r, "saved as a past workout"); assert.ok(r.hidden, "sheet closed");
    assert.deepEqual(r.a, [{ kg: 15, reps: 8 }, { kg: 17.5, reps: 8 }]);
    assert.equal(r.b.length, 1, "only rows with reps are saved"); assert.deepEqual(r.b[0], { kg: 30, reps: 10 });
  });

  await tc("today card: SET | REPS | REST | EXERCISE header + columns (plain numbers, rest m:ss), all lined up", async ({ p }) => {
    const k = await p.evaluate(() => document.querySelector("#locpick [data-twcard]").dataset.twcard);
    await p.evaluate(k => { PROGS[k].ex[0].s = 2; PROGS[k].ex[0].r = "8-12"; PROGS[k].ex[1].s = 3; PROGS[k].ex[1].r = "10-15"; renderGym(); }, k);
    await p.waitForTimeout(200);
    const r = await p.evaluate(() => [...document.querySelectorAll("#locpick .tw-card .tw-ex > div")].map(d => ({ t: [...d.querySelectorAll(".tw-xs")].map(x => x.textContent).join("|"), x: d.lastElementChild.getBoundingClientRect().left, rx: d.children[1].getBoundingClientRect().left })));
    assert.match(r[0].t, /^2\|8-12\|\d+:\d\d$/); assert.match(r[1].t, /^3\|10-15\|\d+:\d\d$/);
    assert.equal(new Set(r.map(x => Math.round(x.x))).size, 1, "names line up");
    // header SET | REPS | EXERCISE sits on the same columns
    const h = await p.evaluate(() => { const e = document.querySelector("#locpick .tw-card .tw-exh"); return e ? { t: e.innerText.replace(/\s+/g, " ").trim(), x: e.lastElementChild.getBoundingClientRect().left, rx: e.children[1].getBoundingClientRect().left } : null; });
    assert.ok(h, "column header"); assert.match(h.t, /SET REPS REST EXERCISE/i);
    const rest = await p.evaluate(k => { const d = document.querySelector("#locpick .tw-card .tw-ex > div"); return { t: d.children[2].textContent, want: (() => { const v = restFor(PROGS[k].ex[0]); return Math.floor(v / 60) + ":" + String(v % 60).padStart(2, "0"); })() }; }, k);
    assert.match(rest.t, /^\d+:\d\d$/, "rest as m:ss"); assert.equal(rest.t, rest.want);
    assert.equal(Math.round(h.x), Math.round(r[0].x), "EXERCISE over the names"); assert.equal(Math.round(h.rx), Math.round(r[0].rx), "REPS over the reps");
  });

  await tc("minutes estimate follows sets + rest (not exercises × 6)", async ({ p }) => {
    const r = await p.evaluate(() => { const k = document.querySelector("#locpick [data-twcard]").dataset.twcard, P = PROGS[k];
      P.ex = P.ex.slice(0, 5).map((e, i) => ({ ...e, s: 5, r: "5" })); [180, 180, 120, 60, 60].forEach((v, i) => { restCfg[P.ex[i].id] = v; });
      renderGym(); return { est: estMin(P), card: document.querySelector("#locpick .tw-card").innerText }; });
    // 5 × (5×40 s + 4 rests + 60 s): 980 + 980 + 740 + 500 + 500 = 3700 s ≈ 62 → 60
    assert.equal(r.est, 60); assert.match(r.card, /~60 min/); assert.doesNotMatch(r.card, /~30 min/);
  });

  await tc("program sheet › line chip: ▶ + sets first, plain numbers, every name starts at the same x", async ({ p }) => {
    const k = await p.evaluate(() => document.querySelector("#locpick [data-twcard]").dataset.twcard);
    await p.evaluate(k => { PROGS[k].ex[0].s = 2; PROGS[k].ex[0].r = "8-12"; PROGS[k].ex[1].s = 3; PROGS[k].ex[1].r = "10-15"; PROGS[k].ex[1].n = "Dumbbell One Arm Hammer Preacher Curl With A Very Long Name"; }, k);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.waitForSelector("#gen-sheet:not([hidden]) .tw-cr");
    const r = await p.evaluate(() => [...document.querySelectorAll("#gen-body .tw-cr")].map(c => ({ t: c.querySelector(".tw-cx").textContent.trim(), how: c.querySelector(".tw-chip .how-btn") ? c.querySelector(".tw-chip .how-btn").getBoundingClientRect().left : null,
      nx: c.querySelector(".tw-ct b").getBoundingClientRect().left, cw: c.querySelector(".tw-chip").getBoundingClientRect().width, ov: c.querySelector(".tw-cx").scrollWidth > c.querySelector(".tw-cx").clientWidth })));
    assert.equal(r[0].t, "2×8-12"); assert.equal(r[1].t, "3×10-15");
    r.forEach(x => { assert.match(x.t, /^\d+×\d+(-\d+)?$/, "plain numbers: " + x.t); assert.ok(!x.ov, "chip text fits: " + x.t); assert.ok(x.how !== null, "▶ in the chip"); });
    assert.equal(new Set(r.map(x => Math.round(x.nx))).size, 1, "names line up"); assert.equal(new Set(r.map(x => Math.round(x.cw))).size, 1, "chips same width");
    assert.equal(new Set(r.map(x => Math.round(x.how))).size, 1, "▶ lines up");
  });

  await tc("program sheet › Exercises tab (option C): tap a line to open it — steppers, move, change, remove, add — saved to the program", async ({ p }) => {
    const k = await p.evaluate(() => document.querySelector("#locpick [data-twcard]").dataset.twcard);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.waitForSelector("#gen-sheet:not([hidden]) .tw-cr");
    assert.equal(await p.locator('#gen-body [data-twtab="ex"]').getAttribute("aria-selected"), "true", "Exercises is the first tab");
    const n = await p.evaluate(k => PROGS[k].ex.length, k);
    assert.equal(await p.locator("#gen-body .tw-cr").count(), n, "one line per exercise");
    assert.equal(await p.locator("#gen-body .tw-cr.open").count(), 0, "all closed");
    const id0 = await p.evaluate(k => PROGS[k].ex[0].id, k), id1 = await p.evaluate(k => PROGS[k].ex[1].id, k);
    const s0 = await p.evaluate(k => +PROGS[k].ex[0].s, k);
    const row0 = () => p.locator("#gen-body .tw-cr").first();
    await row0().locator("[data-etog]").click();
    assert.equal(await p.locator("#gen-body .tw-cr.open").count(), 1, "one opens");
    await row0().locator('[data-sp="s"]').click(); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(k => +PROGS[k].ex[0].s, k), Math.min(10, s0 + 1), "+ sets saved");
    assert.equal(await row0().locator("[data-es]").innerText(), String(Math.min(10, s0 + 1)), "stays open, shows the new value");
    // rest per set: same setting as ⏱ in the workout
    const r0 = await p.evaluate(k => restFor(PROGS[k].ex[0]), k);
    await row0().locator("[data-rsp]").click(); await row0().locator("[data-rsp]").click();
    assert.equal(await p.evaluate(k => restCfg[PROGS[k].ex[0].id], k), Math.min(600, r0 + 30), "+ rest saved (15 s steps)");
    assert.equal(await row0().locator("[data-rest]").innerText(), await p.evaluate(v => fmt(v), Math.min(600, r0 + 30)));
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem("restcfg") || "{}")), await p.evaluate(() => restCfg), "persisted");
    await row0().locator("[data-er]").fill("6-8"); await row0().locator("[data-er]").press("Enter"); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(k => PROGS[k].ex[0].r, k), "6-8", "reps typed");
    await row0().locator('[data-sp="r"]').click(); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(k => PROGS[k].ex[0].r, k), "7-9", "+ shifts a rep range");
    assert.equal(await row0().locator("[data-er]").inputValue(), "7-9", "reps shown as plain numbers");
    await row0().locator("[data-er]").fill("10-12"); await row0().locator("[data-er]").press("Enter"); await p.waitForTimeout(100);
    await row0().locator("[data-er]").fill("08-10"); await row0().locator("[data-er]").press("Enter"); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(k => PROGS[k].ex[0].r, k), "8-10", "typed 08-10 saved as 8-10");
    await row0().locator("[data-edn]").click(); await p.waitForTimeout(150);
    assert.deepEqual(await p.evaluate(k => PROGS[k].ex.slice(0, 2).map(e => e.id), k), [id1, id0], "moved down");
    assert.equal(await p.locator("#gen-body .tw-cr").nth(1).getAttribute("class"), "tw-cr open", "the moved one stays open");
    await p.locator("#gen-body .tw-cr").last().locator("[data-etog]").click();
    await p.locator("#gen-body .tw-cr").last().locator("[data-erm]").click();
    await p.locator('#cf-sheet:not([hidden]) [data-cf="1"]').click(); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(k => PROGS[k].ex.length, k), n - 1, "removed");
    assert.equal(await p.locator("#gen-body .tw-cr").count(), n - 1, "sheet redrawn, still on Exercises");
    await row0().locator("[data-etog]").click();
    await row0().locator("[data-esw]").click(); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => document.getElementById("lib-modal").hidden), false, "Change opens the library to pick");
    // smart preselect: the muscle tab of the exercise being swapped is already on, same-primary-muscle exercises first
    const sw = await p.evaluate(k => { const e = PROGS[k].ex[0], on = document.querySelector('#lib-groups [aria-pressed="true"]'), cards = [...document.querySelectorAll("#lib-list .lib-row")];
      const pm = x => (musOf(x)[0] || [])[0];
      return { want: GROUPS.find(g => g[0] === groupOf(e))[1], on: on && on.firstChild.textContent.trim(), title: document.getElementById("lib-title").textContent,
        first: cards[0] ? pm((window.__libAll || []).find(x => x.n === cards[0].querySelector("b").textContent) || {}) : null, pm: pm(e) }; }, k);
    assert.equal(sw.on, await p.evaluate(w => t(w), sw.want), "Change preselects the swapped exercise's muscle tab");
    assert.equal(sw.title, await p.evaluate(() => t("เปลี่ยนท่า")), "title says Change exercise");
    assert.equal(sw.first, sw.pm, "first card works the same primary muscle");
    await p.evaluate(() => closeLib());
    await p.evaluate(() => openLib()); await p.waitForTimeout(100);
    assert.equal(await p.evaluate(() => document.querySelector('#lib-groups [aria-pressed="true"]').firstChild.textContent.trim()), await p.evaluate(() => t("ทั้งหมด")), "plain library opens on All");
    // gallery D: 2-col cards, lazy GIF image with ▶ in its corner, Create / AI prompt in the foot
    await p.waitForFunction(() => document.querySelector("#lib-list .lib-img img"));
    const gal = await p.evaluate(() => { const L = document.getElementById("lib-list"), r = [...L.querySelectorAll(".lib-row")].slice(0, 2).map(x => x.getBoundingClientRect()),
      im = L.querySelector(".lib-img img"), how = im.closest(".lib-img").querySelector(".how-btn"), ib = im.closest(".lib-img").getBoundingClientRect(), hb = how && how.getBoundingClientRect();
      return { cols: getComputedStyle(L).gridTemplateColumns.split(" ").length, sameRow: Math.abs(r[0].top - r[1].top) < 1, lazy: [...L.querySelectorAll('img[src$=".gif"]')].every(i => i.loading === "lazy"),
        corner: !!hb && hb.right <= ib.right && hb.bottom <= ib.bottom && hb.right > ib.right - 20 && hb.bottom > ib.bottom - 20,
        foot: !!document.querySelector("#lib-modal .lib-foot #lib-new") && !!document.querySelector("#lib-modal .lib-foot [data-libai]") }; });
    assert.deepEqual(gal, { cols: 2, sameRow: true, lazy: true, corner: true, foot: true }, "gallery cards");
    await p.evaluate(() => { libF.e = "dumbbell"; renderLib(); });
    assert.equal(await p.locator("#lib-ftog i").textContent(), "1", "⚙ shows the active filter count");
    await p.evaluate(() => closeLib());
    // no-demo cards (option D): ≈ closest catalog GIF when the name is close, else the muscle map; long-press → pick → saved as its demo
    await p.evaluate(() => { EXLIB.push({ id: "zz1", n: "Incline Chest Press Machine", z: "🔩", g: "chest", mp: ["chest"], ms: ["delt"] }, { id: "zz2", n: "Seated Machine Press", z: "🔩", g: "chest", mp: ["chest"], ms: ["delt"] }); libQ = ""; openLib(); libGroup = "chest"; libQ = "press"; renderLib(); });
    const nd = await p.evaluate(() => { const c = n => [...document.querySelectorAll("#lib-list .lib-row")].find(r => r.querySelector("b").textContent === n);
      const a = c("Incline Chest Press Machine"), b = c("Seated Machine Press");
      return { sim: !!a.querySelector(".lib-sim") && /\/ex\/\d+\.gif$/.test(a.querySelector(".lib-img img").getAttribute("src")), map: !!b.querySelector(".lib-mm .body-fig") && !b.querySelector(".lib-img img[src$='.gif']") }; });
    assert.deepEqual(nd, { sim: true, map: true }, "close name → ≈ GIF, otherwise the muscle map");
    const lp = await p.evaluate(() => { const r = [...document.querySelectorAll("#lib-list .lib-row")].find(r => r.querySelector("b").textContent === "Seated Machine Press"); r.scrollIntoView({ block: "center" }); const b = r.getBoundingClientRect(); return { x: b.left + 30, y: b.top + 30 }; });
    await p.mouse.move(lp.x, lp.y); await p.mouse.down(); await p.waitForTimeout(650); await p.mouse.up(); await p.waitForTimeout(150);
    assert.equal(await p.evaluate(() => ({ lib: !document.getElementById("lib-modal").hidden, over: document.getElementById("gen-sheet").classList.contains("over-lib"), n: document.querySelectorAll("#gen-body .gp-i").length > 3 })).then(JSON.stringify), JSON.stringify({ lib: true, over: true, n: true }), "long-press opens the demo picker over the library");
    const want = await p.locator("#gen-body .gp-i img").first().getAttribute("src");
    await p.locator("#gen-body .gp-i").first().click(); await p.waitForTimeout(150);
    assert.equal(await p.evaluate(() => EXLIB.find(x => x.id === "zz2").gif), want, "picked demo saved on the exercise");
    assert.equal(await p.evaluate(() => [...document.querySelectorAll("#lib-list .lib-row")].find(r => r.querySelector("b").textContent === "Seated Machine Press").querySelector(".lib-img img").getAttribute("src")), want, "card shows the picked demo");
    await p.evaluate(() => { libQ = ""; closeLib(); EXLIB = EXLIB.filter(x => !/^zz/.test(x.id)); });
    // ▶ how-to on lines whose exercise has a demo → how-to sheet; closing it comes back to this sheet
    await p.waitForFunction(() => typeof CAT !== "undefined" && CAT && CAT.length);
    await p.locator('#gen-body [data-twtab="ex"]').click();
    const hb = p.locator("#gen-body .tw-cl .how-btn");
    assert.ok(await hb.count() >= 1, "▶ how-to on exercises with a demo");
    const title = await p.locator("#gen-body .sheet-h b").innerText();
    await hb.first().click(); await p.waitForTimeout(200);
    assert.ok(await p.locator("#gen-body .how-gif, #gen-body .how-steps").count() >= 1, "how-to sheet: GIF / steps");
    await p.locator("#gen-body .sticky-b[data-gen-close]").click(); await p.waitForTimeout(200);
    assert.equal(await p.locator("#gen-body .sheet-h b").innerText(), title, "back to the program sheet");
    assert.ok(await p.locator("#gen-body .tw-cr").count() >= 1);
    await p.locator('#gen-body [data-twtab="hist"]').click();
    assert.ok(await p.locator("#gen-body .tw-ws").count() === 1, "History tab shows the week strip");
  });

  await tc("▶ on every line — an exercise with no demo opens muscles + a YouTube search, then back", async ({ p }) => {
    await p.evaluate(() => { const k = document.querySelector("#locpick [data-twcard]").dataset.twcard; PROGS[k].ex.push({ id: "zz-custom", n: "Zz Custom Move", s: 3, r: "8" }); saveProgs(); renderGym(); });
    await p.waitForTimeout(200);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.waitForSelector("#gen-sheet:not([hidden]) .tw-cr");
    assert.equal(await p.locator("#gen-body .tw-cl .how-btn").count(), await p.locator("#gen-body .tw-cr").count(), "every line has ▶");
    const title = await p.locator("#gen-body .sheet-h b").innerText();
    await p.locator("#gen-body [data-nohow]").last().click(); await p.waitForTimeout(150);
    assert.match(await p.locator("#gen-body .sheet-h b").innerText(), /Zz Custom Move/);
    assert.match(await p.locator('#gen-body a[href*="youtube.com/results"]').getAttribute("href"), /Zz%20Custom%20Move/);
    await p.locator("#gen-body .sticky-b[data-gen-close]").click(); await p.waitForTimeout(150);
    assert.equal(await p.locator("#gen-body .sheet-h b").innerText(), title, "back to the program sheet");
  });

  await tc("Change → library → ▶ how-to → Got it goes back to the library (not the program sheet over it)", async ({ p }) => {
    await p.waitForFunction(() => typeof CAT !== "undefined" && CAT && CAT.length);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.waitForSelector("#gen-sheet:not([hidden]) .tw-cr");
    const title = await p.locator("#gen-body .sheet-h b").innerText();
    await p.locator("#gen-body .tw-cr").first().locator("[data-etog]").click();
    await p.locator("#gen-body .tw-cr").first().locator("[data-esw]").click();
    await p.waitForSelector("#lib-modal:not([hidden]) [data-how]");
    await p.locator("#lib-modal [data-how]").first().click(); await p.waitForTimeout(200);
    assert.ok(await p.evaluate(() => document.getElementById("gen-sheet").classList.contains("over-lib")), "how-to shows over the library");
    await p.locator("#gen-body .sticky-b[data-gen-close]").click(); await p.waitForTimeout(200);
    const st = await p.evaluate(() => { const lib = document.getElementById("lib-modal"), r = lib.querySelector("[data-how]").getBoundingClientRect(), top = document.elementFromPoint(r.left + 2, r.top + r.height / 2);
      return { libOpen: !lib.hidden, over: document.getElementById("gen-sheet").classList.contains("over-lib"), libOnTop: !!(top && top.closest("#lib-modal")) }; });
    assert.ok(st.libOpen && !st.over && st.libOnTop, "back to the library, on top: " + JSON.stringify(st));
    assert.equal(await p.locator("#gen-body .sheet-h b").innerText(), title, "the program sheet waits underneath");
  });

  await tc("done today: Logged + Exercises tabs — editing the program never changes the logged workout", async ({ p }) => {
    const k = await p.evaluate(() => { const k = document.querySelector("#locpick [data-twcard]").dataset.twcard, e0 = PROGS[k].ex[0];
      logs.push({ date: TODAY, prog: k, loc: locOf(PROGS[k]), ex: { [e0.id]: [{ kg: 20, reps: 5 }] } }); save("gymlog", logs); renderGym(); return k; });   // no names: the old-log case
    await p.waitForTimeout(250);
    await p.locator("#locpick .tw-card .tw-s").first().click();
    await p.waitForSelector("#gen-sheet:not([hidden]) [data-twsh]");
    assert.equal(await p.locator('#gen-body [data-twtab="log"]').getAttribute("aria-selected"), "true", "Logged first");
    const before = await p.evaluate(k => JSON.stringify(logs.find(l => l.date === TODAY && l.prog === k).ex), k);
    const name0 = await p.evaluate(k => PROGS[k].ex[0].n, k);
    await p.locator('#gen-body [data-twtab="ex"]').click();
    await p.waitForSelector("#gen-body .tw-cr");
    assert.ok(await p.locator("#gen-body .tw-enote").count(), "explains it's for next time");
    assert.equal(await p.locator("#gen-body [data-twgo]").count(), 0, "no Start on a done day");
    // remove the logged exercise from the program
    await p.locator("#gen-body .tw-cr").first().locator("[data-etog]").click();
    await p.locator("#gen-body .tw-cr").first().locator("[data-erm]").click();
    await p.locator('#cf-sheet:not([hidden]) [data-cf="1"]').click(); await p.waitForTimeout(200);
    const after = await p.evaluate(k => { const l = logs.find(l => l.date === TODAY && l.prog === k); return { ex: JSON.stringify(l.ex), names: l.names || {}, inProg: PROGS[k].ex.some(e => e.id === Object.keys(l.ex)[0]) }; }, k);
    assert.equal(after.ex, before, "logged sets untouched");
    assert.ok(!after.inProg, "gone from the program");
    assert.equal(Object.values(after.names)[0], name0, "the log keeps the exercise's name");
    await p.locator('#gen-body [data-twtab="log"]').click();
    assert.match(await p.locator("#gen-body .tw-tb").first().innerText(), new RegExp(name0.replace(/[()]/g, ".")), "Logged still shows it by name");
    assert.match(await p.locator("#gen-body .tw-tb table").first().innerText(), /20\s+5\b/);
  });

  // ---- weekly schedule: Day 1..N slots (SCHED), queue waits, chips = today + next 2 + "+N all" ----
  const setSched = (p, n, order) => p.evaluate(([n, order]) => { const names = [...new Set(Object.values(PROGS).filter(q => !isCardio(q) && (q.ex || []).length).map(q => q.name))];
    SCHED = { active: "p1", plans: [{ id: "p1", name: "Plan A", n, slots: order.map(i => names[i] || "") }] }; save("sched", SCHED); dayPlan = { date: TODAY, add: [], del: [] }; save("dayplan", dayPlan); renderGym(); }, [n, order]);
  await tc("schedule: Day 1..N order drives the queue; next = slot after the last done", async ({ p }) => {
    await setSched(p, 4, [3, 2, 1, 0]);
    const names = await p.evaluate(() => [...new Set(Object.values(PROGS).filter(q => !isCardio(q) && (q.ex || []).length).map(q => q.name))]);
    await p.evaluate(n => { const k = Object.keys(PROGS).find(q => PROGS[q].name === n && !isCardio(PROGS[q]));
      logs.push({ date: "2026-11-14", prog: k, loc: locOf(PROGS[k]), ex: { x: [{ kg: 10, reps: 8 }] } }); save("gymlog", logs); dayPlan = { date: TODAY, add: [], del: [] }; save("dayplan", dayPlan); renderGym(); }, names[3]);
    await p.waitForTimeout(300);
    assert.equal((await p.locator("#locpick .tw-card .tw-ch b").innerText()).trim(), names[2], "slot 2 follows slot 1 (names[3])");
    assert.match(await p.locator("#locpick .tw-tag").innerText(), /2\/4/, "tag says Day 2/4");
    assert.equal(await p.locator("#locpick .tw-q .tw-dn").first().innerText().then(x => x.trim()), "Day 2", "first chip = today's slot");
  });
  await tc("Pick another: the program just added becomes today's card", async ({ p }) => {
    await setSched(p, 2, [0, 1]);
    const before = (await p.locator("#locpick .tw-card .tw-ch b").innerText()).trim();
    await p.locator('#locpick [data-tw="add"]').click(); await p.waitForSelector("#gen-sheet [data-ppk]");
    const target = await p.evaluate(b => { const r = [...document.querySelectorAll("#gen-sheet [data-ppk]")].find(x => !x.classList.contains("on") && !x.disabled && x.querySelector("b").textContent.trim() !== b); r.click(); return r.querySelector("b").textContent.trim(); }, before);
    await p.locator("#gen-sheet [data-ppgo]").click(); await p.waitForTimeout(300);
    assert.notEqual(target, before);
    assert.equal((await p.locator("#locpick .tw-card .tw-ch b").innerText()).trim(), target, "added program leads the card");
  });
  await tc("schedule: 7 days → today + next 2 + '+N all' chip, same row height", async ({ p }) => {
    await setSched(p, 7, [0, 1, 2, 3, 0, 1, 2].map((v, i) => i < 4 ? v : -1));
    const s = await p.evaluate(() => ({ chips: document.querySelectorAll("#locpick .tw-q > button").length, more: document.querySelector("#locpick .tw-q .tw-more")?.textContent || "", h: document.querySelector("#locpick .tw-q").getBoundingClientRect().height, head: document.querySelector("#locpick .tw-h")?.textContent || "" }));
    assert.equal(s.chips, 4, "3 chips + more"); assert.match(s.more, /\+1/); assert.match(s.head, /7/, "header shows 7 days");
    await p.evaluate(() => { SCHED.plans[0] = { ...SCHED.plans[0], n: 3, slots: SCHED.plans[0].slots.slice(0, 3) }; save("sched", SCHED); renderGym(); });
    assert.equal(await p.locator("#locpick .tw-q .tw-more").count(), 0, "3 days: no more chip");
  });
  await tc("schedule: '+N all' shows every plan day inline (Day 1..N), 'less' folds back", async ({ p }) => {
    await setSched(p, 7, [0, 1, 2, 3, 0, 1, 2]);
    await p.locator("#locpick .tw-q .tw-more").click(); await p.waitForTimeout(200);
    const dn = await p.locator("#locpick .tw-q .tw-dn").allInnerTexts();
    assert.deepEqual(dn.map(x => x.trim()), [1, 2, 3, 4, 5, 6, 7].map(i => "Day " + i), "all 7 days shown in plan order");
    assert.equal(await p.locator("#gen-sheet [data-pa]").count(), 0, "no Plans sheet instead");
    assert.equal(await p.locator("#locpick .tw-q .tw-more").count(), 0, "no 'less' tile in the row (it wrapped onto a line of its own)");
    assert.equal(await p.locator("#locpick .tw-h .tw-less").getAttribute("aria-expanded"), "true", "'less' sits in the plan header");
    await p.locator("#locpick .tw-h .tw-less").click(); await p.waitForTimeout(200);
    assert.equal(await p.locator("#locpick .tw-q > button").count(), 4, "folded: 3 chips + more");
  });
  await tc("schedule: 1 day shows one chip; no weekly goal bar (mock tab 65)", async ({ p }) => {
    await setSched(p, 1, [0]);
    assert.equal(await p.locator("#locpick .tw-q > button").count(), 1);
    assert.equal(await p.locator("#locpick .tw-goal").count(), 0, "goal bar removed");
    assert.doesNotMatch(await p.locator("#locpick .tw").innerText(), /เป้า ·|Goal ·/);
  });
  await tc("schedule sheet: pick days 1-7, drop programs, save → SCHED", async ({ p }) => {
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-sn]");   // no plan yet → create sheet
    assert.equal(await p.locator("#gen-body [data-sn]").count(), 7, "1-7 day chips");
    await p.locator('#gen-body [data-sn="2"]').click();
    assert.equal(await p.locator("#gen-body .sch-r").count(), 2, "2 slots");
    await p.locator('#gen-body [data-sr="1"]').click(); await p.locator("#gen-body [data-sp]:not([disabled])").first().click();
    await p.locator("#gen-body [data-ssave]").click(); await p.waitForTimeout(300);
    const sc = (await p.evaluate(() => JSON.parse(localStorage.getItem("sched")))).plans[0];
    assert.equal(sc.n, 2); assert.equal(sc.slots.length, 2); assert.ok(sc.slots[0] && sc.slots[1], "both slots filled");
  });

  await tc("schedule: legacy header unchanged until a schedule is saved; reset returns to it", async ({ p }) => {
    assert.match(await p.locator("#locpick .tw-h").first().innerText(), /rotation|ลำดับการเล่น/i, "legacy header: " + await p.locator("#locpick .tw-h").first().innerText());
    await setSched(p, 3, [0, 1, 2]);
    assert.match(await p.locator("#locpick .tw-h").first().innerText(), /3/, "schedule header");
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-preset]");
    await p.locator("#gen-body [data-preset]").click(); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => SCHED), null); assert.match(await p.locator("#locpick .tw-h").first().innerText(), /rotation|ลำดับการเล่น/i);
  });
  await tc("schedule: stale slot is flagged, an all-stale schedule can't be saved, Edit stays reachable", async ({ p }) => {
    await p.evaluate(() => { SCHED = { active: "p1", plans: [{ id: "p1", name: "Gone", n: 2, slots: ["Gone A", "Gone B"] }] }; save("sched", SCHED); renderGym(); });
    assert.equal(await p.locator('#locpick [data-tw="manage"]').count() > 0, true, "Edit still shown with no resolvable slot");
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.locator("#gen-body [data-pe]").first().click(); await p.waitForSelector("#gen-body [data-sn]");
    assert.equal(await p.locator("#gen-body [data-ssave]").isDisabled(), true, "save blocked");
    assert.match(await p.locator("#gen-body .sch-pick small").first().innerText(), /ไม่พบ|not found/);
  });
  await tc("plan editor: shows which programs are already in the plan (day badge, own chip, row state, count)", async ({ p }) => {
    const nm = await p.evaluate(() => [...new Set(Object.values(PROGS).filter(q => !isCardio(q) && (q.ex || []).length).map(q => q.name))]);
    await p.evaluate(n => { SCHED = { active: "p1", plans: [{ id: "p1", name: "P", n: 4, slots: [n[0], "Gone A", n[1], ""] }] }; save("sched", SCHED); renderGym(); }, nm);
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.locator("#gen-body [data-pe]").first().click(); await p.waitForSelector("#gen-body [data-sn]");
    assert.deepEqual(await p.locator("#gen-body .sch-r").evaluateAll(r => r.map(x => ["has", "miss", "none"].find(c => x.classList.contains(c)))), ["has", "miss", "has", "none"], "row states");
    assert.match(await p.locator("#gen-body .sch-cnt").innerText(), /2\/4/, "a missing program is not counted");
    const no = await p.locator("#gen-body .sch-no").evaluateAll(r => r.map(x => { const c = getComputedStyle(x); return { bg: c.backgroundColor, bs: c.borderTopStyle, bc: c.borderTopColor, w: x.offsetWidth }; }));
    assert.equal(no[0].bg, "rgb(255, 201, 60)", "filled day = yellow"); assert.equal(no[3].bs, "dashed", "empty day = dashed");
    assert.equal(no[1].bs, "solid"); assert.equal(no[1].bc, "rgb(255, 138, 61)", "missing program = amber"); assert.deepEqual([...new Set(no.map(x => x.w))], [28], "same size in every state");
    const chip = n => p.locator("#gen-body .sch-opts [data-sp]").and(p.locator(`[data-n="${n}"]`)), bg = l => l.evaluate(x => getComputedStyle(x).backgroundColor);
    await p.locator('#gen-body [data-sr="3"]').click();   // empty day: both used programs say their day and can't be tapped
    assert.match(await chip(nm[0]).innerText(), /(วัน|Day) 1/); assert.match(await chip(nm[1]).innerText(), /(วัน|Day) 3/);
    assert.equal(await chip(nm[0]).isDisabled(), true); assert.equal(await chip(nm[2]).isDisabled(), false);
    assert.doesNotMatch(await chip(nm[2]).innerText(), /(วัน|Day) \d/, "free program has no badge");
    assert.notEqual(await bg(chip(nm[0])), await bg(chip(nm[2])), "used and free chips look different");
    assert.equal(await chip(nm[2]).evaluate(x => getComputedStyle(x.firstElementChild).color), "rgb(255, 255, 255)", "free program = white text");
    await p.locator('#gen-body [data-sr="0"]').click();   // day 1: its own program is the pressed one, without a badge
    assert.equal(await chip(nm[0]).getAttribute("aria-pressed"), "true"); assert.equal(await chip(nm[0]).isDisabled(), false); assert.doesNotMatch(await chip(nm[0]).innerText(), /(วัน|Day) \d/);
    assert.equal(await bg(chip(nm[0])), "rgb(255, 201, 60)", "own program is yellow");
    await chip(nm[2]).click(); await p.locator('#gen-body [data-sr="3"]').click();   // swapping day 1 frees the old program
    assert.equal(await chip(nm[0]).isDisabled(), false); assert.match(await chip(nm[2]).innerText(), /(วัน|Day) 1/); assert.match(await p.locator("#gen-body .sch-cnt").innerText(), /2\/4/);
  });
  await tc("schedule: reduce n drops the tail (no stale names come back)", async ({ p }) => {
    await setSched(p, 4, [0, 1, 2, 3]);
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.locator("#gen-body [data-pe]").first().click(); await p.waitForSelector("#gen-body [data-sn]");
    await p.locator('#gen-body [data-sn="2"]').click(); await p.locator('#gen-body [data-sn="4"]').click();
    assert.match(await p.locator("#gen-body .sch-pick b").nth(3).innerText(), /Pick|เลือก/, "slot 4 empty after 4→2→4");
  });

  await tc("plans: create a 2nd plan, switch between them, each keeps its own queue position, copy + delete", async ({ p }) => {
    await setSched(p, 3, [0, 1, 2]);
    const nm = await p.evaluate(() => [...new Set(Object.values(PROGS).filter(q => !isCardio(q) && (q.ex || []).length).map(q => q.name))]);
    await p.evaluate(n => { const k = Object.keys(PROGS).find(q => PROGS[q].name === n && !isCardio(PROGS[q]));   // plan A: Day 1 done → next is Day 2
      logs.push({ date: "2026-11-14", prog: k, loc: locOf(PROGS[k]), ex: { x: [{ kg: 10, reps: 8 }] } }); save("gymlog", logs); dayPlan = { date: TODAY, add: [], del: [] }; save("dayplan", dayPlan); renderGym(); }, nm[0]);
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-pnew]");
    await p.locator("#gen-body [data-pnew]").click(); await p.waitForSelector("#gen-body #sch-name");
    await p.fill("#gen-body #sch-name", "Cut");
    await p.locator('#gen-body [data-sn="2"]').click(); await p.locator('#gen-body [data-sr="0"]').click(); await p.locator("#gen-body [data-sp]:not([disabled])").nth(2).click();
    await p.locator("#gen-body [data-ssave]").click(); await p.waitForTimeout(300);
    let sc = await p.evaluate(() => SCHED); assert.equal(sc.plans.length, 2); assert.equal(sc.plans[1].name, "Cut"); assert.equal(sc.active, sc.plans[1].id, "new plan becomes active");
    assert.match(await p.locator("#locpick .tw-h").first().innerText(), /cut/i, "header names the plan");
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-pa]");
    await p.locator("#gen-body [data-pa]").first().click(); await p.waitForTimeout(300);   // back to plan A → resumes after Day 1
    assert.equal((await p.locator("#locpick .tw-card .tw-ch b").innerText()).trim(), nm[1], "plan A resumes at Day 2");
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-pc]");
    await p.locator("#gen-body [data-pc]").first().click(); await p.waitForTimeout(200);
    assert.equal((await p.evaluate(() => SCHED.plans.length)), 3, "copy");
    await p.locator("#gen-body [data-pd]").last().click(); await p.locator('#cf-sheet [data-cf="1"]').click(); await p.waitForTimeout(300);
    assert.equal((await p.evaluate(() => SCHED.plans.length)), 2, "delete");
  });

  await tc("plan sheet: + New program from a slot creates it and fills the slot", async ({ p }) => {
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-sn]");
    await p.locator('#gen-body [data-sr="0"]').click(); await p.locator("#gen-body [data-snew]").click();
    await p.waitForSelector("#qg-name"); await p.fill("#qg-name", "Legs Z"); await p.locator("[data-qs]").click(); await p.waitForTimeout(300);
    assert.match(await p.locator("#gen-body .sch-pick b").first().innerText(), /Legs Z/, "slot 1 = the new program");
    assert.equal(await p.evaluate(() => Object.values(PROGS).some(q => q.name === "Legs Z")), true);
  });

  await tc("plans: malformed stored SCHED never breaks Train; plan names are escaped", async ({ p }) => {
    for (const bad of [[], "x", { plans: "x" }, { active: "p1", plans: [{ id: "p1", name: "N" }] }, { active: "p1", plans: [null, { id: "p1", name: "OK", n: 99, slots: ["Push A", 5] }] }]) {
      await p.evaluate(v => { SCHED = v; renderGym(); }, bad);
      assert.ok(await p.locator("#locpick .tw").count() >= 1, "Train still renders for " + JSON.stringify(bad));
    }
    assert.equal(await p.evaluate(() => SCHED.plans[1].n), 99, "stored untouched");
    await p.evaluate(() => { SCHED = { active: "p1", plans: [{ id: "p1", name: '<img src=x onerror="window.__x=1">&"', n: 2, slots: ["Push A", "Pull A"] }] }; renderGym(); });
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-pa]");
    assert.equal(await p.evaluate(() => window.__x), undefined, "no injected handler"); assert.equal(await p.locator("#gen-body img").count(), 0, "name rendered as text");
  });
  await tc("plans: editing an inactive plan keeps the active one; deleting the active falls to another", async ({ p }) => {
    await p.evaluate(() => { SCHED = { active: "p1", plans: [{ id: "p1", name: "A", n: 2, slots: ["Push A", "Pull A"] }, { id: "p2", name: "B", n: 2, slots: ["Push B", "Pull B"] }] }; renderGym(); });
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-pe]");
    await p.locator("#gen-body [data-pe]").nth(1).click(); await p.waitForSelector("#gen-body [data-ssave]"); await p.locator("#gen-body [data-ssave]").click(); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => SCHED.active), "p1", "active unchanged");
    await p.locator('#locpick [data-tw="manage"]').first().click(); await p.waitForSelector("#gen-body [data-pd]");
    await p.locator("#gen-body [data-pd]").first().click(); await p.locator('#cf-sheet [data-cf="1"]').click(); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => SCHED.plans.length + ":" + SCHED.active), "1:p2");
  });

  await tc("plans: Pick another (weights) = the active plan's days as tiles, slot order; no plan = old list", async ({ p }) => {
    const tiles = () => p.evaluate(() => [...document.querySelectorAll("#gen-body [data-ppk]")].map(x => ({ n: x.querySelector("b").textContent, on: x.classList.contains("on"), day: x.querySelector("small").textContent })));
    await p.evaluate(() => { SCHED = null; save("sched", null); paTab = "gym"; openPlanAdd(); });
    assert.equal(await p.locator("#gen-body [data-ppk]").count(), 0, "no plan: old sheet");
    const all = await p.locator("#gen-body [data-padd]").count(); assert.ok(all >= 3); assert.equal(await p.locator("#gen-body [data-pnew]").count(), 1);
    await p.evaluate(() => closeGen());
    await setSched(p, 2, [1, 0]);
    const slots = await p.evaluate(() => SCHED.plans[0].slots);
    await p.evaluate(() => { paTab = "gym"; openPlanAdd(); });
    const t1 = await tiles();
    assert.deepEqual(t1.map(x => x.n), slots, "only the plan, in slot order"); assert.deepEqual(t1.map(x => x.day.replace(/\D/g, "")), ["1", "2"]);
    assert.equal(await p.locator("#gen-body [data-padd], #gen-body [data-pnew]").count(), 0, "no old rows / + New");
    assert.match(await p.locator("#gen-body .ppk-h").innerText(), /Plan A/i);
    assert.equal(t1.filter(x => x.on).length <= 1, true, "one pick");
    // pick the other day and save: it replaces today's weights
    const other = t1.find(x => !x.on).n;
    await p.evaluate(n => [...document.querySelectorAll("#gen-body [data-ppk]")].find(x => x.querySelector("b").textContent === n).click(), other);
    assert.match(await p.locator("#gen-body [data-ppgo]").innerText(), new RegExp(other));
    await p.locator("#gen-body [data-ppgo]").click(); await p.waitForTimeout(300);
    const today = await p.evaluate(() => planList().filter(k => !isCardio(PROGS[k])).map(k => PROGS[k].name));
    assert.ok(today.includes(other), "picked program is on today"); assert.equal(today.filter(n => n !== other && slots.includes(n)).length, 0, "previous pick replaced");
    // a cardio program on today stays when the weights pick changes; in progress = no switch
    await p.evaluate(() => { const c = Object.keys(PROGS).find(k => isCardio(PROGS[k])); if (c) planAdd(c); window._c = c; paTab = "gym"; openPlanAdd(); });
    const back = t1.find(x => x.n !== other).n;
    await p.evaluate(n => [...document.querySelectorAll("#gen-body [data-ppk]")].find(x => x.querySelector("b").textContent === n).click(), back);
    await p.locator("#gen-body [data-ppgo]").click(); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => !window._c || planList().includes(window._c)), true, "cardio kept");
    await p.evaluate(() => { const k = planList().find(q => !isCardio(PROGS[q])); cur = k; picked = true; paTab = "gym"; openPlanAdd(); });
    assert.equal(await p.locator("#gen-body [data-ppgo]").isDisabled(), true, "no switch mid-workout");
    assert.match(await p.locator("#gen-body [data-ppgo]").innerText(), /จบโปรแกรมที่กำลังเล่นก่อน|Finish the current/);
    await p.evaluate(() => { picked = false; closeGen(); });
    // cardio tab = the same tiles (review round 3, U4): tap → on for today, pick where, save adds it; Weights tab goes back
    await p.evaluate(() => { paTab = "gym"; openPlanAdd(); }); await p.locator("#gen-body [data-ppcx]").click();
    assert.equal(await p.locator('#gen-body [data-pt]').count(), 0, "no old list sheet");
    // two fresh sports each keep their own place; tapping a place changes only that sport; deselecting one already on today removes it
    const cx = await p.evaluate(() => { const mk = (k, n, l) => { PROGS[k] = { name: n, kind: "cardio", icon: "🏃", track: "dist", ex: [], loc: "*", lastLoc: l, days: [] }; };
      const ids = LOCS.map(l => l.id); mk("zz-run", "ZZ Run", ids[0]); mk("zz-swim", "ZZ Swim", ids[1] || ids[0]); saveProgs(); return { ids }; });
    await p.evaluate(() => { closeGen(); paTab = "cardio"; openPlanAdd(); });
    await p.locator('#gen-body [data-pcxk="zz-run"]').click(); await p.locator('#gen-body [data-pcxk="zz-swim"]').click();
    assert.equal(await p.locator('#gen-body [data-pcxk="zz-run"]').getAttribute("aria-pressed"), "true");
    assert.equal(await p.locator('#gen-body .ppk-seg [data-pcxk2]').count() > 0, true, "a place row per new sport");
    const last = cx.ids[cx.ids.length - 1];
    await p.locator(`#gen-body [data-pcxk2="zz-swim"][data-pcxl="${last}"]`).click();
    await p.locator("#gen-body [data-pcxgo]").click(); await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ on: ["zz-run", "zz-swim"].map(k => planList().includes(k)), run: PROGS["zz-run"].lastLoc, swim: PROGS["zz-swim"].lastLoc }));
    assert.deepEqual(r.on, [true, true], "both added to today"); assert.equal(r.run, cx.ids[0], "Run keeps its own place"); assert.equal(r.swim, last, "Swim gets the tapped place");
    await p.evaluate(() => { paTab = "cardio"; openPlanAdd(); }); await p.locator('#gen-body [data-pcxk="zz-swim"]').click(); await p.locator("#gen-body [data-pcxgo]").click(); await p.waitForTimeout(200);
    assert.deepEqual(await p.evaluate(() => ["zz-run", "zz-swim"].map(k => planList().includes(k))), [true, false], "deselect removes from today");
    await p.evaluate(() => { planDel("zz-run"); delete PROGS["zz-run"]; delete PROGS["zz-swim"]; saveProgs(); renderGym(); });
    await p.evaluate(() => { paTab = "cardio"; openPlanAdd(); }); await p.locator("#gen-body [data-ppw]").click();
    assert.ok(await p.locator("#gen-body .ppk-grid [data-ppk]").count() > 0, "Weights tab = plan tiles");
    await p.evaluate(() => { paTab = "gym"; closeGen(); });
    // names match like the Train card; a malformed first plan is skipped when active is unknown
    await p.evaluate(() => { const sl = SCHED.plans[0].slots.map(n => n.toUpperCase() + " (old)"); SCHED = { active: "nope", plans: [{ id: 5, name: "bad", n: 2, slots: [] }, { id: "p1", name: "Plan A", n: 2, slots: sl }] }; save("sched", SCHED); paTab = "gym"; openPlanAdd(); });
    assert.deepEqual((await tiles()).map(x => x.n), slots, "normalised names + malformed plan skipped");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
