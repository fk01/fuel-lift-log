// Push subscription routes (requires login)
// Returns a Response when the route matches, otherwise null.

import { conf } from "../db.js";
import { broadcast } from "../reminders.js";
import { isOn } from "../switches.js";
import { json } from "../utils.js";

export async function pushRoutes(req, env, url, uid) {
  const p = url.pathname, m = req.method;

  if (p === "/api/push/key" && m === "GET") return json({ key: (await conf(env)).VAPID_PUBLIC_KEY || "" });
  if (p === "/api/push/subscribe" && m === "POST") {
    if (!(await isOn(env, "push"))) return json({ error: "off" }, 503);
    const sub = await req.json();
    if (!sub || !sub.endpoint || !sub.keys) return json({ error: "bad subscription" }, 400);
    await env.DB.prepare("INSERT INTO subs (endpoint, sub, created, uid) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(endpoint) DO UPDATE SET sub = ?2, uid = ?4")
      .bind(sub.endpoint, JSON.stringify(sub), Date.now(), uid).run();
    return json({ ok: true });
  }
  if (p === "/api/push/unsubscribe" && m === "POST") {
    const { endpoint } = await req.json().catch(() => ({}));
    if (endpoint) await env.DB.prepare("DELETE FROM subs WHERE endpoint = ?1 AND uid = ?2").bind(endpoint, uid).run();
    return json({ ok: true });
  }
  if (p === "/api/push/test" && m === "POST") {
    if (!(await isOn(env, "push"))) return json({ error: "off" }, 503);
    const n = await broadcast(env, uid, { title: "✅ Fuel & Lift", body: "การแจ้งเตือนใช้งานได้แล้ว", url: "/" });
    return json({ ok: true, sent: n });
  }

  return null;
}
