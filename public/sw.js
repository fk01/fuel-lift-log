// Service worker: notifications, and opening the app without a connection.
//
// The app on the phone is one whole set of files (scripts/offline-set.mjs lists them), every file checked against its hash before the set is used.
// When the app is opened, one small question decides for the whole page: is the set here the one on the server? Yes, or no answer → everything
// comes from the set. Another one → everything from the network, and the new set is fetched afterwards. Old and new files are never mixed.
// The page switches it on (public/js/offline.js, feature "offline"): without a set, or switched off, nothing here stands between the page and the network.
// Ways out: feature off → the page has the set deleted · no set.txt on the server → the network is used.
// Never unregister this worker to get rid of a set: that would also end the person's notifications.
const CLIPS = "clips-1", CLIP_MAX = 200, KEEP = "/keep";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

/* ---------- what is on the phone ---------- */
const isId = (x) => /^[0-9a-f]{16}$/.test(x);
// the last set that is whole: its list is written last. Looked up once, then remembered until it changes
let shelf = null;
const current = () => (shelf ||= look().catch((e) => { shelf = null; throw e; }));
async function look() {
  for (const name of (await caches.keys()).filter((k) => k.startsWith("set-")).reverse()) {
    const c = await caches.open(name), l = await c.match("/set.json"); if (l) return { name, id: name.slice(4), c, files: (await l.json()).files };
  }
  return null;
}
const hash = async (buf) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map((x) => x.toString(16).padStart(2, "0")).join("");
// the whole answer within ms, or an error
async function ask(url, ms, o) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), ms);
  try { const r = await fetch(url, { signal: a.signal, ...o }); return { r, buf: r.type === "opaqueredirect" ? null : await r.arrayBuffer() }; } finally { clearTimeout(t); }
}
const store = (c, p, r, buf) => c.put(p, new Response(buf, { headers: { "content-type": r.headers.get("content-type") || "application/octet-stream", "content-length": String(buf.byteLength) } }));

