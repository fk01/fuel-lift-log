// Fuel & Lift Log — Cloudflare Worker (static assets + D1 API + Web Push reminders)

import { sweepGone } from "./account.js";
import { api } from "./api.js";
import { init } from "./db.js";
import { adminPage } from "./routes/admin.js";
import { remind } from "./reminders.js";
import { json } from "./utils.js";

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        await init(env);
        return await api(req, env, url);
      } catch (e) {
        return json({ error: String(e && e.message || e) }, 500);
      }
    }
    if (/^\/admin(\/|$)/i.test(url.pathname)) {
      try { await init(env); return await adminPage(req, env); }
      catch (e) { console.log("admin page failed", e && e.message); return new Response("เปิดไม่ได้ตอนนี้ ลองใหม่", { status: 500, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } }); }
    }
    return env.ASSETS.fetch(req);
  },
  async scheduled(event, env, ctx) {
    // the sweep first, so nobody who just left gets one more message; its failure never stops the reminders
    ctx.waitUntil(init(env).then(() => sweepGone(env).catch((e) => console.error(e))).then(() => remind(env, +event.scheduledTime || Date.now())));
  },
};
