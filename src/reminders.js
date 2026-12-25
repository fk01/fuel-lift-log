// Meal reminders (cron) and push broadcast

import { TZ_HOURS } from "./config.js";
import { conf } from "./db.js";
import { dayReminders } from "./meal-plan.js";
import { allSwitches } from "./switches.js";
import { sendPush } from "./webpush.js";
import { HOOK_V, appButton, appOrigin, dueTraining, eatButton, ensureWebhook, escHtml, mealCard, tgSend, tgToken, trainingFor } from "./telegram.js";

export async function remind(env, nowMs = Date.now()) {
  const now = new Date(nowMs + TZ_HOURS * 3600e3);
  const date = now.toISOString().slice(0, 10);
  const mins = Math.round((now.getUTCHours() * 60 + now.getUTCMinutes()) / 5) * 5;   // cron runs every 5 minutes
  const hhmm = `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

  // each user with a push subscription or a linked Telegram gets reminders for the meals they haven't ticked yet;
  // a linked Telegram replaces web push for that account (never both)
  const sw = await allSwitches(env), push = sw.push.on;   // the owner's switches (admin page), read once per run
  const bot = !!(await tgToken(env)), tgOn = bot && sw.telegram.on, origin = bot ? await appOrigin(env) : "";
  const tgRows = new Map();
  if (tgOn) { const { results } = await env.DB.prepare("SELECT * FROM tg").all(); for (const r of results) tgRows.set(r.uid, r); }
  const { results: users } = await env.DB.prepare("SELECT DISTINCT uid FROM subs WHERE uid IS NOT NULL").all();
  const uids = new Set([...(push ? users.map((u) => u.uid) : []), ...tgRows.keys()]);
  // claim a reminder before sending it, atomically (overlapping cron runs never send twice)
  const once = async (key) => { const r = await env.DB.prepare("INSERT OR IGNORE INTO sent (key, ts) VALUES (?1, ?2)").bind(key, Date.now()).run(); return !!(r.meta && r.meta.changes); };
  // one account's bad data or failed call never stops the others
  for (const uid of uids) {
    try { await remindUser(env, uid, { tg: tgRows.get(uid), nowMs, date, hhmm, origin, once, push }); }
    catch (e) { console.log("reminders failed for one account", e && e.message); }
  }
  // keep the bot's webhook pointed at the app (self-heals if it was moved): once an hour, and right after a deploy that changed it
  if (bot && origin && (hhmm.endsWith(":00") || (await conf(env)).TG_HOOK_V !== HOOK_V)) { try { await ensureWebhook(env); } catch (e) {} }
  // ล้างประวัติการส่งที่เก่ากว่า 7 วัน
  await env.DB.prepare("DELETE FROM sent WHERE ts < ?1").bind(Date.now() - 7 * 864e5).run();
}

async function remindUser(env, uid, { tg, nowMs, date, hhmm, origin, once, push }) {
  // the meals of this account's own plan at this time (default menu when it has none)
  const { meals, done } = await dayReminders(env, uid, date, tg ? tg.lang : "");
  for (const r of meals) {
    // once, at its time (user's decision 2026-12-22: no repeats)
    if (r.time !== hhmm || done[r.id]) continue;
    if (!(await once(`${uid}-${date}-${r.id}${r.sig ? "-" + r.sig : ""}`))) continue;
    // Telegram blocked just now → this reminder still goes out by web push; other send errors are not retried (same as web push)
    const via = tg ? await tgMeal(env, tg, date, r, origin) : "";
    if (push && (!tg || via === "gone")) await broadcast(env, uid, { title: r.title, body: r.body, url: "/#food", tag: r.id });
  }
  // training reminder (Telegram only): picked weekday + time, next program in the queue, not if already trained today
  if (tg && dueTraining(nowMs, tg)) {
    try {
      const tr = await trainingFor(env, uid, date), text = tr.text(tg.lang);
      if (!tr.trained && text && (await once(`${uid}-${date}-train`))) await tgSend(env, tg, text, appButton(tg.lang === "en" ? "Start training" : "เริ่มเทรน", origin, "gym"));
    } catch (e) { console.log("training reminder failed", e && e.message); }
  }
}

// a meal / vitamin reminder in Telegram: card image + "eaten" and open-app buttons
async function tgMeal(env, tg, date, r, origin) {
  const head = `<b>${escHtml(r.title)}</b> · ${r.time}`, text = r.body ? `${head}\n${escHtml(r.body)}` : head;
  return tgSend(env, tg, text, [eatButton(tg.lang, date, r.id, r.sig), appButton(tg.lang === "en" ? "Open WeightGram" : "เปิด WeightGram", origin, "food")],
    { html: true, photo: mealCard(origin, r, r.state, tg.lang), caption: r.menuOnCard ? head : text });
}

export async function broadcast(env, uid, msg) {
  const c = await conf(env);
  if (!c.VAPID_PUBLIC_KEY || !c.VAPID_PRIVATE_JWK) return 0;
  const { results } = await env.DB.prepare("SELECT endpoint, sub FROM subs WHERE uid = ?1").bind(uid).all();
  let n = 0;
  for (const r of results) {
    try {
      const status = await sendPush(c, JSON.parse(r.sub), JSON.stringify(msg));
      if (status === 404 || status === 410) await env.DB.prepare("DELETE FROM subs WHERE endpoint = ?1").bind(r.endpoint).run();
      else if (status < 300) n++;
    } catch (e) { console.log("push error", e); }
  }
  return n;
}
