// Telegram: bot API calls, Mini App initData check, account link, training reminder text.
// The bot token is a Worker secret (TELEGRAM_BOT_TOKEN); it never leaves the server.

import "../public/js/rot-core.js";   // sets globalThis.ROT (the training queue, same code as the app)
import { TG_CARD_V, TZ_HOURS } from "./config.js";
import { conf } from "./db.js";
import { enc } from "./utils.js";

const ROT = globalThis.ROT;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const hexBytes = (h) => (/^[0-9a-f]{64}$/i.test(h) ? Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16)) : null);
const hmacKey = (raw, use) => crypto.subtle.importKey("raw", typeof raw === "string" ? enc(raw) : raw, { name: "HMAC", hash: "SHA-256" }, false, [use]);
const hmac = async (key, msg) => crypto.subtle.sign("HMAC", await hmacKey(key, "sign"), enc(msg));

export const tgToken = async (env) => (await conf(env)).TELEGRAM_BOT_TOKEN || "";
// the secret Telegram sends back on every webhook call (X-Telegram-Bot-Api-Secret-Token); derived from the token, so there is one secret to set
export const hookSecret = async (token) => hex(await hmac(token, "weightgram-webhook")).slice(0, 48);

// Mini App launch data: valid signature and fresh → the Telegram user, else null. Never trust initDataUnsafe on the client.
export async function verifyInitData(token, raw, maxAgeS = 3600, nowMs = Date.now()) {
  if (!token || typeof raw !== "string" || raw.length > 4096) return null;
  const q = new URLSearchParams(raw), hash = q.get("hash"), want = hexBytes(hash || "");
  if (!want) return null;
  q.delete("hash");
  const dcs = [...q.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = await hmac("WebAppData", token);
  if (!(await crypto.subtle.verify("HMAC", await hmacKey(new Uint8Array(secret), "verify"), want, enc(dcs)))) return null;
  const at = +q.get("auth_date");
  if (!at || at * 1000 > nowMs + 60e3 || nowMs - at * 1000 > maxAgeS * 1000) return null;
  try { const u = JSON.parse(q.get("user") || "null"); return u && Number.isSafeInteger(u.id) ? u : null; } catch (e) { return null; }
}

export async function tgCall(env, method, body) {
  const token = await tgToken(env); if (!token) return { ok: false, status: 0 };
  const base = (await conf(env)).TELEGRAM_API || "https://api.telegram.org";
  try {
    const r = await fetch(`${base}/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok && j.ok !== false, status: r.status, result: j.result };
  } catch (e) { console.log("telegram call failed", method); return { ok: false, status: 0 }; }
}

// the app's own address: env/config APP_ORIGIN, else the one this database last served (production and preview have their own D1)
export async function appOrigin(env) { const c = await conf(env); return (c.APP_ORIGIN || "").replace(/\/+$/, ""); }
export async function rememberOrigin(env, origin) {
  if (!/^https:\/\//.test(origin) || (await conf(env)).APP_ORIGIN === origin) return;
  await env.DB.prepare("INSERT INTO config (k, v) VALUES ('APP_ORIGIN', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(origin).run();
  if (env.__conf) env.__conf.APP_ORIGIN = origin;
}
// point the bot's webhook and its chat menu button (opens the app as a Mini App) at this app, each checked against Telegram's
// actual setting (called when someone starts linking and hourly from the cron). The test site has no bot token, and must
// never get the real one: a link started there would move both to it until production's next hourly check.
// bump when the webhook / menu settings change: the next cron run (≤ 5 min after deploy) applies them instead of waiting for the hour
export const HOOK_V = "2";
export async function ensureWebhook(env) {
  const token = await tgToken(env), origin = await appOrigin(env);
  if (!token || !origin) return false;
  const force = (await conf(env)).TG_HOOK_V !== HOOK_V;   // settings changed in code → set them even if Telegram's look the same
  const mb = await tgCall(env, "getChatMenuButton", {}), b = mb.ok && mb.result;
  let menuOk = true;
  if (force || !(b && b.type === "web_app" && b.web_app && b.web_app.url === origin + "/"))
    menuOk = (await tgCall(env, "setChatMenuButton", { menu_button: { type: "web_app", text: "WeightGram", web_app: { url: origin + "/" } } })).ok;
  const info = await tgCall(env, "getWebhookInfo", {}), w = info.ok && info.result;
  let ok = !force && !!(w && w.url === origin + "/api/tg/webhook" && (w.allowed_updates || []).includes("callback_query"));
  if (!ok) ok = (await tgCall(env, "setWebhook", { url: origin + "/api/tg/webhook", secret_token: await hookSecret(token), allowed_updates: ["message", "my_chat_member", "callback_query"], drop_pending_updates: false })).ok;
  if (ok && menuOk && force) {
    await env.DB.prepare("INSERT INTO config (k, v) VALUES ('TG_HOOK_V', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(HOOK_V).run();
    if (env.__conf) env.__conf.TG_HOOK_V = HOOK_V;
  }
  return ok;
}
export async function botName(env) {
  const c = await conf(env); if (c.TELEGRAM_BOT_USERNAME) return c.TELEGRAM_BOT_USERNAME;
  const r = await tgCall(env, "getMe", {}); const u = r.ok && r.result && r.result.username;
  if (u) { await env.DB.prepare("INSERT INTO config (k, v) VALUES ('TELEGRAM_BOT_USERNAME', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(u).run(); if (env.__conf) env.__conf.TELEGRAM_BOT_USERNAME = u; }
  return u || "";
}

// one Telegram account ↔ one WeightGram account: linking moves it, never duplicates it
export async function linkTg(env, uid, user, chat) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM tg WHERE tid = ?1 OR uid = ?2").bind(String(user.id), uid),
    env.DB.prepare("INSERT INTO tg (uid, tid, chat, uname, created) VALUES (?1, ?2, ?3, ?4, ?5)").bind(uid, String(user.id), String(chat), user.username || user.first_name || "", Date.now()),
  ]);
}
export const tgRow = (env, uid) => env.DB.prepare("SELECT * FROM tg WHERE uid = ?1").bind(uid).first();
export const unlinkTg = (env, uid) => env.DB.prepare("DELETE FROM tg WHERE uid = ?1").bind(uid).run();

// send to a linked user; the bot blocked (403) → unlink so reminders fall back to web push
// buttons: one button, or a row of buttons (array). returns "sent" | "gone" (bot blocked → unlinked) | "failed".
// opts: html (text / caption are Telegram HTML), photo (URL) + caption → sent as a photo; if Telegram cannot take the
// photo (any error but a block), the text goes alone instead
export async function tgSend(env, row, text, buttons, opts = {}) {
  const rowBtns = (Array.isArray(buttons) ? buttons : [buttons]).filter(Boolean);
  const markup = rowBtns.length ? { reply_markup: { inline_keyboard: [rowBtns] } } : {}, pm = opts.html ? { parse_mode: "HTML" } : {};
  let r = opts.photo ? await tgCall(env, "sendPhoto", { chat_id: row.chat, photo: opts.photo, caption: opts.caption || text, ...pm, ...markup }) : null;
  if (!r || (!r.ok && r.status !== 403)) r = await tgCall(env, "sendMessage", { chat_id: row.chat, text, ...pm, disable_web_page_preview: true, ...markup });
  if (!r.ok && r.status === 403) { await unlinkTg(env, row.uid); return "gone"; }
  return r.ok ? "sent" : "failed";
}
// card image of a meal reminder (scripts/tg-cards.mjs): st = due | due-late (moved time on a "late" day) | done
export const cardUrl = (origin, id, st) => (origin ? `${origin}/img/tg/${id}-${st}.jpg?v=${TG_CARD_V}` : "");
export const escHtml = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
// a reminder's card: its own picture (default menu) or the general meal / vitamin one, which exists in Thai and English
export const mealCard = (origin, r, st, lang) => cardUrl(origin, r.card, st + (!r.menuOnCard && lang === "en" ? "-en" : ""));
// "eaten" button under a meal / vitamin reminder (callback data ≤ 64 bytes); sig: see src/meal-plan.js
export const eatButton = (lang, date, id, sig) => ({ text: lang === "en" ? "✅ Done" : "✅ กินแล้ว", callback_data: `eat:${date}:${id}${sig ? ":" + sig : ""}` });
// tick a meal from Telegram: done[id] = true in that day's food doc; tgDone keeps when, so an app that has not seen
// this tick yet cannot drop it when it saves the day (see the f- merge in routes/docs.js)
export async function markEaten(env, uid, date, id, nowMs = Date.now()) {
  const k = "f-" + date;
  for (let i = 0; ; i++) {
    const cur = await env.DB.prepare("SELECT value, updated FROM udocs WHERE uid = ?1 AND id = ?2").bind(uid, k).first();
    let d = {}; try { d = cur ? JSON.parse(cur.value) : {}; } catch (e) {}
    if (!d || typeof d !== "object" || Array.isArray(d)) d = {};
    const already = !!(d.done && d.done[id]);
    d = { ...d, date, done: { ...(d.done || {}), [id]: true }, tags: d.tags || {}, tgDone: { ...(d.tgDone || {}), [id]: nowMs } };
    // the app may save the same day between the read and this write: only write over the copy that was read, else read again
    const r = cur
      ? await env.DB.prepare("UPDATE udocs SET value = ?3, updated = MAX(?4, updated + 1) WHERE uid = ?1 AND id = ?2 AND updated = ?5 RETURNING updated").bind(uid, k, JSON.stringify(d), nowMs, cur.updated).first()
      : await env.DB.prepare("INSERT INTO udocs (uid, id, value, updated) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(uid, id) DO NOTHING RETURNING updated").bind(uid, k, JSON.stringify(d), nowMs).first();
    if (r) return already;
    if (i >= 4) throw new Error("day kept changing");
  }
}
export const appButton = (text, origin, go) => (origin ? { text, web_app: { url: origin + "/" + (go ? "?go=" + go : "") } } : null);

// ---- training reminder ----
export const round15 = (hhmm) => { const m = /^(\d\d):(\d\d)$/.exec(hhmm || ""); if (!m) return ""; const t = Math.round((+m[1] * 60 + +m[2]) / 15) * 15 % 1440; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
// Bangkok date / weekday / time rounded to the 5-minute cron step
export const bkk = (nowMs) => { const d = new Date(nowMs + TZ_HOURS * 3600e3); const m = Math.round((d.getUTCHours() * 60 + d.getUTCMinutes()) / 5) * 5; return { date: d.toISOString().slice(0, 10), wd: d.getUTCDay(), hhmm: `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}` }; };
const parseDays = (s) => { try { const a = JSON.parse(s || "[]"); return Array.isArray(a) ? a.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : []; } catch (e) { return []; } };
// is a training reminder due for this row at this time (before checking logs)?
export function dueTraining(nowMs, row) {
  const n = bkk(nowMs); return parseDays(row.days).includes(n.wd) && round15(row.time) === n.hhmm;
}
async function userData(env, uid) {
  const s = await env.DB.prepare("SELECT value FROM udocs WHERE uid = ?1 AND id = 'settings'").bind(uid).first();
  let st = {}; try { st = s ? JSON.parse(s.value) || {} : {}; } catch (e) {}
  const { results } = await env.DB.prepare("SELECT json_extract(value, '$.date') AS date, json_extract(value, '$.prog') AS prog, json_extract(value, '$.pn') AS pn FROM udocs WHERE uid = ?1 AND id LIKE 'g-%'").bind(uid).all();
  return { progs: st.progs && typeof st.progs === "object" ? st.progs : {}, sched: st.sched || null, lib: Array.isArray(st.lib) ? st.lib : [], logs: results.filter((l) => typeof l.date === "string") };
}
// a weights workout logged on that date (same rule as the app: a live program that is not cardio)
export const trainedOn = (d, date) => d.logs.some((l) => l.date === date && d.progs[l.prog] && !ROT.isCardio(d.progs[l.prog]));
// "3×8-12", or "MYO 9-12 + 3×5" for a Myo-Reps exercise (same wording as planTxt in the app's core.js)
const setsText = (e) => { const r = String(e.r || ""), m = e.myo || {}; return e.method === "myo_reps" ? `MYO ${(r || "9-12").slice(0, 8)} + ${+m.reps || 3}×${+m.max || 5}` : `${+e.s || 1}×${r.slice(0, 8)}`; };
// the next program in the queue as message text, or null when there is no queue
export function nextTrainingText(d, lang) {
  const st = ROT.rotState(d.progs, d.sched, d.logs), r = st.R[st.next]; if (!r) return null;
  const last = d.logs.filter((l) => r.keys.includes(l.prog)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const p = d.progs[last ? last.prog : r.keys[0]], plan = ROT.activePlan(d.sched);
  const exName = (e) => { const x = d.lib.find((q) => q && q.id === e.id); return String((x && x.n) || e.n || e.id || "").slice(0, 60); };
  const lines = (p.ex || []).slice(0, 15).map((e) => `${exName(e)} ${setsText(e)}`);
  const no = r.day || st.next + 1, of = plan ? plan.n : st.R.length;
  const th = lang !== "en";
  return `🏋️ ${th ? "วันนี้เทรน" : "Today:"} ${ROT.short(r.name).slice(0, 40)} · ${th ? `Day ${no} จาก ${of}` : `Day ${no} of ${of}`}\n${lines.join("\n")}`;
}
export async function trainingFor(env, uid, date) { const d = await userData(env, uid); return { trained: trainedOn(d, date), text: (lang) => nextTrainingText(d, lang) }; }
