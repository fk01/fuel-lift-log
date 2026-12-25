// Document store and JSON import (requires login)
// Every stored document has a version: `updated`, which only ever goes up. A page that sends the version its change was made
// from (header x-base; 0 = "there is no such document yet") is refused with 409 and the current copy when somebody else saved
// in between, so nothing is overwritten unseen. A page that sends no version (open since before this existed) saves as it always did.
// A deleted workout leaves a trace, the row x-<id> (value 1, updated = when): a phone that still has the workout as it was then takes it
// away too, instead of sending it again. A live document always wins over a trace. Pages and Workers from before this skip such rows.
// Returns a Response when the route matches, otherwise null.

import { json } from "../utils.js";

export async function docsRoutes(req, env, url, uid) {
  const p = url.pathname, m = req.method;

  // the page says whose data it holds: a page of another account left open must not mix the two
  const whose = req.headers.get("x-uid");
  if (whose && whose !== uid && p.startsWith("/api/docs")) return json({ error: "other account" }, 403);
  if (p === "/api/docs" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT id, value, updated FROM udocs WHERE uid = ?1").bind(uid).all();
    return json(results.map((r) => ({ id: r.id, value: JSON.parse(r.value), updated: r.updated })));
  }
  const dm = p.match(/^\/api\/docs\/(.+)$/);
  if (dm) {
    const id = decodeURIComponent(dm[1]);
    if (!/^[\w.\-]{1,80}$/.test(id) || id.startsWith("x-")) return json({ error: "bad id" }, 400);
    const hb = req.headers.get("x-base"), base = hb !== null && /^\d{1,16}$/.test(hb) ? +hb : null;
    if (hb !== null && base === null) return json({ error: "bad version" }, 400);
    const stale = async () => {
      const cur = await env.DB.prepare("SELECT value, updated FROM udocs WHERE uid = ?2 AND id = ?1").bind(id, uid).first();
      return json(cur ? { error: "changed", value: JSON.parse(cur.value), updated: cur.updated } : { error: "changed", gone: true }, 409);
    };
    if (m === "PUT") {
      const body = await req.text();
      if (body.length > 900_000) return json({ error: "too large" }, 413);
      let doc = JSON.parse(body), value = body;
      if (base !== null) {
        const r = base === 0
          ? await env.DB.prepare("INSERT INTO udocs (uid, id, value, updated) VALUES (?4, ?1, ?2, ?3) ON CONFLICT(uid, id) DO NOTHING RETURNING updated").bind(id, value, Date.now(), uid).first()
          : await env.DB.prepare("UPDATE udocs SET value = ?2, updated = MAX(?3, updated + 1) WHERE uid = ?4 AND id = ?1 AND updated = ?5 RETURNING updated").bind(id, value, Date.now(), uid, base).first();
        return r ? json({ ok: true, updated: r.updated }) : stale();
      }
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
      await env.DB.prepare("INSERT INTO udocs (uid, id, value, updated) VALUES (?4, ?1, ?2, ?3) ON CONFLICT(uid, id) DO UPDATE SET value = ?2, updated = MAX(?3, udocs.updated + 1)")
        .bind(id, value, Date.now(), uid).run();
      return json({ ok: true });
    }
    if (m === "DELETE") {
      if (base !== null) {
        const now = Date.now(), del = env.DB.prepare("DELETE FROM udocs WHERE uid = ?2 AND id = ?1 AND updated = ?3 RETURNING id").bind(id, uid, base);
        // the trace first, from the very row the delete is about: both or neither (a batch is one transaction). A phone away for more than 400 days sends its copy again
        const res = id.startsWith("g-") ? await env.DB.batch([
          env.DB.prepare("INSERT INTO udocs (uid, id, value, updated) SELECT uid, 'x-' || id, '1', MAX(?4, updated + 1) FROM udocs WHERE uid = ?2 AND id = ?1 AND updated = ?3 ON CONFLICT(uid, id) DO UPDATE SET updated = MAX(excluded.updated, udocs.updated + 1)").bind(id, uid, base, now),
          env.DB.prepare("DELETE FROM udocs WHERE uid = ?1 AND id LIKE 'x-g-%' AND updated < ?2").bind(uid, now - 400 * 864e5), del]) : [await del.run()];
        if (res[res.length - 1].results.length) return json({ ok: true });
        const still = await env.DB.prepare("SELECT 1 FROM udocs WHERE uid = ?2 AND id = ?1").bind(id, uid).first();
        return still ? stale() : json({ ok: true });   // already gone is what was asked for
      }
      await env.DB.prepare("DELETE FROM udocs WHERE uid = ?2 AND id = ?1").bind(id, uid).run();
      return json({ ok: true });
    }
  }
  if (p === "/api/import" && m === "POST") {
    const data = await req.json();
    const stmts = [];
    const put = (id, v) => stmts.push(env.DB.prepare("INSERT INTO udocs (uid, id, value, updated) VALUES (?4, ?1, ?2, ?3) ON CONFLICT(uid, id) DO UPDATE SET value = ?2, updated = MAX(?3, udocs.updated + 1)").bind(id, JSON.stringify(v), Date.now(), uid));
    for (const [date, v] of Object.entries(data.food || {})) if (/^\d{4}-\d\d-\d\d$/.test(date)) put("f-" + date, { date, ...v });
    for (const l of data.gymLogs || []) put(`g-${l.date}-${l.prog}`, l);
    if (data.programs || data.restSettings) put("settings", { restCfg: data.restSettings || {}, draft: {}, progs: data.programs, lib: data.exerciseLibrary, unit: data.displayUnit || "kg", scheme: 3 });
    if (stmts.length) await env.DB.batch(stmts);
    return json({ ok: true, imported: stmts.length });
  }

  return null;
}
