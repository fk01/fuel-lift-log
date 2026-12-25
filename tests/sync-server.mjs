// Test server for the sync tests: serves public/ and runs the REAL document routes (src/routes/docs.js) and the real
// Telegram tick (src/telegram.js) on an in-memory SQLite that speaks D1's little API. Signing in is a cookie `who=<uid>`.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { docsRoutes } from "../src/routes/docs.js";
import { markEaten } from "../src/telegram.js";

export function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE udocs (uid TEXT NOT NULL, id TEXT NOT NULL, value TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (uid, id))");
  const stmt = (sql, args = []) => {
    // D1 binds ?1, ?2 … by position
    const named = () => Object.fromEntries(args.map((v, i) => ["?" + (i + 1), v]).filter(([k]) => new RegExp("\\" + k + "(?!\\d)").test(sql)));
    return {
      bind: (...a) => stmt(sql, a),
      async all() { return { results: db.prepare(sql).all(named()).map((r) => ({ ...r })) }; },
      async first() { const r = db.prepare(sql).get(named()); return r ? { ...r } : null; },
      async run() { const s = db.prepare(sql); if (/RETURNING/i.test(sql)) { const r = s.all(named()); return { results: r, meta: { changes: r.length } }; } return { meta: { changes: Number(s.run(named()).changes) } }; },
    };
  };
  return { prepare: (sql) => stmt(sql), batch: async (l) => { const o = []; for (const s of l) o.push(await s.run()); return o; }, raw: db };
}

const types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json", woff2: "font/woff2", gif: "image/gif", mp4: "video/mp4", txt: "text/plain" };
export async function startServer(root = path.resolve("public")) {
  const env = { DB: d1() }, st = { log: [], files: [], hook: null, env };
  const srv = http.createServer(async (q, r) => {
    if (st.down) return q.socket.destroy();   // no connection
    const url = new URL(q.url, "http://x"), who = (/(?:^|; )who=(\w+)/.exec(q.headers.cookie || "") || [])[1] || null;
    const send = (s, b, h = {}) => { r.writeHead(s, { "content-type": "application/json", ...h }); r.end(typeof b === "string" ? b : JSON.stringify(b)); };
    if (url.pathname.startsWith("/api/")) {
      const chunks = []; for await (const c of q) chunks.push(c);
      const body = Buffer.concat(chunks);
      st.log.push(`${q.method} ${url.pathname}`);
      if (st.hook) { const h = await st.hook(q, url, body); if (h === "drop") return q.socket.destroy(); if (h) return send(h.status, h.body || {}); }
      if (url.pathname === "/api/auth/status") return send(200, { me: who ? { id: who, name: who, email: who + "@ex.com", password: true } : null, legacy: false, docs: 0, features: st.features, ...(st.extra || {}) });
      if (url.pathname === "/api/logout") return send(200, { ok: true }, { "set-cookie": "who=; Max-Age=0; Path=/" });
      if (!who) return send(401, { error: "unauthorized" });
      const req = new Request("http://x" + q.url, { method: q.method, headers: q.headers, ...(body.length ? { body } : {}) });
      const res = await docsRoutes(req, env, url, who);
      if (!res) return send(200, {});
      const text = await res.text();
      if (st.after) { const h = await st.after(q, url); if (h === "drop") return q.socket.destroy(); if (h) return send(h.status, {}); }   // stored, but the answer does not arrive
      return send(res.status, text);
    }
    st.files.push(url.pathname); if (st.file) { const h = await st.file(q, url); if (h === "drop") return q.socket.destroy(); if (h) { r.writeHead(h.status, h.headers || {}); return r.end(h.body || ""); } }
    if (st.page) await new Promise((d) => setTimeout(d, st.page));   // a slow page: what still runs in the old one?
    const f = path.join(root, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html", "cache-control": "no-cache" }); r.end(d); });
  });
  await new Promise((res) => srv.listen(0, "127.0.0.1", res));
  const doc = (uid, id) => { const r = env.DB.raw.prepare("SELECT value FROM udocs WHERE uid=? AND id=?").get(uid, id); return r ? JSON.parse(r.value) : null; };
  let tick = 1000;
  const seed = (uid, id, v) => env.DB.raw.prepare("INSERT OR REPLACE INTO udocs VALUES (?,?,?,?)").run(uid, id, JSON.stringify(v), ++tick);
  return Object.assign(st, { url: `http://127.0.0.1:${srv.address().port}`, doc, seed, eat: (uid, date, id) => markEaten(env, uid, date, id), close: () => srv.close() });
}
