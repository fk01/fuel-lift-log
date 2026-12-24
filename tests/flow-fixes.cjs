// Five flow fixes (mock tab 90): reminders in Getting started, sign-up weight = first weigh-in, one kcal target, ready areas.
// (Reminders themselves: tests/meal-plan.mjs and tests/api.mjs.) Run: node tests/flow-fixes.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
let tg = null;   // what GET /api/tg answers (null = signed out)
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api/tg?") && tg) { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify(tg)); }
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
const T = (o = {}) => ({ ready: true, linked: false, push: false, username: "", days: [], time: "18:00", ...o });
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const b = await chromium.launch(), fails = [];
  const tc = async (name, seed, fn) => {
    tg = null; const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.addInitScript(s => { localStorage.setItem("scheme", "4"); localStorage.setItem("gymlog", "[]"); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v))); }, seed);
    try {
      await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => typeof gsRefresh === "function" && typeof renderHome === "function" && document.querySelector("#v-home .vk"), null, { timeout: 15000 });
      await p.evaluate(() => { document.getElementById("login").hidden = true; renderHome(); }); await fn(p);
      if (errs.length) throw new Error("page errors: " + errs.join(" | ")); console.log("ok", name);
    } catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n").slice(0, 6).join(" ")); } finally { await ctx.close(); }
  };
  const PF = { name: "มิน", sex: "f", age: 30, h: 165, w: 60, goal: "bulk", act: "mid", at: 1 }, th = { lang: "th", profile: PF };
  const rem = p => p.evaluate(() => { const e = document.querySelector('[data-gs="rem"]'); return e && { done: e.classList.contains("done"), t: e.innerText, h: document.querySelector(".gs-h span").textContent, hgt: e.getBoundingClientRect().height }; });
  const setup = async (p, body) => { await p.evaluate(() => { logs = []; PROFILE = null; BODY = []; openOnboarding(); }); if (body) { for (const [k, v] of Object.entries(body)) await p.fill(`#onb [data-p="${k}"]`, String(v)); await p.click('#onb [data-onb="next"]'); } else await p.click('#onb [data-onb="skip"]');
    for (let i = 0; i < 2; i++) await p.click('#onb [data-onb="next"]'); await p.click('#onb [data-onb="look"]'); await p.waitForTimeout(400); };

  await tc("Getting started: reminders on this phone, ticked once the account has them", th, async p => {
    let r = await rem(p); assert.ok(r && !r.done && /เปิดเตือนมื้อ/.test(r.t) && /\/6$/.test(r.h.trim()), JSON.stringify(r)); assert.ok(r.hgt >= 44);
    tg = T(); await p.evaluate(() => tgRefresh()); assert.equal((await rem(p)).done, false);
    await p.evaluate(() => { window.__n = 0; window.pushEnable = async () => { __n++; return true; }; }); await p.click('[data-gs="rem"]'); assert.equal(await p.evaluate(() => __n), 1, "asks this phone");
    assert.equal(await p.locator("#gen-sheet .tg-sh").count(), 0);
    tg = T({ push: true }); await p.evaluate(() => tgRefresh()); r = await rem(p); assert.equal(r.done, true, "ticks by itself when the answer comes");
    tg = T(); await p.evaluate(() => tgRefresh()); assert.equal((await rem(p)).done, false); tg = T({ linked: true, username: "x" }); await p.evaluate(() => tgRefresh()); assert.equal((await rem(p)).done, true, "Telegram counts too");
  });
  await tc("Getting started: refused or no push on this phone → Telegram; neither → no such step", th, async p => {
    tg = T(); await p.evaluate(() => tgRefresh()); await p.evaluate(() => { window.pushEnable = async () => false; }); await p.click('[data-gs="rem"]'); await p.waitForSelector("#gen-sheet .tg-sh", { timeout: 3000 });
    await p.evaluate(() => { closeGen(); delete window.PushManager; window.pushEnable = async () => { throw new Error("must not ask"); }; gsRefresh(); }); assert.ok(await rem(p));
    await p.click('[data-gs="rem"]'); await p.waitForSelector("#gen-sheet .tg-sh", { timeout: 3000 }); await p.evaluate(() => closeGen());
    tg = T({ ready: false }); await p.evaluate(() => tgRefresh()); assert.equal(await rem(p), null); assert.match(await p.locator(".gs-h span").innerText(), /\/5/);
  });
  await tc("pushEnable: a refusal is said out loud; the server refusing does not leave the phone subscribed", th, async p => {
    const r = await p.evaluate(async () => { const out = []; let sub = 0;
      const reg = { pushManager: { subscribe: async () => { sub++; return { unsubscribe: async () => { sub--; }, toJSON: () => ({}) }; }, getSubscription: async () => null } };
      Object.defineProperty(navigator, "serviceWorker", { value: { ready: Promise.resolve(reg) }, configurable: true });
      let perm = "denied"; Notification.requestPermission = async () => perm; let code = 500; const f0 = window.fetch;
      window.fetch = async (u, o) => /push\/key/.test(u) ? new Response('{"key":"AAAA"}') : /push\/subscribe/.test(u) ? new Response("{}", { status: code }) : f0(u, o);
      out.push(await pushEnable(), sub); perm = "granted"; out.push(await pushEnable(), sub); code = 200; out.push(await pushEnable(), sub); return out; });
    assert.deepEqual(r, [false, 0, false, 0, true, 1]);
  });
  await tc("setup: the weight typed there is the first weigh-in, BMI is there at once", { lang: "th" }, async p => {
    await setup(p, { age: 30, h: 165, w: 60.04 });
    assert.deepEqual(await p.evaluate(() => BODY.map(x => [x.d === TODAY, x.kg])), [[true, 60]]);
    assert.match(await p.locator(".bmi-v").innerText(), /22\.0/); assert.equal(await p.locator('[data-gs="bw"].done').count(), 1);
    // a new weight in Profile is a weigh-in too (else Profile would show the older one again), other edits are not
    await p.evaluate(() => openProfile()); await p.fill('.pf [data-p="w"]', "61.5"); await p.keyboard.press("Tab"); await p.click("[data-pfs]"); await p.waitForTimeout(200);
    assert.deepEqual(await p.evaluate(() => BODY.map(x => x.kg)), [61.5]);
    await p.evaluate(() => { BODY = [{ d: "2020-01-01", kg: 61.5, fat: 20 }]; openProfile(); }); await p.fill('.pf [data-p="name"]', "ใหม่"); await p.keyboard.press("Tab"); await p.click("[data-pfs]"); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => BODY.length), 1, "weight not touched: no new weigh-in");
    await p.evaluate(() => { BODY = [{ d: TODAY, fat: 21 }]; setBodyKg(62); }); assert.deepEqual(await p.evaluate(() => BODY.map(x => [x.kg, x.fat])), [[62, 21]], "one row a day, fat kept");
  });
  await tc("setup skipped: the guessed 70 is never logged or shown as a weight", { lang: "th" }, async p => {
    await setup(p, null); assert.deepEqual(await p.evaluate(() => [BODY.length, PROFILE.est, signupKg()]), [0, 1, 0]); assert.match(await p.locator("#v-home").innerText(), /ชั่งน้ำหนักเพื่อคำนวณ BMI/);
    await p.evaluate(() => { renderBody(); openBodyLog(TODAY, true); }); assert.deepEqual(await p.evaluate(() => ["b-kg", "b-mm", "b-fat"].map(i => document.getElementById(i).placeholder)), ["ใส่ค่า", "ใส่ค่า", "ใส่ค่า"]);
  });
  await tc("skipped weight stays a guess: Profile saved without it, or Back, never turns 70 into a weigh-in; a typed 70 does", { lang: "th" }, async p => {
    const st = () => p.evaluate(() => [BODY.map(x => x.kg), signupKg(), PROFILE.est || 0]), save = async () => { await p.keyboard.press("Tab"); await p.click("[data-pfs]"); await p.waitForTimeout(200); };
    await setup(p, null); await p.evaluate(() => { ME = { name: "x", email: "" }; renderAcct(); }); assert.doesNotMatch(await p.locator("[data-profile]").textContent(), /70|kg/);
    await p.evaluate(() => openProfile()); assert.equal(await p.inputValue('.pf [data-p="w"]'), ""); await p.fill('.pf [data-p="name"]', "มิน"); await save(); assert.deepEqual(await st(), [[], 0, 1]);
    await p.evaluate(() => openProfile()); await p.fill('.pf [data-p="w"]', "abc"); await p.keyboard.press("Tab"); assert.equal(await p.inputValue('.pf [data-p="w"]'), "", "no number: still empty, not 70"); await save(); assert.deepEqual(await st(), [[], 0, 1]);
    await p.evaluate(() => openProfile()); await p.fill('.pf [data-p="w"]', "70"); await save(); assert.deepEqual(await st(), [[70], 70, 0]);
    await p.evaluate(() => { logs = []; PROFILE = null; BODY = []; openOnboarding(); }); await p.fill('#onb [data-p="age"]', "41"); await p.click('#onb [data-onb="skip"]'); await p.click('#onb [data-onb="back"]');
    assert.deepEqual(await p.evaluate(() => ["age", "h", "w"].map(k => document.querySelector(`#onb [data-p="${k}"]`).value)), ["41", "", ""]); assert.equal(await p.locator('#onb [data-onb="next"]').isDisabled(), true);
    await p.click('#onb [data-onb="skip"]'); for (let i = 0; i < 2; i++) await p.click('#onb [data-onb="next"]'); await p.click('#onb [data-onb="look"]'); await p.waitForTimeout(300); assert.deepEqual(await st(), [[], 0, 1]);
  });
  await tc("Profile: the first tap after typing counts — Save, a goal, the tick — and a tick stays when a number changes", th, async p => {
    const f = k => p.locator(`.pf [data-p="${k}"]`), note = () => p.locator(".pf .card .note").innerText(), open = () => p.evaluate(() => openProfile()), shut = () => p.evaluate(() => document.getElementById("gen-sheet").hidden);
    await open(); await f("name").fill("ใหม่"); await p.click("[data-pfs]"); assert.equal(await shut(), true, "one tap saves"); assert.equal(await p.evaluate(() => PROFILE.name), "ใหม่");
    await open(); const before = await note(); await f("w").fill("80"); await p.click('.pf [data-pf="goal"][data-v="cut"]');
    assert.equal(await p.locator('.pf [data-v="cut"].on').count(), 1, "one tap picks the goal"); assert.equal(await f("w").inputValue(), "80"); assert.notEqual(await note(), before);
    await f("age").fill("40"); await p.click("#pf-apply"); assert.equal(await p.isChecked("#pf-apply"), true, "one tap ticks");
    const n1 = await note(); await f("h").fill("180"); await p.keyboard.press("Tab"); assert.equal(await p.isChecked("#pf-apply"), true, "a new number keeps the tick"); assert.notEqual(await note(), n1, "the target follows the number");
    await f("age").fill(""); await p.keyboard.press("Tab"); assert.equal(await f("age").inputValue(), "40", "an emptied number comes back");
    const want = await p.evaluate(() => calcTargets({ sex: "f", age: 40, h: 180, w: 80, goal: "cut", act: "mid" })); await f("name").fill("  มิน "); await p.click("[data-pfs]"); assert.equal(await shut(), true);
    assert.deepEqual(await p.evaluate(() => [PROFILE.name, PROFILE.w, PROFILE.h, PROFILE.age, PROFILE.goal, K_GOAL, P_TARGET, BODY.map(x => x.kg)]), ["มิน", 80, 180, 40, "cut", want.k, want.p, [80]]);
  });
  await tc("Meal plan: the first tap after typing the plan's name counts — Add meal, Duplicate, Use — and the list shows the new name", th, async p => {
    const nm = () => p.locator("#gen-body [data-mpname]"), st = () => p.evaluate(() => [MP.name, MP.saved.map(x => x.name).join(), MP.meals.length]), on = () => p.locator("#gen-body .mp-li.on b").innerText();
    await p.evaluate(() => { mpAdd({ k: 2000, p: 100, meals: [{ id: "m1", time: "08:00", name: "A", k: 1, p: 1, items: [] }] }, "สอง"); openMealPlan(); }); await p.waitForTimeout(150);   // the sheet focuses its first button after 50 ms
    const first = await p.evaluate(() => MP.saved[0].name);
    await nm().fill(" ลดไขมัน "); await p.click("#gen-body [data-addm]"); assert.deepEqual(await st(), ["ลดไขมัน", first + ",ลดไขมัน", 2], "one tap adds a meal"); assert.equal(await on(), "ลดไขมัน");
    await nm().fill("ลีน"); await p.click("#gen-body [data-mpdup]"); assert.deepEqual(await st(), ["ลีน (2)", first + ",ลีน,ลีน (2)", 2], "one tap duplicates");
    await nm().fill("<b>สาม</b>"); await p.keyboard.press("Tab"); assert.equal(await on(), "<b>สาม</b>", "the name is text, not HTML");
    await nm().fill("  "); await p.keyboard.press("Tab"); assert.equal(await nm().inputValue(), "แผนหลัก", "an empty name becomes the default"); assert.equal(await on(), "แผนหลัก");
    await nm().fill("สาม"); await p.locator("#gen-body [data-mpuse]").nth(1).click(); assert.deepEqual(await st(), ["ลีน", first + ",ลีน,สาม", 2], "one tap switches, the new name is kept");
    await nm().fill("จบ"); await p.click("[data-tx-save]"); assert.equal(await p.evaluate(() => TXS.length), 0); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("mealplan")).name), "จบ", "one tap saves");
    const save = p.locator("[data-tx-save]"), kept = () => p.evaluate(() => JSON.parse(localStorage.getItem("mealplan")).name), open = async () => { await p.evaluate(() => { closeGen(); openMealPlan(); }); await p.waitForTimeout(150); };
    await open(); assert.equal(await save.isDisabled(), true); await nm().fill("แรก"); assert.equal(await save.isDisabled(), false, "Save is on while typing, before the field is left"); await save.click(); assert.equal(await kept(), "แรก", "the name as the only edit");
    await open(); await nm().fill("ทิ้ง"); await p.click("[data-tx-cancel]"); await p.click("#tx-ask [data-drop]"); assert.equal(await p.evaluate(() => MP.name), "แรก", "Cancel brings the old name back"); assert.equal(await kept(), "แรก");
  });
  await tc("setup with earlier weigh-ins: they stay as they are", { lang: "th" }, async p => {
    await p.evaluate(() => { PROFILE = { sex: "m", age: 30, h: 170, w: 60 }; BODY = [{ d: "2026-01-01", kg: 58 }]; finishOnboarding({ ...PROFILE }, { k: 2000, p: 100 }, { meals: 4, places: ["gym"], days: 4, plan: "tpl" }, false); });
    assert.deepEqual(await p.evaluate(() => BODY.map(x => x.kg)), [58]);
  });
  await tc("older account that never weighed in: sign-up weight and BMI are shown, nothing is written", th, async p => {
    assert.match(await p.locator(".bmi-v").innerText(), /22\.0/); await p.evaluate(() => { renderBody(); openBodyLog(TODAY, true); });
    assert.deepEqual(await p.evaluate(() => ["b-kg", "b-mm", "b-fat"].map(i => document.getElementById(i).placeholder)), ["ตอนสมัคร 60", "ใส่ค่า", "ใส่ค่า"]); assert.equal(await p.evaluate(() => BODY.length), 0);
    await p.locator('[data-for="b-kg"][data-st="+"]').dispatchEvent("pointerdown"); await p.locator('[data-for="b-kg"][data-st="+"]').dispatchEvent("pointerup"); assert.equal(await p.inputValue("#b-kg"), "60.1", "± starts from it");
  });
  await tc("body sheet: a real earlier value is still “latest”", { ...th, body: [{ d: "2026-01-01", kg: 63.2, fat: 24 }] }, async p => {
    await p.evaluate(() => { renderBody(); openBodyLog(TODAY, true); }); assert.deepEqual(await p.evaluate(() => ["b-kg", "b-mm", "b-fat"].map(i => document.getElementById(i).placeholder)), ["ล่าสุด 63.2", "ใส่ค่า", "ล่าสุด 24"]);
  });
  await tc("one kcal target: Eat, week card and the plan agree, also for a plan whose meals add up to more", th, async p => {
    const r = await p.evaluate(() => { const out = []; for (let k = 1500; k < 3600; k += 70) for (const n of [3, 4, 5, 6]) for (const g of [77, 108, 163]) { const ms = buildMeals(n, k, g); out.push(ms.reduce((a, m) => a + m.k, 0) === k && ms.reduce((a, m) => a + m.p, 0) === g && ms.every(m => m.k > 0 && m.p > 0)); } return out.every(Boolean); });
    assert.ok(r, "new plans add up to the target");
    const e = await p.evaluate(() => { MP = { k: 2320, p: 120, meals: [["m1", 580], ["m2", 700], ["m3", 350], ["m4", 700]].map(([id, k]) => ({ id, time: "08:00", name: "เช้า", k, p: 30, items: [] })) }; mpApply(); location.hash = "food"; renderAll();
      const s = () => ({ kt: HP.kt, st: document.getElementById("status").textContent }); const a = s(); MP.meals.forEach(m => { fs().done[m.id] = true; }); renderFood(); const all = s();
      fs().tags.run = true; fs().done["x-run"] = true; renderFood(); const run = s(); return { a, all, run, txt: document.querySelector("#food-ring").innerText, cal: document.querySelector("#eat-cal").innerText }; });
    assert.equal(e.a.kt, 2320); assert.match(e.txt, /2,320/); assert.match(e.cal, /2,320/); assert.match(e.all.st, /ครบทุกมื้อ/, "2,330 of 2,320 is not over"); assert.equal(e.run.kt, 2320); assert.doesNotMatch(e.run.st, /เกินเป้า/, "the run snack is planned, not over");
  });
  await tc("Today hero: ready areas in the title, never 0% beside 16 ready areas", { ...th, gymlog: [] }, async p => {
    const r = await p.evaluate(() => { logs.push({ date: TODAY, prog: "push", ex: { "bench": [{ kg: 60, reps: 5 }], squat: [{ kg: 80, reps: 5 }, { kg: 80, reps: 5 }] } }); renderHome(); const h = document.querySelector("#v-home .vk-ti"); return { b: h.querySelector("b").textContent, s: h.querySelector("small").textContent, w: h.scrollWidth <= h.clientWidth + 1 }; });
    const m = /^พร้อมเล่น (\d+)\/19 ส่วน$/.exec(r.b); assert.ok(m && +m[1] < 19, r.b); assert.equal(r.s, `ยังฟื้น ${19 - m[1]} ส่วน`); assert.ok(r.w);
  });
  await tc("English: new texts are translated", { profile: PF, lang: "en" }, async p => {
    const t = await p.locator("#v-home .gs-card").innerText(); assert.match(t, /Turn on meal reminders/); assert.doesNotMatch(t, /[฀-๿]/); assert.match(await p.locator(".vk-ti b").innerText(), /Ready 19\/19 areas/);
    await p.evaluate(() => { renderBody(); openBodyLog(TODAY, true); }); assert.equal(await p.evaluate(() => document.getElementById("b-kg").placeholder), "At sign-up 60");
  });
  await b.close(); srv.close();
  if (fails.length) { console.log("\n" + fails.length + " failed: " + fails.join("; ")); process.exit(1); }
  console.log("\nall flow-fixes tests passed");
})();
