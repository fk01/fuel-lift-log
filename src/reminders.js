// Meal reminders (cron) and push broadcast

import { REMINDERS, TZ_HOURS } from "./config.js";
import { conf } from "./db.js";
import { sendPush } from "./webpush.js";
import { HOOK_V, appButton, appOrigin, cardUrl, dueTraining, eatButton, ensureWebhook, escHtml, tgSend, tgToken, trainingFor } from "./telegram.js";

export async function remind(env, nowMs = Date.now()) {
  const now = new Date(nowMs + TZ_HOURS * 3600e3);
  const date = now.toISOString().slice(0, 10);
  const mins = Math.round((now.getUTCHours() * 60 + now.getUTCMinutes()) / 5) * 5;   // cron runs every 5 minutes
  const hhmm = `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

  // each user with a push subscription or a linked Telegram gets reminders for the meals they haven't ticked yet;
  // a linked Telegram replaces web push for that account (never both)
  const tgOn = !!(await tgToken(env)), origin = tgOn ? await appOrigin(env) : "";
  const tgRows = new Map();
  if (tgOn) { const { results } = await env.DB.prepare("SELECT * FROM tg").all(); for (const r of results) tgRows.set(r.uid, r); }
  const { results: users } = await env.DB.prepare("SELECT DISTINCT uid FROM subs WHERE uid IS NOT NULL").all();
  const uids = new Set([...users.map((u) => u.uid), ...tgRows.keys()]);
  // claim a reminder before sending it, atomically (overlapping cron runs never send twice)
  const once = async (key) => { const r = await env.DB.prepare("INSERT OR IGNORE INTO sent (key, ts) VALUES (?1, ?2)").bind(key, Date.now()).run(); return !!(r.meta && r.meta.changes); };
  for (const uid of uids) {
  const tg = tgRows.get(uid);
  const row = await env.DB.prepare("SELECT value FROM udocs WHERE uid = ?2 AND id = ?1").bind("f-" + date, uid).first();
  const day = row ? JSON.parse(row.value) : { done: {}, tags: {} };
  const late = !!(day.tags && day.tags.late);

  for (const r of REMINDERS) {
    const t = late && r.late ? r.late : r.time;
    // once, at its time (user's decision 2026-12-22: no repeats)
    if (t !== hhmm || (day.done && day.done[r.id])) continue;
    if (!(await once(`${uid}-${date}-${r.id}`))) continue;
    // Telegram blocked just now → this reminder still goes out by web push; other send errors are not retried (same as web push)
    const via = tg ? await tgMeal(env, tg, date, r, t, origin) : "";
    if (!tg || via === "gone") await broadcast(env, uid, { title: r.title, body: r.body, url: "/#food", tag: r.id });
  }
  // training reminder (Telegram only): picked weekday + time, next program in the queue, not if already trained today
  if (tg && dueTraining(nowMs, tg)) {
    try {
      const tr = await trainingFor(env, uid, date), text = tr.text(tg.lang);
      if (!tr.trained && text && (await once(`${uid}-${date}-train`))) await tgSend(env, tg, text, appButton(tg.lang === "en" ? "Start training" : "เริ่มเทรน", origin, "gym"));
    } catch (e) { console.log("training reminder failed", e && e.message); }
  }
  }
  // keep the bot's webhook pointed at the app (self-heals if it was moved): once an hour, and right after a deploy that changed it
  if (tgOn && origin && (hhmm.endsWith(":00") || (await conf(env)).TG_HOOK_V !== HOOK_V)) { try { await ensureWebhook(env); } catch (e) {} }
  // ล้างประวัติการส่งที่เก่ากว่า 7 วัน
  await env.DB.prepare("DELETE FROM sent WHERE ts < ?1").bind(Date.now() - 7 * 864e5).run();
}

// a meal / vitamin reminder in Telegram: the meal's card image + "eaten" and open-app buttons
async function tgMeal(env, tg, date, r, t, origin) {
  const head = `<b>${escHtml(r.title)}</b> · ${t}`;
  return tgSend(env, tg, `${head}\n${escHtml(r.body)}`, [eatButton(tg.lang, date, r.id), appButton(tg.lang === "en" ? "Open WeightGram" : "เปิด WeightGram", origin, "food")],
    { html: true, photo: cardUrl(origin, r.id, t === r.time ? "due" : "due-late"), caption: head });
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
