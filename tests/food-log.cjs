// Log food without typing kcal (public/js/food-log.js + food-list.js, switch "food", mock tab 97). Run: node tests/food-log.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const X = '<img src=x onerror=__x=1>';
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const TH = /[฀-๿]/;
// yesterday: two foods logged for lunch (one twice), and the plan's lunch swapped and ticked
const YDAY = { done: { m2: true, m1: true }, tags: {}, swap: { m2: { name: "ผัดซีอิ๊วหมู", k: 600, p: 24, items: ["ผัดซีอิ๊วหมู"] }, m1: { name: "โจ๊กหมูใส่ไข่", k: 380, p: 19, items: ["โจ๊กหมูใส่ไข่"] } },
  log: [{ id: "a", n: "ไข่ต้ม", k: 75, p: 6, q: 1, slot: "m2" }, { id: "b", n: "ไข่ต้ม", k: 75, p: 6, q: 1, slot: "m2" }, { id: "c", n: "ชานมไข่มุก", k: 350, p: 3, q: 1, slot: "snack" }] };
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [], jobs = [];
  const fresh = async ({ feats = "food", food = {}, age = 30, lang = "th", at = "2026-11-26T12:30:00" } = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(8000);
    p.on("pageerror", e => errs.push(e.message)); await p.route(/^https:/, r => r.abort());
    await p.addInitScript(({ at, feats, food, age, lang }) => { const T0 = new Date(at).getTime(), real = Date.now(), R = Date;
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(T0 + (R.now() - real)); } static now() { return T0 + (R.now() - real); } }
      window.Date = D; if (localStorage.getItem("seeded")) return; localStorage.setItem("seeded", "1"); localStorage.setItem("scheme", "4"); localStorage.setItem("lang", lang); localStorage.setItem("feats", feats);
      localStorage.setItem("mealcheck", JSON.stringify(food)); localStorage.setItem("profile", JSON.stringify({ name: "A", sex: "f", age, h: 160, w: 55, goal: "keep", act: "mid" })); }, { at, feats, food, age, lang });
    await p.goto(`http://127.0.0.1:${srv.address().port}/`);
    await p.waitForFunction(() => typeof renderNourish === "function" && typeof findFood === "function" && document.querySelector("#nourish .en-hero"), null, { timeout: 15000 });
    await p.addStyleTag({ content: "#login{display:none!important}" }); await p.evaluate(() => { location.hash = "food"; }); await p.waitForTimeout(200);
    return { p, ctx, errs };
  };
  const tc = (name, opt, fn) => jobs.push(async () => { const w = await fresh(opt); try { await fn(w.p); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n").slice(0, 10).join(" / ")); } finally { await w.ctx.close(); } });
  const add = p => p.click("#food-add"), row = n => `#gen-body .fp-r[data-n="${n}"]`, today = p => p.evaluate(() => JSON.parse(localStorage.getItem("mealcheck"))[TODAY] || {});
  const find = async (p, q) => { await p.fill("#fp-in", q); return p.evaluate(() => [...document.querySelectorAll("#gen-body .fp-r")].map(r => r.dataset.n)); };

  tc("switch closed: the old form and the old Change sheet, nothing new on the Eat page", { feats: "", food: { "2026-11-26": { done: {}, tags: {}, log: [{ id: "a", n: "ไข่ต้ม", k: 75, p: 6, q: 1, slot: "m2" }] } } }, async p => {
    assert.equal(await p.locator("#nourish .fp-day").count(), 0);
    await add(p); assert.equal(await p.locator("#fl-n").count(), 1); assert.equal(await p.locator("#gen-body .fp").count(), 0); await p.evaluate(() => closeGen());
    await p.click("#nourish [data-en-plan]"); assert.equal(await p.locator("#gen-body .msw").count(), 1); assert.equal(await p.locator("#gen-body .fp").count(), 0); await p.evaluate(() => closeGen());
    await p.evaluate(() => featSet(["food"])); assert.equal(await p.locator("#nourish .fp-d").count(), 1, "opened from the server: it is there without a reload"); await p.evaluate(() => featSet([])); assert.equal(await p.locator("#nourish .fp-day").count(), 0);
  });

  tc("search, two foods, half portions, save once: totals and the list on the Eat page are right", {}, async p => {
    const k0 = await p.evaluate(() => dayKcal(DAY)); await add(p); assert.equal(await p.locator("#fp-save").isDisabled(), true, "nothing picked yet");
    assert.equal(await p.getAttribute('#gen-body [data-s="m2"]', "aria-pressed"), "true", "12:30 = lunch");
    assert.ok((await find(p, "กระเพรา")).includes("ข้าวกะเพราไก่ไข่ดาว"), "the common misspelling finds it");
    await p.click(row("ข้าวกะเพราไก่ไข่ดาว") + " .fp-m"); await p.click(row("ข้าวกะเพราไก่ไข่ดาว") + " [data-more]"); assert.match(await p.innerText("#gen-body .fp-sum"), /×1½[\s\S]*~945 kcal · P 54/);
    await find(p, "ข้าวมันไก่"); await p.click(row("ข้าวมันไก่") + " .fp-add"); assert.match(await p.innerText("#fp-save"), /2 อย่าง/);
    await p.evaluate(() => { const s = document.getElementById("fp-save"); s.click(); s.click(); });
    const log = (await today(p)).log; assert.deepEqual(log.map(x => [x.n, x.k, x.p, x.q, x.slot]), [["ข้าวกะเพราไก่ไข่ดาว", 630, 36, 1.5, "m2"], ["ข้าวมันไก่", 610, 36, 1, "m2"]], "a double tap saves once"); assert.notEqual(log[0].id, log[1].id);
    assert.equal(await p.evaluate(() => dayKcal(DAY)) - k0, 945 + 610); assert.match(await p.innerText("#nourish .fp-dh"), /1,555 kcal/); assert.equal(await p.locator("#nourish .fp-d").count(), 2);
  });

  tc("a picked food can be put back: − to nothing, a second tap; Cancel saves nothing", {}, async p => {
    await add(p); await find(p, "ข้าวมันไก่"); const r = row("ข้าวมันไก่"); await p.click(r + " .fp-m"); await p.click(r + " [data-less]"); assert.match(await p.innerText(r + " .fp-q"), /½/); await p.click(r + " [data-less]");
    assert.equal(await p.locator("#fp-save").isDisabled(), true); await p.click(r + " .fp-m"); await p.click(r + " .fp-m"); assert.equal(await p.locator("#fp-save").isDisabled(), true);
    await p.click(r + " .fp-m"); await p.fill("#fp-in", ""); assert.equal(await p.locator(row("ข้าวมันไก่") + ".on").count(), 1, "still shown as picked after the search is cleared");
    await p.click("#gen-body [data-gen-close]"); assert.equal(((await today(p)).log || []).length, 0);
    await add(p); await find(p, "ข้าวมันไก่"); await p.click(r + " .fp-m"); for (let i = 0; i < 25; i++) await p.click(r + " [data-more]"); assert.equal(await p.innerText(r + " .fp-q b"), "10", "never more than 10");
  });

  tc("same as yesterday: this meal only, the same food twice is one row, a swapped meal that was eaten counts", { food: { "2026-11-25": YDAY } }, async p => {
    await add(p); await p.click("#gen-body [data-y]"); assert.match(await p.innerText("#gen-body .fp-sum"), /~750 kcal · P 36/); await p.click("#fp-save");
    assert.deepEqual((await today(p)).log.map(x => [x.n, x.k, x.q]).sort(), [["ผัดซีอิ๊วหมู", 600, 1], ["ไข่ต้ม", 75, 2]].sort());
    assert.deepEqual(await p.evaluate(() => food["2026-11-25"].log.map(x => x.q)), [1, 1, 1], "yesterday is not touched");
    await add(p); await p.click('#gen-body [data-s="m4"]'); assert.equal(await p.locator("#gen-body [data-y]").count(), 0, "nothing yesterday evening"); await p.click('#gen-body [data-s="snack"]'); assert.equal(await p.locator("#gen-body [data-y]").count(), 1);
  });

  tc("a dish not in the list: a plate size, or the old form for who knows the kcal", {}, async p => {
    await add(p); assert.deepEqual(await find(p, "แกงบ้านยาย"), []); await p.click('#gen-body [data-size="750"]'); await p.click('#gen-body [data-size="550"]'); assert.equal(await p.locator('#gen-body [data-size][aria-pressed="true"]').count(), 1); await p.click("#fp-save");
    assert.deepEqual((await today(p)).log.map(x => [x.n, x.k, x.p]), [["แกงบ้านยาย", 550, 22]]);
    await add(p); assert.deepEqual((await find(p, "แกงบ้าน")).slice(0, 1), ["แกงบ้านยาย"], "eaten before is found next time");
    await find(p, "zzz"); await p.click('#gen-body [data-s="m4"]'); await p.click("#gen-body [data-own]"); assert.equal(await p.inputValue("#fl-n"), "zzz"); assert.equal(await p.locator("#gen-body .flog-rec").count(), 0); assert.equal(await p.getAttribute('#gen-body [data-s="m4"]', "aria-pressed"), "true");
    await p.fill("#fl-k", "-50"); await p.click("#fl-save"); assert.equal((await today(p)).log.length, 1, "a negative number is not saved"); await p.fill("#fl-k", "123"); await p.click("#fl-save"); assert.equal((await today(p)).log[1].k, 123);
  });

  tc("the list on the Eat page: tap to change or delete", { food: { "2026-11-26": { done: {}, tags: {}, log: [{ id: "a", n: "ไข่ต้ม", k: 75, p: 6, q: 2, slot: "m2" }] } } }, async p => {
    assert.match(await p.innerText("#nourish .fp-d"), /ไข่ต้ม ×2[\s\S]*กลางวัน · 150 kcal · P 12/); await p.click("#nourish .fp-d"); assert.equal(await p.inputValue("#fl-n"), "ไข่ต้ม");
    await p.click("#fl-del"); await p.click("#fl-del"); assert.equal(await p.locator("#nourish .fp-d").count(), 0); assert.equal((await today(p)).log.length, 0);
  });

  tc("Change uses the same sheet: today only, the plan stays, a plan meal, several dishes, back to the plan", {}, async p => {
    const s = await p.evaluate(() => ({ id: document.querySelector("#nourish .en-hero [data-en-tick]").dataset.enTick.split(",")[0], plan: JSON.stringify(MEALS), k: HP.kt })), swap = () => p.evaluate(id => (JSON.parse(localStorage.getItem("mealcheck"))[TODAY].swap || {})[id], s.id);
    await p.click("#nourish [data-en-plan]"); assert.equal(await p.locator("#gen-body .fp-slots").isVisible(), false); assert.equal(await p.locator("#gen-body .msw").count(), 0);
    const n = await p.evaluate(() => document.querySelector("#gen-body .fp-r").dataset.n); await p.locator("#gen-body .fp-r .fp-m").first().click(); await p.click("#fp-save");
    assert.equal(await p.evaluate(id => typeof MEALS.find(m => m.id === id), await swap()), "object", "another meal of the plan is kept by its id: " + n);
    await p.click("#nourish [data-en-plan]"); await find(p, "ผัดไทยกุ้งสด"); await p.click(row("ผัดไทยกุ้งสด") + " .fp-m"); await find(p, "ไข่ดาว"); await p.click(row("ไข่ดาว") + " .fp-m"); await p.click(row("ไข่ดาว") + " [data-more]"); await p.click(row("ไข่ดาว") + " [data-more]");
    const want = await p.evaluate(() => { const f = n => FOOD_LIST.find(x => x[0] === n), a = f("ผัดไทยกุ้งสด"), b = f("ไข่ดาว"); return { name: "ผัดไทยกุ้งสด + ไข่ดาว ×2", k: a[2] + 2 * b[2], p: a[3] + 2 * b[3], items: ["ผัดไทยกุ้งสด", "ไข่ดาว ×2"] }; });
    await p.click("#fp-save"); assert.deepEqual(await swap(), want); assert.match(await p.innerText("#nourish .en-hero"), /เปลี่ยนแล้ว[\s\S]*ผัดไทยกุ้งสด/);
    const r = await p.evaluate(() => ({ plan: JSON.stringify(MEALS), k: HP.kt })); assert.deepEqual(r, { plan: s.plan, k: s.k }, "the plan and its targets are untouched");
    const k0 = await p.evaluate(() => dayKcal(DAY)); await p.locator("#nourish .en-hero [data-en-tick]").click(); assert.equal(await p.evaluate(() => dayKcal(DAY)) - k0, want.k); await p.evaluate(id => mealTick(id), s.id);
    await p.click("#nourish [data-en-plan]"); await p.click("#gen-body [data-back]"); assert.equal(await swap(), undefined);
  });

  tc("under 18: no kcal or protein anywhere, a name is enough", { feats: "food,safe", age: 15, food: { "2026-11-25": YDAY } }, async p => {
    const no = async w => assert.doesNotMatch(await p.innerText("#gen-body"), /kcal|P \d/, w); await add(p); await no("start"); await p.click("#gen-body [data-all]"); await no("all"); await find(p, "ข้าวมันไก่"); await p.click(row("ข้าวมันไก่") + " .fp-m"); await no("picked");
    await find(p, "แกงบ้านยาย"); assert.equal(await p.locator("#gen-body [data-size]").count(), 1); assert.equal(await p.locator("#gen-body [data-own]").count(), 0); await p.click("#gen-body [data-size]"); await no("own name"); await p.click("#fp-save");
    assert.equal((await today(p)).log.length, 2); assert.doesNotMatch(await p.innerText("#nourish .fp-day"), /kcal|P \d/);
    const m = await p.evaluate(() => { const id = document.querySelector("#nourish .en-hero [data-en-tick]").dataset.enTick.split(",")[0], m = MEALS.find(x => x.id === id); return { id, k: m.k, p: m.p }; });
    await p.click("#nourish [data-en-plan]"); await find(p, "แกงบ้านยายx"); await p.click("#gen-body [data-size]"); await no("change"); await p.click("#fp-save");
    assert.deepEqual((await today(p)).swap[m.id], { name: "แกงบ้านยายx", k: m.k, p: m.p, items: ["แกงบ้านยายx"] }, "the meal keeps the plan's own numbers");
  });

  tc("a typed name is text, never markup: search, pick, list, Change, saved earlier", { food: { "2026-11-25": { done: {}, tags: {}, log: [{ id: 'q"><img src=x onerror=__x=1>', n: X, k: X, p: X, q: 1, slot: "m2" }] }, "2026-11-26": { done: {}, tags: {}, log: [{ id: 'q"><img src=x onerror=__x=1>', n: X, k: 1, p: 1, q: 1, slot: "m2" }] } } }, async p => {
    const clean = async w => { await p.waitForTimeout(50); assert.deepEqual(await p.evaluate(() => [window.__x, document.querySelectorAll('img[src="x"]').length]), [undefined, 0], w); };
    await clean("Eat page"); await add(p); await clean("yesterday + eaten before"); await p.click("#gen-body [data-y]"); await clean("picked"); await find(p, X + "2"); await clean("searched"); await p.click('#gen-body [data-size="350"]'); await clean("size"); await p.click("#fp-save"); await clean("saved + toast");
    await p.click("#nourish [data-en-plan]"); await find(p, X + "3"); await p.click('#gen-body [data-size="350"]'); await p.click("#fp-save"); await clean("changed"); assert.ok((await p.innerText("#nourish .en-hero")).includes(X + "3"), "shown as typed");
  });

  tc("English: names, sheet and list, no Thai left", { lang: "en" }, async p => {
    await add(p); await p.click("#gen-body [data-all]"); assert.doesNotMatch(await p.innerText("#gen-sheet"), TH); assert.ok((await find(p, "boiled egg")).includes("ไข่ต้ม")); await p.click(row("ไข่ต้ม") + " .fp-m"); await p.click("#fp-save"); assert.doesNotMatch(await p.innerText("#nourish .fp-day"), TH);
  });

  // two plan meals with one display name, and one that is called like a dish in the list
  const PLAN = { k: 2000, p: 100, run: null, meals: [{ id: "m1", time: "08:00", name: "เช้า", k: 400, p: 20, c: 0, f: 0, items: ["โอ๊ต"] }, { id: "m2", time: "12:30", name: "กลางวัน", k: 600, p: 45, c: 0, f: 0, items: ["ข้าวกล้อง 200 g", "อกไก่ 150 g"] }, { id: "m4", time: "19:00", name: "เย็น", k: 380, p: 30, c: 0, f: 0, items: ["ข้าวกล้อง 100 g", "อกไก่ 100 g"] }, { id: "m5", time: "21:00", name: "ดึก", k: 700, p: 36, c: 0, f: 0, items: ["ข้าวมันไก่"] }] };
  tc("Change: the row that was tapped is the one saved, also when names are the same", { at: "2026-11-26T07:00:00" }, async p => {
    await p.evaluate(m => { MEALS = m; renderFood(); }, PLAN.meals); const sw = async () => (await today(p)).swap.m1, open = () => p.click("#nourish [data-en-plan]");
    await open(); assert.equal(await p.locator('#gen-body .fp-r[data-key="p:m2"] .fp-m b').innerText(), await p.locator('#gen-body .fp-r[data-key="p:m4"] .fp-m b').innerText(), "same name on both rows");
    await p.click('#gen-body .fp-r[data-key="p:m4"] .fp-m'); assert.equal(await p.locator("#gen-body .fp-r.on").count(), 1); assert.match(await p.innerText("#gen-body .fp-sum"), /~380 kcal/); await p.click("#fp-save"); assert.equal(await sw(), "m4");
    await open(); await find(p, "ข้าวมันไก่"); await p.click(row("ข้าวมันไก่") + " .fp-m"); await p.click("#fp-save"); assert.deepEqual(await sw(), { name: "ข้าวมันไก่", k: 610, p: 36, items: ["ข้าวมันไก่"] }, "the dish from the list, not the plan meal with its name");
    await open(); await p.evaluate(() => { fs().swap = undefined; }); await p.click("#gen-body [data-back]"); assert.equal(await p.locator("#gen-body .fp").isVisible(), false);
  });

  const many = Object.fromEntries([...Array(12)].map((_, i) => ["2026-11-" + (10 + i), { done: {}, tags: {}, log: [{ id: "r" + i, n: "อาหาร" + i, k: 100 + i, p: 1, q: 3, slot: "m2" }] }]));
  tc("one name with two sizes stays two; old foods are found, one serving at a time; never over 10", { food: { ...many, "2026-11-25": { done: {}, tags: {}, log: [{ id: "a", n: "แกงบ้านยาย", k: 350, p: 15, q: 1, slot: "m2" }, { id: "b", n: "แกงบ้านยาย", k: 750, p: 28, q: 1, slot: "m2" }, { id: "c", n: "ไข่ต้ม", k: 75, p: 6, q: 6, slot: "m2" }, { id: "d", n: "ไข่ต้ม", k: 75, p: 6, q: 6, slot: "m2" }] } } }, async p => {
    await add(p); await p.locator(row("แกงบ้านยาย") + " .fp-m").first().click(); await p.locator(row("แกงบ้านยาย") + " [data-more]").first().click(); await p.click("#gen-body [data-y]");
    assert.match(await p.innerText("#gen-body .fp-sum"), /~2,025 kcal/, "350 ×1½ stays as set, 750, eggs ×10"); await find(p, "อาหาร0"); await p.click(row("อาหาร0") + " .fp-m"); assert.equal(await p.innerText(row("อาหาร0") + " .fp-q b"), "1"); await p.click("#fp-save");
    assert.deepEqual((await today(p)).log.map(x => [x.k, x.q]), [[350, 1.5], [750, 1], [75, 10], [100, 1]]);
  });

  tc("I know the kcal: what was already picked is saved with it", {}, async p => {
    await add(p); await find(p, "ข้าวมันไก่"); await p.click(row("ข้าวมันไก่") + " .fp-m"); await find(p, "zzz"); await p.click('#gen-body [data-s="m4"]'); await p.click("#gen-body [data-own]"); assert.match(await p.innerText("#fl-more"), /ข้าวมันไก่/); await p.waitForFunction(() => document.activeElement.id === "fl-k"); await p.fill("#fl-k", "200"); await p.click("#fl-save");
    const log = (await today(p)).log; assert.deepEqual(log.map(x => [x.n, x.k, x.slot]), [["ข้าวมันไก่", 610, "m4"], ["zzz", 200, "m4"]]); assert.notEqual(log[0].id, log[1].id);
  });

  tc("under 18: two typed names in Change are still one meal", { feats: "food,safe", age: 15 }, async p => {
    const m = await p.evaluate(() => { const id = document.querySelector("#nourish .en-hero [data-en-tick]").dataset.enTick.split(",")[0], m = MEALS.find(x => x.id === id); return { id, k: m.k, p: m.p }; });
    await p.click("#nourish [data-en-plan]"); for (const n of ["aaaa", "bbbb"]) { await find(p, n); await p.click("#gen-body [data-size]"); } await p.click("#fp-save"); const s = (await today(p)).swap[m.id]; assert.deepEqual([s.name, s.k, s.p], ["aaaa + bbbb", m.k, m.p]);
  });

  tc("English after Change with an amount, the next day, the history and the edit form", { lang: "en", food: { "2026-11-25": { done: { m2: true }, tags: {}, swap: { m2: { name: "ผัดไทยกุ้งสด + ไข่ดาว ×2", k: 760, p: 32, items: ["ผัดไทยกุ้งสด", "ไข่ดาว ×2"] } }, log: [{ id: "a", n: "ไข่ต้ม", k: 75, p: 6, q: 1, slot: "m2" }] }, "2026-11-26": { done: {}, tags: {}, log: [{ id: "b", n: "ไข่ต้ม", k: 75, p: 6, q: 1, slot: "m2" }] } } }, async p => {
    await p.click("#nourish [data-en-plan]"); await find(p, "fried egg"); await p.click(row("ไข่ดาว") + " .fp-m"); await p.click(row("ไข่ดาว") + " [data-more]"); await p.click(row("ไข่ดาว") + " [data-more]"); await p.click("#fp-save"); await p.waitForTimeout(100);
    assert.match(await p.innerText("#nourish .en-hero"), /×2/); assert.doesNotMatch(await p.innerText("#nourish .en-hero"), TH); await add(p); await p.click("#gen-body [data-y]"); assert.doesNotMatch(await p.innerText("#gen-body"), TH); await p.evaluate(() => closeGen());
    assert.doesNotMatch(await p.evaluate(() => document.querySelector("#food-hist").textContent), TH); await p.click("#nourish .fp-d"); assert.doesNotMatch(await p.inputValue("#fl-n"), TH); await p.fill("#fl-k", "80"); await p.click("#fl-save"); assert.deepEqual((await today(p)).log.map(x => [x.n, x.k]), [["ไข่ต้ม", 80]], "the stored name is kept");
  });

  tc("English: a dish with + in its own name, with an amount and beside another dish; odd names stay as typed", { lang: "en" }, async p => {
    const r = await p.evaluate(() => ["ข้าวเหนียว + หมูปิ้ง 3 ไม้ ×2", "ไข่ดาว ×1½ + ข้าวเหนียว + หมูปิ้ง 3 ไม้", "ข้าวเหนียว + หมูปิ้ง 3 ไม้ ×½ + ไข่ดาว ×2", "a + b ×2", "", " + ", "x ×2 ×3", "a\nb", "constructor"].map(foodName));
    assert.deepEqual(r, ["Sticky rice + 3 grilled pork skewers ×2", "Fried egg ×1½ + Sticky rice + 3 grilled pork skewers", "Sticky rice + 3 grilled pork skewers ×½ + Fried egg ×2", "a + b ×2", "", " + ", "x ×2 ×3", "a\nb", "constructor"]);
    const left = await p.evaluate(() => FOOD_LIST.flatMap(x => [x[0], x[0] + " ×2", x[0] + " + ไข่ดาว", "ไข่ดาว ×½ + " + x[0] + " ×3"]).filter(n => /[\u0E00-\u0E7F]/.test(foodName(n)))); assert.deepEqual(left, []);
  });

  tc("a food called like a JavaScript word is a name like any other", {}, async p => {
    for (const n of ["constructor", "__proto__"]) { await p.click("#nourish [data-en-plan]"); await find(p, n); await p.click('#gen-body [data-size="350"]'); await p.click("#fp-save"); assert.ok((await p.innerText("#nourish .en-hero")).includes("เปลี่ยนแล้ว"));
      await add(p); await find(p, n); await p.click('#gen-body [data-size="350"]'); await p.click("#fp-save"); await p.locator("#nourish .fp-d").last().click(); assert.equal(await p.inputValue("#fl-n"), n); await p.fill("#fl-k", "99"); await p.click("#fl-save"); }
    assert.deepEqual((await today(p)).log.map(x => [x.n, x.k]), [["constructor", 99], ["__proto__", 99]]);
  });

  // one meal eaten is counted once (mock tab 105): lunch logged and the plan's lunch ticked
  const LUNCH = { "2026-11-26": { done: { m1: true }, tags: {}, log: [{ id: "a", n: "ข้าวมันไก่", k: 610, p: 36, q: 1, slot: "m2" }, { id: "b", n: "ไข่ต้ม", k: 75, p: 6, q: 2, slot: "m2" }, { id: "c", n: "ชาเย็น", k: 200, p: 2, q: 1, slot: "snack" }] } };
  const lunch = p => p.evaluate(m => { MEALS = [...m, { id: "v2", time: "12:35", name: "วิตามิน", k: 0, p: 0, items: ["Zinc"], vit: 1 }]; renderFood(); return dayKcal(DAY); }, PLAN.meals);
  tc("ticking a meal that is already logged asks first; only what was logged = no kcal added", { food: LUNCH }, async p => {
    const k0 = await lunch(p); await p.click("#nourish .en-hero [data-en-tick]"); await p.waitForSelector("#gen-body .fp-ask"); let d = await today(p); assert.equal(d.done.m2, undefined, "nothing is ticked before the answer"); assert.equal(d.done.v2, undefined);
    assert.match(await p.innerText("#gen-body"), /ข้าวมันไก่, ไข่ต้ม ×2 · 760 kcal[\s\S]*รวมมื้อในแผน 600 · เป็น 1,360/);
    await p.click("#gen-body [data-gen-close]"); d = await today(p); assert.deepEqual([d.done.m2, d.log.length], [undefined, 3], "Cancel changes nothing");
    await p.click("#nourish .en-hero [data-en-tick]"); await p.evaluate(() => { const b = document.querySelector('#gen-body [data-two="log"]'); b.click(); b.click(); }); d = await today(p);
    assert.equal(await p.evaluate(() => dayKcal(DAY)), k0, "the total stays"); assert.deepEqual([d.done.m2, d.done.v2, d.log.length], [true, true, 3], "the vitamins of that meal go with it, what was logged stays logged");
    assert.deepEqual(d.swap.m2, { name: "ข้าวมันไก่ + ไข่ต้ม ×2", k: 0, p: 0, items: ["ข้าวมันไก่", "ไข่ต้ม ×2"], logged: "m2" }); assert.match(await p.innerText("#nourish"), /✓ กลางวัน · 12:30\s+นับจากที่จดไว้ · 760 kcal/);
    await add(p); await p.click('#gen-body [data-s="m2"]'); await find(p, "ข้าวมันไก่"); await p.click(row("ข้าวมันไก่") + " .fp-m"); await p.click("#fp-save"); assert.equal(await p.locator("#gen-body .fp-ask").isVisible(), false, "answered once for this meal today"); assert.equal(await p.evaluate(() => dayKcal(DAY)), k0 + 610);
    // not eaten after all, eaten again, back to the plan's meal: what was logged is never lost, and the plan meal is asked about again
    await p.evaluate(() => mealTick("m2")); assert.equal(await p.evaluate(() => dayKcal(DAY)), k0 + 610); await p.evaluate(() => mealTick("m2")); assert.equal(await p.evaluate(() => dayKcal(DAY)), k0 + 610); await p.evaluate(() => mealTick("m2"));
    await p.click("#nourish [data-en-plan]"); await p.click("#gen-body [data-back]"); await p.click("#nourish .en-hero [data-en-tick]"); await p.waitForSelector("#gen-body .fp-ask"); assert.equal((await today(p)).log.length, 4);
  });
  tc("the logged food a meal stood for is deleted: the meal is not eaten any more, Undo brings both back", { food: LUNCH }, async p => {
    const k0 = await lunch(p); await p.click("#nourish .en-hero [data-en-tick]"); await p.click('#gen-body [data-two="log"]');
    for (const id of ["a", "b"]) { await p.click(`#nourish [data-log="${id}"]`); await p.click("#fl-del"); await p.click("#fl-del"); } let d = await today(p); assert.deepEqual([d.done.m2, d.swap, d.log.length], [undefined, {}, 1]); assert.equal(await p.evaluate(() => dayKcal(DAY)), k0 - 760);
    await p.evaluate(() => undoRun()); d = await today(p); assert.deepEqual([d.done.m2, d.swap.m2.logged, d.log.length], [true, "m2", 2]);
    await p.click('#nourish [data-log="b"]'); await p.click("#fl-del"); await p.click("#fl-del"); await p.click("#nourish .en-hero [data-en-tick]"); d = await today(p); assert.deepEqual([d.done.m2, await p.evaluate(() => dayKcal(DAY))], [true, k0 - 760 + 600], "one tap on Ate it is enough, and it is the plan's meal again");
  });
  tc("food that changed while the question was open is asked about again, never counted unseen", { food: LUNCH }, async p => {
    await lunch(p); await p.click("#nourish .en-hero [data-en-tick]"); await p.evaluate(() => { food[DAY].log.push({ id: "z", n: "โจ๊ก", k: 300, p: 9, q: 1, slot: "m2" }); }); await p.click('#gen-body [data-two="log"]');
    assert.match(await p.innerText("#gen-body .fp-ask"), /โจ๊ก · 1,060 kcal/); assert.equal((await today(p)).done.m2, undefined); await p.evaluate(() => { food[DAY].log = []; }); await p.click('#gen-body [data-two="log"]');
    assert.equal(await p.locator("#gen-body .fp-ask").isVisible(), false); assert.equal(await p.evaluate(() => mealDone("m2")), false, "nothing logged any more: nothing is ticked with the plan's kcal");
  });
  tc("a plan of 5 and 6 meals: food logged for lunch is asked about at lunch, not at the 10:30 snack", { food: { "2026-11-26": { done: {}, tags: {}, log: LUNCH["2026-11-26"].log } } }, async p => {
    for (const n of [5, 6]) { await p.evaluate(n => { MEALS = buildMeals(n, 2000, 120); food[DAY].done = {}; food[DAY].tags = {}; food[DAY].swap = {}; renderFood(); mealTick("m2"); }, n); assert.equal(await p.locator("#gen-body .fp-ask").isVisible(), false); assert.equal(await p.evaluate(() => mealDone("m2")), true);
      const k = await p.evaluate(() => dayKcal(DAY)); await p.evaluate(() => mealTick("m3")); await p.click('#gen-body [data-two="log"]'); assert.deepEqual(await p.evaluate(() => [mealDone("m3"), dayKcal(DAY)]), [true, k]); }
  });
  tc("a snack in the afternoon is not the plan's bedtime meal, one logged at night is", {}, async p => {
    const at = h => p.evaluate(h => { MEALS = [...MEALS.filter(m => m.id !== "z9"), { id: "z9", time: "21:30", name: "ก่อนนอน", k: 140, p: 25, items: [] }].filter(m => m.id === "z9" || slotAt0(m.time)); function slotAt0(t) { return parseInt(t) < 21; }
      const d = new Date(DAY + "T00:00:00"); d.setHours(h); food[DAY].log = [{ id: "l" + d.getTime().toString(36) + "0", n: "ชาเย็น", k: 200, p: 2, q: 1, slot: "snack" }]; food[DAY].done = {}; renderFood(); mealTick("z9"); return mealDone("z9"); }, h);
    assert.equal(await at(15), true); assert.equal(await at(22), false); assert.equal(await p.locator("#gen-body .fp-ask").isVisible(), true);
  });
  tc("tea in the afternoon and yoghurt at night: the bedtime meal goes with the yoghurt alone", {}, async p => {
    const id = h => p.evaluate(h => { const d = new Date(DAY + "T00:00:00"); d.setHours(h); return "l" + d.getTime().toString(36) + "0"; }, h), tea = await id(15), yog = await id(22);
    await p.evaluate(([tea, yog]) => { MEALS = [{ id: "z9", time: "21:30", name: "ก่อนนอน", k: 140, p: 25, items: [] }]; food[DAY].log = [{ id: tea, n: "ชาเย็น", k: 200, p: 2, q: 1, slot: "snack" }, { id: yog, n: "โยเกิร์ต", k: 90, p: 5, q: 1, slot: "snack" }]; renderFood(); mealTick("z9"); }, [tea, yog]);
    await p.click('#gen-body [data-two="log"]'); assert.match(await p.innerText("#nourish"), /นับจากที่จดไว้ · 90 kcal/); await p.evaluate(yog => { food[DAY].log = food[DAY].log.filter(x => x.id !== yog); renderFood(); }, yog); assert.deepEqual(await p.evaluate(() => [mealDone("z9"), dayKcal(DAY)]), [false, 200]);
  });
  tc("a late day, and a plan meal without kcal that was changed to a dish: asked as well", {}, async p => {
    const open = () => p.locator("#gen-body .fp-ask").isVisible(), log = slot => p.evaluate(slot => { food[DAY].log = [{ id: "a", n: "A", k: 300, p: 1, q: 1, slot }]; renderFood(); }, slot);
    await p.evaluate(() => { MEALS = buildMeals(5, 2000, 120); fs().tags = { late: true }; }); await log("m3"); await p.evaluate(() => mealTick("m4")); assert.equal(await open(), true); await p.evaluate(() => closeGen());
    await p.evaluate(() => { MEALS = [{ id: "m1", time: "12:30", name: "มื้อ", k: 0, p: 0, items: [] }]; fs().tags = {}; fs().swap = { m1: { name: "B", k: 600, p: 20, items: ["B"] } }; }); await log("m2"); await p.evaluate(() => mealTick("m1")); assert.equal(await open(), true);
  });
  tc("a past day ticked on Home is asked about too, and Home shows the right total", { food: { "2026-11-25": LUNCH["2026-11-26"] } }, async p => {
    await p.evaluate(m => { MEALS = [...m, { id: "v2", time: "12:35", name: "วิตามิน", k: 0, p: 0, items: ["Zinc"], vit: 1 }]; DAY = "2026-11-25"; location.hash = "home"; renderAll(); }, PLAN.meals); await p.waitForTimeout(300); const k0 = await p.evaluate(() => dayKcal(DAY));
    await p.locator('#home button.hqq-ck[data-hqm="m2,v2"], button.hqq-ck[data-hqm="m2,v2"]').first().click(); assert.equal(await p.evaluate(() => mealDone("m2")), false); await p.click('#gen-body [data-two="log"]');
    assert.deepEqual(await p.evaluate(() => [mealDone("m2"), mealDone("v2"), dayKcal(DAY), document.querySelector('button.hqq-ck[data-hqm="m2,v2"]').getAttribute("aria-pressed")]), [true, true, k0, "true"]); assert.match(await p.locator('.hqq-mid[data-hqm="m2,v2"]').innerText(), /นับจากที่จดไว้ · 760 kcal/);
  });
  tc("two phones: one answers, the other adds food without a connection; nothing is lost or counted twice", { food: LUNCH }, async p => {
    const r = await p.evaluate(() => { const b = { date: DAY, done: {}, tags: {}, log: [{ id: "a", n: "A", k: 600, p: 0, q: 1, slot: "m2" }] }, sw = (n, x) => ({ ...b, done: { m2: true }, swap: { m2: { name: n, k: 0, p: 0, items: [], logged: "m2" } }, ...x });
      const v = SM.doc("f-" + DAY, b, sw("A+B", { log: [{ ...b.log[0], q: 2 }, { id: "b", n: "B", k: 100, p: 0, q: 1, slot: "m2" }] }), sw("A")).v; food[DAY] = v; renderFood(); return [v.log.length, dayKcal(DAY), v.swap.m2.logged]; });
    assert.deepEqual(r, [2, 1300, "m2"]);
  });
  tc("both: the plan meal is added, the logged foods stay, and it is not asked again", { food: LUNCH }, async p => {
    const k0 = await lunch(p); await p.click("#nourish .en-hero [data-en-tick]"); await p.click('#gen-body [data-two="both"]'); const d = await today(p); assert.equal(await p.evaluate(() => dayKcal(DAY)), k0 + 600); assert.deepEqual([d.log.length, d.swap], [3, undefined]);
    await p.evaluate(() => { mealTick("m2"); mealTick("m2"); }); assert.equal(await p.locator("#gen-body .fp-ask").isVisible(), false); assert.equal(await p.locator("#nourish .fp-ask").count(), 0); assert.equal(await p.evaluate(() => mealDone("m2")), true);
  });
  tc("the meal was ticked elsewhere (Telegram) or before logging: asked on the page, and right after saving", { food: { "2026-11-26": { done: { m1: true, m2: true }, tags: {}, log: LUNCH["2026-11-26"].log } } }, async p => {
    const k0 = await lunch(p); assert.match(await p.innerText("#nourish .fp-ask"), /กลางวัน · ตอนนี้นับซ้ำอยู่/); await p.click('#nourish .fp-ask [data-two="log"]'); assert.equal(await p.evaluate(() => dayKcal(DAY)), k0 - 600); assert.equal(await p.locator("#nourish .fp-ask").count(), 0);
    await add(p); await p.click('#gen-body [data-s="m1"]'); await find(p, "โจ๊ก"); await p.locator("#gen-body .fp-r .fp-m").first().click(); await p.click("#fp-save"); await p.waitForSelector("#gen-body .fp-ask"); await p.click('#gen-body [data-two="both"]'); assert.equal((await today(p)).tags["both-m1"], true);
  });
  tc("no question where nothing counts twice: other meals, a meal without kcal, unticking, under 18, switch closed", { feats: "food,safe", food: LUNCH }, async p => {
    await lunch(p); const asked = () => p.locator(".fp-ask").evaluateAll(xs => xs.filter(x => x.offsetParent).length); await p.evaluate(() => { mealTick("m4"); mealTick("m4"); mealTick("m1"); MEALS.push({ id: "z0", time: "12:30", name: "กาแฟดำ", k: 0, p: 0, items: [] }); renderFood(); mealTick("z0"); }); assert.equal(await asked(), 0);
    await p.evaluate(() => { PROFILE.age = 15; mealTick("m2"); }); assert.equal(await asked(), 0); assert.equal(await p.evaluate(() => mealDone("m2")), true);
    await p.evaluate(() => { PROFILE.age = 30; mealTick("m2"); featSet(["safe"]); mealTick("m2"); }); assert.equal(await asked(), 0); assert.equal(await p.evaluate(() => mealDone("m2")), true);
  });

  tc("the list itself: no name twice, numbers that make sense, same numbers as the example dishes", {}, async p => {
    const r = await p.evaluate(() => ({ n: FOOD_LIST.length, uniq: new Set(FOOD_LIST.map(x => foodKey(x[0]))).size, bad: FOOD_LIST.filter(x => !(x[2] > 0 && x[2] <= 1200 && x[3] >= 0 && x[3] * 4 <= x[2] * 1.1 && x[1] && x[4])).map(x => x[0]),
      lost: FOOD_LIST.filter(x => !findFood(x[0]).some(y => y.n === x[0]) || !findFood(x[1]).some(y => y.n === x[0])).map(x => x[0]), diff: Object.values(MEAL_IDEAS).flat().filter(a => { const f = FOOD_LIST.find(x => x[0] === a[0]); return f && (f[2] !== a[2] || f[3] !== a[3]); }).map(a => a[0]) }));
    assert.deepEqual(r, { n: r.n, uniq: r.n, bad: [], lost: [], diff: [] }); assert.ok(r.n >= 100);
  });

  const q = jobs.slice(); await Promise.all([1, 2, 3, 4].map(async () => { while (q.length) await q.shift()(); }));
  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + " failing"); process.exit(1); }
})();
