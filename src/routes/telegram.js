// Telegram routes. Public: the bot webhook and the Mini App sign-in. Private (signed in): link status,
// one-time link code, reminder settings, test message, unlink, link from inside the Mini App.
// Returns a Response when the route matches, otherwise null.

import { authed, newSession, sessionCookie } from "../auth.js";
import { limited } from "../ratelimit.js";
import { TZ_HOURS } from "../config.js";
import { dayReminders, mealOfButton } from "../meal-plan.js";
import { appButton, appOrigin, bkk, botName, escHtml, ensureWebhook, hookSecret, linkTg, markEaten, mealCard, rememberOrigin, tgCall, tgRow, tgSend, tgToken, trainingFor, unlinkTg, verifyInitData } from "../telegram.js";
import { isOn } from "../switches.js";
import { b64u, json } from "../utils.js";

const CODE_MS = 10 * 60e3;
const T = (lang, th, en) => (lang === "en" ? en : th);
const reply = (chat, text, button) => json({ method: "sendMessage", chat_id: chat, text, ...(button ? { reply_markup: { inline_keyboard: [[button]] } } : {}) });
const sameSecret = (a, b) => { if (typeof a !== "string" || a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };

export async function tgPublicRoutes(req, env, url) {
  const p = url.pathname, m = req.method;

  // Telegram → us. Fails closed without the token / secret; always 200 otherwise so Telegram does not retry.
  if (p === "/api/tg/webhook" && m === "POST") {
    const token = await tgToken(env);
    if (!token || !sameSecret(req.headers.get("X-Telegram-Bot-Api-Secret-Token"), await hookSecret(token))) return json({ error: "unauthorized" }, 401);
    const up = await req.json().catch(() => ({}));
    const cm = up.my_chat_member;
    if (cm && cm.chat && cm.chat.type === "private" && cm.new_chat_member && cm.new_chat_member.status === "kicked") {
      await env.DB.prepare("DELETE FROM tg WHERE chat = ?1").bind(String(cm.chat.id)).run();
      return json({});
    }
    // "✅ eaten" under a meal reminder → tick that meal for the linked account, then the message shows it
    const cq = up.callback_query;
    if (cq && cq.id) {
      const ans = (text) => json({ method: "answerCallbackQuery", callback_query_id: cq.id, text });
      const row = cq.from && Number.isSafeInteger(cq.from.id) ? await env.DB.prepare("SELECT * FROM tg WHERE tid = ?1").bind(String(cq.from.id)).first() : null;
      const lang = row && row.lang === "en" ? "en" : "th";
      const em = /^eat:(\d{4}-\d\d-\d\d):([\w-]{1,20})(?::(\w{1,8}))?$/.exec(typeof cq.data === "string" ? cq.data : "");
      // the meal must still be in the account's plan (and be the same meal: after a plan change an id can be another one)
      const r = row && em && mealOfButton((await dayReminders(env, row.uid, em[1], lang)).meals, em[2], em[3]);
      if (!r || em[1] > bkk(Date.now()).date) return ans(T(lang, "ปุ่มนี้ใช้ไม่ได้แล้ว", "This button no longer works"));
      const already = await markEaten(env, row.uid, em[1], r.id);
      const cm = cq.message;
      if (cm && cm.chat && String(cm.chat.id) === String(row.chat)) {
        const d = new Date(Date.now() + TZ_HOURS * 3600e3), at = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
        const origin = await appOrigin(env), open = appButton(T(lang, "เปิด WeightGram", "Open WeightGram"), origin, "food");
        const markup = open ? { reply_markup: { inline_keyboard: [[open]] } } : {}, done = `✅ ${T(lang, "กินแล้ว", "Eaten")} ${at}`;
        // a card reminder turns into the "eaten" card; an older text reminder gets the line appended
        const cap = `<b>${escHtml(r.title)}</b> · ${done}`;
        if (cm.photo) {
          const e = origin ? await tgCall(env, "editMessageMedia", { chat_id: cm.chat.id, message_id: cm.message_id, media: { type: "photo", media: mealCard(origin, r, "done", lang), caption: cap, parse_mode: "HTML" }, ...markup }) : { ok: false };
          if (!e.ok) await tgCall(env, "editMessageCaption", { chat_id: cm.chat.id, message_id: cm.message_id, caption: cap, parse_mode: "HTML", ...markup });
        } else await tgCall(env, "editMessageText", { chat_id: cm.chat.id, message_id: cm.message_id, text: `${(cm.text || cm.caption || r.title).slice(0, 3500)}\n\n${done}`,
          disable_web_page_preview: true, ...markup });
      }
      return ans(already ? T(lang, "ติ๊กไว้แล้ว ✓", "Already ticked ✓") : T(lang, "บันทึกแล้ว ✓", "Saved ✓"));
    }
    const msg = up.message;
    if (!msg || !msg.chat || msg.chat.type !== "private" || !msg.from || typeof msg.text !== "string") return json({});
    const lang = /^en/.test(msg.from.language_code || "") ? "en" : "th", origin = await appOrigin(env);
    const open = appButton(T(lang, "เปิด WeightGram", "Open WeightGram"), origin);
    const sm = /^\/start(?:@\w+)?\s+([\w-]{16,64})$/.exec(msg.text.trim());
    if (sm) {
      const row = await env.DB.prepare("DELETE FROM tgcodes WHERE code = ?1 AND ts > ?2 RETURNING uid").bind(sm[1], Date.now() - CODE_MS).first();
      if (!row) return reply(msg.chat.id, T(lang, "ลิงก์นี้หมดอายุหรือใช้ไปแล้ว · กด เชื่อม Telegram ในแอปอีกครั้ง", "This link has expired or was already used · tap Link Telegram in the app again"));
      await linkTg(env, row.uid, msg.from, msg.chat.id);
      await env.DB.prepare("UPDATE tg SET lang = ?2 WHERE uid = ?1").bind(row.uid, lang).run();
      const u = await env.DB.prepare("SELECT name FROM users WHERE id = ?1").bind(row.uid).first();
      return reply(msg.chat.id, T(lang, `เชื่อมกับ WeightGram แล้ว ✓\nบัญชี: ${(u && u.name) || "-"}\nแจ้งเตือนมื้อ วิตามิน และวันเทรนจะมาที่แชทนี้`,
        `Linked to WeightGram ✓\nAccount: ${(u && u.name) || "-"}\nMeal, vitamin and training reminders will come to this chat`), open);
    }
    if (/^\/start\b/.test(msg.text)) return reply(msg.chat.id, T(lang, "เชื่อมบัญชี: ในแอป WeightGram ไปที่ เพิ่มเติม › Telegram › เชื่อม Telegram", "To link: in WeightGram open More › Telegram › Link Telegram"), open);
    return json({});
  }

  // Mini App sign-in: verified launch data of a linked Telegram user → a normal session cookie
  if (p === "/api/tg/auth" && m === "POST") {
    if (limited(req, "login", "LOGIN")) return json({ error: "too many attempts" }, 429);
    const { initData } = await req.json().catch(() => ({}));
    const user = await verifyInitData(await tgToken(env), initData);
    if (!user) return json({ error: "bad init data" }, 401);
    if (await authed(req, env)) return json({ ok: true });
    const row = await env.DB.prepare("SELECT uid FROM tg WHERE tid = ?1").bind(String(user.id)).first();
    if (!row) return json({ linked: false });
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(await newSession(env, row.uid)) });
  }
  return null;
}