/* ---------- opening ---------- */
let from = null;   // where the page on screen comes from: "set", "net", null = this worker was started after the page
async function openPage(req) {
  const s = await current().catch(() => null); from = "net"; if (!s) return fetch(req);
  let there = "";   // "" = no answer
  try { const { r, buf } = await ask("/set.txt", 3000, { cache: "no-store", redirect: "manual" }); if (r.status < 500) there = r.ok ? new TextDecoder().decode(buf).trim() : "?"; } catch (e) {}   // a redirect (a sign-in page in front of the site) is an answer too
  const page = await s.c.match("/");
  if (page && (!there || there === s.id)) { from = "set"; return page; }
  try { return await fetch(req); } catch (e) { if (!page) throw e; from = "set"; return page; }
}
async function file(req, path) {
  const kept = async () => { const s = await current().catch(() => null); return s && s.c.match(path); };
  if (from === "set") { const r = await kept(); if (r) return part(req, r); }
  try { return await fetch(req); }
  catch (e) { const r = from === "net" && /\.(js|css)$/.test(path) ? null : await kept(); if (r) return part(req, r); throw e; }   // a page from the network never gets code from the set
}
// iPhones ask for a video piece by piece
async function part(req, r) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") || ""); if (!m) return r;
  const b = await r.arrayBuffer(), a = +m[1], z = Math.min(m[2] ? +m[2] : Infinity, b.byteLength - 1), type = r.headers.get("content-type");
  if (a > z) return new Response(null, { status: 416, headers: { "content-range": `bytes */${b.byteLength}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { "content-type": type, "content-length": String(z - a + 1), "content-range": `bytes ${a}-${z}/${b.byteLength}`, "accept-ranges": "bytes" } });
}
async function clip(e, path) {
  const c = await caches.open(CLIPS).catch(() => null), had = c && await c.match(path); if (had) return had;
  const r = await fetch(e.request);
  if (c && r.status === 200 && !r.redirected && await current().catch(() => null)) { const copy = r.clone(); e.waitUntil(c.put(path, copy).then(trim).catch(() => {})); }
  return r;
}
self.addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url), p = u.pathname;
  if (q.method !== "GET" || u.origin !== self.location.origin || p.startsWith("/api/") || ["/sw.js", "/set.txt", "/set.json"].includes(p)) return;
  if (q.mode === "navigate") { if (p === "/") e.respondWith(openPage(q)); return; }
  e.respondWith(p.startsWith("/ex/") ? clip(e, p) : file(q, p));
});

/* ---------- keeping it: the page says when ---------- */
let turn = 0;   // counts "off" and "out": work that was going on when one came stops
// the app as it is on the server now. Files that did not change are taken from the set here
async function takeSet(t) {
  const { r, buf } = await ask("/set.json", 15000, { cache: "no-store", redirect: "error" }); if (!r.ok) return;
  const { id, files } = JSON.parse(new TextDecoder().decode(buf)); if (!isId(id) || !files || !files["/"]) return;
  const cur = await current(); if (cur && cur.id === id) return;
  const name = "set-" + id;
  for (const k of await caches.keys()) if (k.startsWith("set-") && k !== name && !(cur && cur.name === k)) await caches.delete(k);   // begun once, never finished
  const c = await caches.open(name), left = Object.entries(files);
  const one = async ([p, sum]) => {
    if (t !== turn) throw new Error("stopped"); if (await c.match(p)) return;
    const had = cur && cur.files[p] === sum && await cur.c.match(p); if (had) return c.put(p, had);
    const { r, buf } = await ask(p, 60000, { cache: "no-cache", redirect: "error" });
    if (r.status !== 200 || await hash(buf) !== sum) throw new Error("not the file of this set: " + p);
    await store(c, p, r, buf);
  };
  try {
    await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { while (left.length) await one(left.pop()); }));
    if (t !== turn) throw new Error("stopped");
    await c.put("/set.json", new Response(JSON.stringify({ id, files }), { headers: { "content-type": "application/json" } }));
    shelf = null; if (cur) await caches.delete(cur.name);
  } catch (e) { left.length = 0; if (e.name === "QuotaExceededError" || t !== turn) await caches.delete(name); throw e; }   // no connection: the next time goes on from here
}
async function takeClips(t, list) {
  if (!Array.isArray(list)) return;
  const want = [...new Set(list.filter((p) => typeof p === "string" && /^\/ex\/[\w\-/]+\.(gif|webp|png|jpe?g)$/i.test(p)))].slice(0, 150), c = await caches.open(CLIPS);
  await c.put(KEEP, new Response(JSON.stringify(want)));
  for (const p of want) {
    if (t !== turn) break; if (await c.match(p)) continue;
    const { r, buf } = await ask(p, 30000, { redirect: "error" }); if (r.status === 200 && t === turn) await store(c, p, r, buf);
  }
  if (t !== turn) await caches.delete(CLIPS); else await trim();
}
// the oldest go first, never one of the person's own programs
async function trim() {
  const c = await caches.open(CLIPS), k = await c.match(KEEP), want = new Set(k ? await k.json() : []), all = (await c.keys()).map((q) => new URL(q.url).pathname).filter((p) => p !== KEEP);
  let over = all.length - CLIP_MAX; for (const p of all) { if (over <= 0) break; if (!want.has(p)) { await c.delete(p); over--; } }
}
let busy = Promise.resolve();
const DO = {
  on: (d) => { const t = turn; busy = busy.then(async () => { if (t !== turn) return; await takeSet(t); if (await current()) await takeClips(t, d.clips); }).catch(() => {}); return busy; },
  // the feature is closed: everything goes, notifications stay
  off: async () => { turn++; from = null; shelf = null; for (const k of await caches.keys()) if (k.startsWith("set-") || k.startsWith("clips-")) await caches.delete(k); shelf = null; },
  // signed out: which exercises somebody does is theirs. The app itself holds nothing of anybody
  out: async () => { turn++; await caches.delete(CLIPS); },
};
self.addEventListener("message", (e) => { const d = e.data || {}; if (Object.hasOwn(DO, d.offline)) e.waitUntil(DO[d.offline](d)); });

/* ---------- notifications ---------- */
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "WeightGram", body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "WeightGram", {
    body: d.body || "", tag: d.tag, icon: "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if ("focus" in c) { await c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  })());
});
