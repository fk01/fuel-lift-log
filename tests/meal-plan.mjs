// Which meal reminders an account gets on a day (src/meal-plan.js), without a server. Run: node tests/meal-plan.mjs
import assert from "node:assert/strict";
import { dayReminders, mealOfButton, mealReminders, step5 } from "../src/meal-plan.js";
import { REMINDERS } from "../src/config.js";
import { eatButton } from "../src/telegram.js";
const ok = (m) => console.log("ok", m), DEF = globalThis.MEALS_DEF;
const M = (id, time, name, more = {}) => ({ id, time, name, k: 0, p: 0, items: [], ...more });
const four = [M("m1", "08:00", "เช้า", { k: 580, p: 30 }), M("m2", "12:30", "กลางวัน", { k: 700, p: 36 }), M("m3", "16:00", "ว่างบ่าย", { k: 350, p: 18 }), M("m4", "19:30", "เย็น", { k: 700, p: 36 })];
const times = (l) => l.map((r) => `${r.id} ${r.time}`);

{ const d = mealReminders(null, {});
  assert.deepEqual(d.map((r) => [r.id, r.time, r.title, r.body]), REMINDERS.map((r) => [r.id, r.time, r.title, r.body]));
  assert.ok(d.every((r) => r.sig === "" && r.card === r.id && r.menuOnCard)); assert.deepEqual(mealReminders([], {}), d); assert.deepEqual(mealReminders("x", null), d);
  for (const r of REMINDERS) { const m = DEF.find((x) => x.id === r.id); assert.equal(m.time, r.time, r.id + ": same time as the app's default menu"); }
  ok("no plan of its own: the default menu, as before"); }

{ const r = mealReminders(four, {});
  assert.deepEqual(times(r), ["m1 08:00", "m2 12:30", "m3 16:00", "m4 19:30"]);
  assert.equal(r[2].title, "🍽️ มื้อว่างบ่าย"); assert.equal(r[2].body, "350 kcal · โปรตีน 18 g"); assert.equal(r[2].card, "meal"); assert.equal(r[2].menuOnCard, false);
  const en = mealReminders(four, {}, "en")[2]; assert.equal(en.title, "🍽️ Afternoon snack"); assert.equal(en.body, "350 kcal · protein 18 g"); assert.equal(en.sig, r[2].sig);
  ok("own plan: its times, names and numbers; English for an English bot"); }

{ // under 18 with the switch on: the reminder names the food, never kcal or protein (dayReminders reads the age from the settings)
  const doc = (age, sw) => ({ prepare: () => ({ bind: () => ({ first: async () => (sw === undefined ? null : { v: JSON.stringify({ on: sw }) }), all: async () => ({ results: [{ id: "settings", v: JSON.stringify([M("m1", "08:00", "เช้า", { k: 580, p: 30, items: ["ข้าวต้ม"] })]), lang: "th", age }] }) }) }) });
  const body = async (age, FEATURES, sw) => (await dayReminders({ DB: doc(age, sw), FEATURES }, "u", "2026-12-25")).meals[0].body;
  assert.equal(await body(16, "safe"), "ข้าวต้ม"); for (const [a, f] of [[16, "step,easy"], [16, undefined], [18, "safe"], [null, "safe"], [0, "safe"]]) assert.equal(await body(a, f), "ข้าวต้ม\n580 kcal · โปรตีน 30 g", `${a} ${f}`);
  assert.equal(await body(16, "", true), "ข้าวต้ม", "the owner's switch wins"); assert.equal(await body(16, "safe", false), "ข้าวต้ม\n580 kcal · โปรตีน 30 g");
  ok("under 18: no numbers in the reminder, only with the switch on"); }

{ const own = DEF.map((m) => ({ ...m, k: m.k + 5 }));   // targets rescaled in Profile: still the same food
  const r = mealReminders(own, {});
  assert.deepEqual(times(r), DEF.map((m) => `${m.id} ${m.time}`)); assert.equal(r[0].card, "m1"); assert.ok(r[0].sig);
  assert.equal(r.find((x) => x.id === "m5").card, "meal", "21:00 has no picture of its own");
  own[0] = { ...own[0], items: ["โจ๊ก"] }; own[2] = { ...own[2], time: "12:00" }; const q = mealReminders(own, {});
  assert.equal(q[0].card, "meal"); assert.ok(q[0].body.startsWith("โจ๊ก\n")); assert.equal(q[2].card, "meal", "the picture says 12:30");
  ok("a saved plan keeps the pictures only for meals left as they were"); }

{ const late = mealReminders(null, { tags: { late: true } });
  assert.equal(late.find((r) => r.id === "m4").time, "18:00"); assert.equal(late.find((r) => r.id === "m4").state, "due-late"); assert.equal(late.find((r) => r.id === "v2").time, "18:15");
  assert.equal(mealReminders(four, { tags: { late: 1 } })[3].time, "18:00", "same rule as the Eat page"); ok("late day"); }

