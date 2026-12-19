// Document store and JSON import (requires login)
// Returns a Response when the route matches, otherwise null.

import { json } from "../utils.js";

export async function docsRoutes(req, env, url, uid) {
  const p = url.pathname, m = req.method;

  if (p === "/api/docs" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT id, value FROM udocs WHERE uid = ?1").bind(uid).all();
    return json(results.map((r) => ({ id: r.id, value: JSON.parse(r.value) })));
  }
  const dm = p.match(/^\/api\/docs\/(.+)$/);
  if (dm) {
    const id = decodeURIComponent(dm[1]);
    if (!/^[\w.\-]{1,80}$/.test(id)) return json({ error: "bad id" }, 400);
    if (m === "PUT") {
      const body = await req.text();
      if (body.length > 900_000) return json({ error: "too large" }, 413);
      let doc = JSON.parse(body), value = body;
      // settings: never let a device with an older copy of the programs / exercise library overwrite a newer one
      if (id === "settings" && doc && typeof doc === "object") {
        const cur = await env.DB.prepare("SELECT value FROM udocs WHERE uid = ?2 AND id = ?1").bind(id, uid).first();
        const old = cur ? JSON.parse(cur.value) : null;
        if (old && (+old.progsRev || 0) > (+doc.progsRev || 0)) {
          doc = { ...doc, progs: old.progs, locs: old.locs, lib: old.lib, progsRev: old.progsRev, scheme: old.scheme ?? doc.scheme };
          value = JSON.stringify(doc);
        }
      }
      // a food day: a meal ticked from Telegram (tgDone) that this device has not loaded yet stays ticked;
      // once the app has it (tgDone carried back), the app's own done / undone wins
      if (/^f-\d{4}-\d\d-\d\d$/.test(id) && doc && typeof doc === "object" && !Array.isArray(doc)) {
        const cur = await env.DB.prepare("SELECT value FROM udocs WHERE uid = ?2 AND id = ?1").bind(id, uid).first();
        let old = null; try { old = cur ? JSON.parse(cur.value) : null; } catch (e) {}
        const seen = doc.tgDone && typeof doc.tgDone === "object" ? doc.tgDone : {};
        const miss = old && old.tgDone && typeof old.tgDone === "object" ? Object.keys(old.tgDone).filter((k) => !(k in seen)) : [];
        if (miss.length) {
          doc = { ...doc, done: { ...(doc.done && typeof doc.done === "object" ? doc.done : {}) }, tgDone: { ...seen } };
          for (const k of miss) { doc.done[k] = true; doc.tgDone[k] = old.tgDone[k]; }
          value = JSON.stringify(doc);
        }
      }
      await env.DB.prepare("INSERT INTO udocs (uid, id, value, updated) VALUES (?4, ?1, ?2, ?3) ON CONFLICT(uid, id) DO UPDATE SET value = ?2, updated = ?3")
        .bind(id, value, Date.now(), uid).run();
      return json({ ok: true });
    }
    if (m === "DELETE") {
      await env.DB.prepare("DELETE FROM udocs WHERE uid = ?2 AND id = ?1").bind(id, uid).run();
      return json({ ok: true });
    }
  }
  if (p === "/api/import" && m === "POST") {
    const data = await req.json();
    const stmts = [];
    const put = (id, v) => stmts.push(env.DB.prepare("INSERT INTO udocs (uid, id, value, updated) VALUES (?4, ?1, ?2, ?3) ON CONFLICT(uid, id) DO UPDATE SET value = ?2, updated = ?3").bind(id, JSON.stringify(v), Date.now(), uid));
    for (const [date, v] of Object.entries(data.food || {})) if (/^\d{4}-\d\d-\d\d$/.test(date)) put("f-" + date, { date, ...v });
    for (const l of data.gymLogs || []) put(`g-${l.date}-${l.prog}`, l);
    if (data.programs || data.restSettings) put("settings", { restCfg: data.restSettings || {}, draft: {}, progs: data.programs, lib: data.exerciseLibrary, unit: data.displayUnit || "kg", scheme: 3 });
    if (stmts.length) await env.DB.batch(stmts);
    return json({ ok: true, imported: stmts.length });
  }

  return null;
}