export async function tgRoutes(req, env, url, uid) {
  const p = url.pathname, m = req.method;
  if (!p.startsWith("/api/tg")) return null;
  const token = await tgToken(env);

  if (p === "/api/tg" && m === "GET") {
    await rememberOrigin(env, url.origin);
    const r = await tgRow(env, uid), ql = url.searchParams.get("lang");
    // the bot speaks the app's language (the app sends it here), not the Telegram app's
    if (r && (ql === "th" || ql === "en") && r.lang !== ql) await env.DB.prepare("UPDATE tg SET lang = ?2 WHERE uid = ?1").bind(uid, ql).run();
    const push = await env.DB.prepare("SELECT 1 AS x FROM subs WHERE uid = ?1 LIMIT 1").bind(uid).first();   // web push on for this account, on any device
    const on = await isOn(env, "telegram");   // switched off by the owner: nothing is sent; the link, the "eaten" buttons and opening the app from the chat stay
    return json({ ready: !!token, ...(on ? {} : { off: true }), push: !!push, linked: !!r, username: r ? r.uname : "", days: r ? JSON.parse(r.days || "[]") : [], time: r ? r.time : "18:00" });
  }
  if (p === "/api/tg" && m === "DELETE") { await unlinkTg(env, uid); return json({ ok: true }); }
  if (!token) return json({ error: "telegram not set up" }, 503);

  if ((p === "/api/tg/code" || p === "/api/tg/test") && m === "POST" && !(await isOn(env, "telegram"))) return json({ error: "off" }, 503);
  if (p === "/api/tg/code" && m === "POST") {
    await rememberOrigin(env, url.origin);
    const bot = await botName(env);
    if (!bot) return json({ error: "bot unavailable" }, 502);
    await ensureWebhook(env);
    const code = b64u(crypto.getRandomValues(new Uint8Array(16)));
    await env.DB.batch([
      env.DB.prepare("DELETE FROM tgcodes WHERE uid = ?1 OR ts < ?2").bind(uid, Date.now() - CODE_MS),
      env.DB.prepare("INSERT INTO tgcodes (code, uid, ts) VALUES (?1, ?2, ?3)").bind(code, uid, Date.now()),
    ]);
    return json({ url: `https://t.me/${bot}?start=${code}` });
  }
  if (p === "/api/tg/prefs" && m === "PUT") {
    const b = await req.json().catch(() => ({}));
    const days = Array.isArray(b.days) && b.days.length <= 7 && b.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) ? [...new Set(b.days)].sort() : null;
    const time = typeof b.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time) ? b.time : null;
    if (!days || !time) return json({ error: "bad prefs" }, 400);
    const lang = b.lang === "en" ? "en" : "th";
    const r = await env.DB.prepare("UPDATE tg SET days = ?2, time = ?3, lang = ?4 WHERE uid = ?1").bind(uid, JSON.stringify(days), time, lang).run();
    if (!r.meta || !r.meta.changes) return json({ error: "not linked" }, 409);
    return json({ ok: true });
  }
  if (p === "/api/tg/test" && m === "POST") {
    const row = await tgRow(env, uid);
    if (!row) return json({ error: "not linked" }, 409);
    const lang = row.lang === "en" ? "en" : "th", origin = await appOrigin(env);
    const tr = await trainingFor(env, uid, bkk(Date.now()).date), text = tr.text(lang);
    const res = await tgSend(env, row, `✅ ${T(lang, "ทดสอบ: แจ้งเตือนจาก WeightGram ใช้งานได้", "Test: WeightGram reminders work")}${text ? "\n\n" + text : ""}`,
      appButton(T(lang, "เปิด WeightGram", "Open WeightGram"), origin));
    if (res === "gone") return json({ unlinked: true }, 410);
    return res === "sent" ? json({ ok: true }) : json({ error: "send failed" }, 502);
  }

  // signed in inside the Mini App with an unlinked Telegram account → link it to this account (never take it from another one)
  if (p === "/api/tg/link" && m === "POST") {
    const { initData } = await req.json().catch(() => ({}));
    const user = await verifyInitData(token, initData);
    if (!user) return json({ error: "bad init data" }, 401);
    const other = await env.DB.prepare("SELECT uid FROM tg WHERE tid = ?1").bind(String(user.id)).first();
    if (other && other.uid !== uid) return json({ error: "linked to another account" }, 409);
    if (!other) {
      try {
        await env.DB.batch([
          env.DB.prepare("DELETE FROM tg WHERE uid = ?1").bind(uid),
          env.DB.prepare("INSERT INTO tg (uid, tid, chat, uname, created) VALUES (?1, ?2, ?3, ?4, ?5)").bind(uid, String(user.id), String(user.id), user.username || user.first_name || "", Date.now()),
        ]);
      } catch (e) {   // someone linked it in between: UNIQUE(tid); any other database error can be retried
        return /UNIQUE|constraint/i.test(String(e && e.message)) ? json({ error: "linked to another account" }, 409) : json({ error: "try again" }, 500);
      }
    }
    return json({ ok: true });
  }
  return null;
}
