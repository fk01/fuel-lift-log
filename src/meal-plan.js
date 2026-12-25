// What to remind an account about on a day: its own meal plan (settings doc, mealplan.meals), or the default menu when it
// has none — the same meals its Eat page lists. Used by the cron (reminders.js) and the "eaten" button (routes/telegram.js).

import "../public/js/meals-def.js";   // sets globalThis.MEALS_DEF (the default menu, same file as the app)
import { REMINDERS } from "./config.js";
import { features } from "./features.js";

const DEF = globalThis.MEALS_DEF;
const LATE = { m4: "18:00", v2: "18:15" };   // a "late" day moves these two (mealList in public/js/food.js)
const MAX_MEALS = 30;
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const parse = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const cut = (s, n) => { const a = [...String(s == null ? "" : s).replace(/\s+/g, " ").trim()]; return a.length > n ? a.slice(0, n - 1).join("") + "…" : a.join(""); };
// meal names the app itself writes (it stores the Thai word and translates it on screen): [Thai, English]
const NAMES = {
  "เช้า": ["มื้อเช้า", "Breakfast"], "กลางวัน": ["มื้อกลางวัน", "Lunch"], "บ่าย": ["มื้อบ่าย", "Afternoon"], "เย็น": ["มื้อเย็น", "Dinner"],
  "ว่างเช้า": ["มื้อว่างเช้า", "Morning snack"], "ว่างบ่าย": ["มื้อว่างบ่าย", "Afternoon snack"], "ก่อนนอน": ["มื้อก่อนนอน", "Before bed"],
  "เย็น (มื้อสุดท้าย)": ["มื้อเย็น (มื้อสุดท้าย)", "Dinner (last meal)"], "หลังเวท / ก่อนนอน": ["หลังเวท / ก่อนนอน", "Post-workout / bedtime"],
  "วิตามินหลังมื้อเช้า": ["วิตามินหลังมื้อเช้า", "Vitamins after breakfast"], "วิตามินหลังมื้อเย็น": ["วิตามินหลังมื้อเย็น", "Vitamins after dinner"],
};

// "HH:MM" on the cron's 5-minute step (never past midnight), or "" when it is not a time
export function step5(time) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(typeof time === "string" ? time.trim() : ""); if (!m) return "";
  const t = Math.min(1435, Math.round((+m[1] * 60 + +m[2]) / 5) * 5);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
// ids are positions (m1, m2…), so after a plan change the same id can be another meal: the name tells them apart
function sigOf(name) { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0).toString(36); }
const same = (m, d) => !!d && m.time === d.time && m.name === d.name && JSON.stringify(m.items || []) === JSON.stringify(d.items);

// plan = mealplan.meals or null; day = that day's food doc. Returns [{ id, what, sig, time, title, body, card, state, menuOnCard }]:
// time = when it goes out; card + state = image name (public/img/tg); menuOnCard = the image already lists the food;
// what = which meal it is (from its name); sig = the same, but "" on the default menu. noNums = no kcal or protein in the text (under 18)
export function mealReminders(plan, day, lang = "th", noNums = false) {
  const own = Array.isArray(plan) && plan.length > 0, en = lang === "en";
  const meals = own ? plan.slice(0, MAX_MEALS).map(obj) : DEF.filter((m) => REMINDERS.some((r) => r.id === m.id));
  const late = !!obj(obj(day).tags).late, swaps = obj(obj(day).swap), out = [];
  for (const m of meals) {
    const id = typeof m.id === "string" && /^[\w-]{1,20}$/.test(m.id) ? m.id : "", time = step5(late && LATE[m.id] ? LATE[m.id] : m.time);
    if (!id || !time) continue;
    const name = cut(m.name, 40), what = sigOf(name), sig = own ? what : "";
    // eaten something else today ("Change" on a meal): remind about that
    const sw = m.vit || !Object.hasOwn(swaps, id) ? null : typeof swaps[id] === "string" ? (own ? meals : DEF).find((x) => x.id === swaps[id] && !x.vit) : obj(swaps[id]);
    const r = !sw && same(m, DEF.find((d) => d.id === id)) && REMINDERS.find((x) => x.id === id);
    if (r) { out.push({ id, what, sig, time, title: r.title, body: r.body, card: id, state: late && r.late ? "due-late" : "due", menuOnCard: true }); continue; }
    const f = sw || m, known = Object.hasOwn(NAMES, name) ? NAMES[name][en ? 1 : 0] : name;
    const items = (Array.isArray(f.items) ? f.items : []).filter((x) => typeof x === "string").map((x) => cut(x, 60)).filter(Boolean).slice(0, 12).join(" · ");
    const k = Math.round(+f.k) || 0, p = Math.round(+f.p) || 0;
    const nums = m.vit || noNums ? "" : [k > 0 ? `${k} kcal` : "", p > 0 ? (en ? `protein ${p} g` : `โปรตีน ${p} g`) : ""].filter(Boolean).join(" · ");
    out.push({ id, what, sig, time, title: `${m.vit ? "💊" : "🍽️"} ${known || (m.vit ? (en ? "Vitamins" : "วิตามิน") : en ? "Meal" : "มื้ออาหาร")}`,
      body: [cut(items, 200), nums].filter(Boolean).join("\n"), card: m.vit ? "vit" : "meal", state: "due", menuOnCard: false });
  }
  return out;
}

// the meal an "eaten" button was sent for, if it is still in the plan. A button without a sig came from the default menu:
// after a move to another plan its id can be a different meal.
export function mealOfButton(meals, id, sig) {
  const d = DEF.find((x) => x.id === id), what = sig || (d ? sigOf(cut(d.name, 40)) : "");
  return meals.find((x) => x.id === id && x.what === what) || null;
}

// the account's day doc and its reminders for that date (one read; a broken document counts as missing).
// lang: the bot's language; without a bot, the app's, which it saves with the settings
export async function dayReminders(env, uid, date, lang) {
  const { results } = await env.DB.prepare(`SELECT id, CASE WHEN json_valid(value) THEN CASE id WHEN 'settings' THEN json_extract(value, '$.mealplan.meals') ELSE value END END AS v,
    CASE WHEN id = 'settings' AND json_valid(value) THEN json_extract(value, '$.lang') END AS lang,
    CASE WHEN id = 'settings' AND json_valid(value) THEN json_extract(value, '$.profile.age') END AS age
    FROM udocs WHERE uid = ?1 AND id IN ('settings', ?2)`).bind(uid, "f-" + date).all();
  const get = (id) => { const r = results.find((x) => x.id === id); return r && typeof r.v === "string" ? parse(r.v) : null; };
  const day = obj(get("f-" + date)), age = +results.reduce((a, x) => x.age || a, 0);
  const noNums = age > 0 && age < 18 && features(env).includes("safe");   // the app shows no numbers to somebody under 18 either (public/js/limits.js)
  return { day, done: obj(day.done), meals: mealReminders(get("settings"), day, lang || (results.some((x) => x.lang === "en") ? "en" : "th"), noNums) };
}