{ const sw = mealReminders([M("m1", "08:00", "เช้า", { items: ["ข้าว"] }), M("m2", "12:00", "กลางวัน", { items: ["สลัด"], k: 300 })], { swap: { m1: "m2", m2: { name: "ข้าวมันไก่", k: 600, p: 25, items: ["ข้าวมันไก่"] } } });
  assert.equal(sw[0].title, "🍽️ มื้อเช้า"); assert.equal(sw[0].body, "สลัด\n300 kcal"); assert.equal(sw[1].body, "ข้าวมันไก่\n600 kcal · โปรตีน 25 g");
  const d = mealReminders(null, { swap: { m2: { items: ["ก๋วยเตี๋ยว"], k: 400 } } }).find((r) => r.id === "m2"); assert.equal(d.card, "meal"); assert.equal(d.body, "ก๋วยเตี๋ยว\n400 kcal");
  const shake = mealReminders(null, { swap: { m2: "m5" } }).find((r) => r.id === "m2"); assert.equal(shake.body, "Iso Soy 2 สกู๊ป ชงน้ำ\n140 kcal · โปรตีน 30 g", "the 21:00 meal can be picked too");
  ok("a meal changed for today: the reminder says what is eaten instead"); }

{ const bad = [null, 7, "x", {}, M("m1", "", "a"), M("m2", "25:99", "b"), M("m3", "หลังวิ่ง", "c"), M("a:b", "08:00", "d"), M("x".repeat(21), "08:00", "e"), M("__proto__", "08:00", ""), M("m9", "9:03", "", { items: "x", k: "abc" }), M("v", "23:59", "", { vit: 1 })];
  const r = mealReminders(bad, { tags: null, swap: { m9: null, v: "m9" } }); assert.deepEqual(times(r), ["__proto__ 08:00", "m9 09:05", "v 23:55"]);
  assert.equal(r[1].title, "🍽️ มื้ออาหาร"); assert.equal(r[1].body, ""); assert.equal(r[2].title, "💊 วิตามิน"); assert.equal(r[2].card, "vit");
  assert.deepEqual(mealReminders([M("m1", "", "a")], {}), [], "a plan without times: nothing, never someone else's menu");
  const long = mealReminders([M("m1", "08:00", "🍜".repeat(80), { items: Array(40).fill("ก".repeat(300)) })], {})[0]; assert.ok([...long.title].length <= 43 && [...long.body].length <= 230); assert.equal(mealReminders(Array(500).fill(four[0]), {}).length, 30);
  for (const [a, b] of [["08:02", "08:00"], ["08:03", "08:05"], ["23:58", "23:55"], ["24:00", ""], [830, ""], [null, ""]]) assert.equal(step5(a), b);
  ok("broken plans: bad rows are skipped, long text is cut, times go to the 5-minute step"); }

{ const three = [M("m1", "08:00", "เช้า"), M("m2", "12:30", "กลางวัน"), M("m3", "19:00", "เย็น")];
  assert.notEqual(mealReminders(three, {})[2].sig, mealReminders(four, {})[2].sig, "m3 is another meal after switching plans");
  assert.equal(mealReminders([{ ...four[2], time: "17:00" }], {})[0].sig, mealReminders(four, {})[2].sig, "moved, still the same meal");
  assert.ok(Buffer.byteLength(eatButton("th", "2026-12-24", "x".repeat(20), "zzzzzzz").callback_data) <= 64); ok("the same id in another plan is told apart");
  const def = mealReminders(null, {}), own = mealReminders(three, {}), saved = mealReminders(DEF.map((m) => ({ ...m })), {});
  assert.equal(mealOfButton(def, "m3", "").time, "15:00"); assert.equal(mealOfButton(saved, "m3", undefined).time, "15:00", "same menu, now saved as a plan"); assert.equal(mealOfButton(own, "m3", ""), null, "default 15:00 button, m3 is dinner now");
  assert.equal(mealOfButton(own, "m1", "").id, "m1", "breakfast is still breakfast"); assert.equal(mealOfButton(own, "m3", own[2].sig).id, "m3"); assert.equal(mealOfButton(own, "zz", ""), null); assert.equal(mealOfButton(own, "m3", "zz"), null); ok("buttons: only the meal they were sent for"); }
{ const env = (rows) => ({ DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: rows }) }) }) } }), set = (lang, v = JSON.stringify(four)) => ({ id: "settings", v, lang });
  const title = async (rows, lang) => (await dayReminders(env(rows), "u", "2026-12-24", lang)).meals[0].title;
  assert.equal(await title([set("en")], ""), "🍽️ Breakfast"); assert.equal(await title([set("en")], "th"), "🍽️ มื้อเช้า", "the bot's language wins"); assert.equal(await title([set(null)], ""), "🍽️ มื้อเช้า");
  const odd = await dayReminders(env([set("en", "{oops"), { id: "f-2026-12-24", v: "null", lang: null }]), "u", "2026-12-24", ""); assert.equal(odd.meals.length, REMINDERS.length); assert.deepEqual(odd.done, {});
  ok("web push speaks the app's language; broken documents count as missing"); }
console.log("\nall meal-plan tests passed");
