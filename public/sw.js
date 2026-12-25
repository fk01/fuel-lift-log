// Service worker: notifications, and opening the app without a connection.
//
// The app on the phone is one whole set of files (scripts/offline-set.mjs lists them), every file checked against its hash before the set is used.
// When the app is opened, one small question decides for the whole page: is the set here the one on the server? Yes, or no answer → everything
// comes from the set. Another one → everything from the network, and the new set is fetched afterwards. Old and new files are never mixed.
// The page switches it on (public/js/offline.js, feature "offline"): without a set, or switched off, nothing here stands between the page and the network.
// Ways out: feature off → the page has the set deleted · no set.txt on the server → the network is used.
// Never unregister this worker to get rid of a set: that would also end the person's notifications.
// A clip keeps its name for ever: a better one gets a new file name, else phones that have it go on showing the old one.
const CLIPS = "clips-1", CLIP_MAX = 200, KEEP = "/keep", OPEN = "open-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

/* ---------- what is on the phone ---------- */
const isId = (x) => /^[0-9a-f]{16}$/.test(x);
// the newest set that is whole: its list is written last. Looked up once, then remembered until it changes
let shelf = null;
const current = () => (shelf ||= look().catch((e) => { shelf = null; throw e; }));
async function look() {
  let best = null;
  for (const name of (await caches.keys()).filter((k) => k.startsWith("set-"))) {
    const c = await caches.open(name), l = await c.match("/set.json"); if (!l) continue;
    const { files, at } = await l.json(); if (!best || (at || 0) > best.at) best = { name, id: name.slice(4), c, files, at: at || 0 };
  }
  return best;
}
// a file of a set. The phone cannot read it → as if it was not here
const here = async (s, path) => { try { return s && await s.c.match(path); } catch (e) { shelf = null; } };
const hash = async (buf) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map((x) => x.toString(16).padStart(2, "0")).join("");
// the whole answer within ms, or an error
async function ask(url, ms, o) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), ms);
  try { const r = await fetch(url, { signal: a.signal, ...o }); return { r, buf: r.type === "opaqueredirect" ? null : await r.arrayBuffer() }; } finally { clearTimeout(t); }
}
const store = (c, p, r, buf) => c.put(p, new Response(buf, { headers: { "content-type": r.headers.get("content-type") || "application/octet-stream", "content-length": String(buf.byteLength) } }));

/* ---------- opening ---------- */
// where each open page comes from: the id of its set, or "net". Kept in a cache too, because the phone stops this worker whenever it likes.
// "*" = for browsers that do not say which page a navigation makes
const pages = new Map(), opening = new Set();   // opening = pages from the network that are not complete yet, as far as this worker saw them
const starting = new Map();   // pages on their way: the browser does not list them yet, but the set they come from must stay
let rescue = 0;   // a page from the network could not get its code: the next opening takes the set, without asking
async function mark(id, where) {
  pages.set(id, where); const c = await caches.open(OPEN); await c.put("/" + encodeURIComponent(id), new Response(where));
  for (const q of await c.keys()) { const k = decodeURIComponent(new URL(q.url).pathname.slice(1)); if (k !== "*" && k !== id && !starting.has(k) && !(await self.clients.get(k))) { await c.delete(q); pages.delete(k); opening.delete(k); } }
}
async function whence(id) {
  for (const k of [id, "*"]) { if (pages.has(k)) return pages.get(k); const r = await caches.match("/" + encodeURIComponent(k), { cacheName: OPEN }).catch(() => null); if (r) { const w = await r.text(); pages.set(k, w); return w; } }
  return null;
}
// the network's answer, whole, or an error when it takes longer than ms or the server is failing. A redirect (a sign-in page in front of the site) is an answer too
const failing = (r) => r.status >= 500 || r.status === 429 || r.status === 408;
async function net(req, ms) {
  const a = new AbortController(), t = setTimeout(() => a.abort(), ms);
  try { const r = await fetch(req, { signal: a.signal, referrer: req.referrer }); if (failing(r)) throw new TypeError("server: " + r.status); if (r.type !== "opaqueredirect" && r.body) await r.clone().arrayBuffer(); return r; } finally { clearTimeout(t); }
}
async function openPage(e) {
  const req = e.request, s = await current().catch(() => null), page = await here(s, "/"); if (!page) return fetch(req);
  const k = e.resultingClientId || "*"; pages.set(k, s.id); starting.set(k, Date.now());
  const is = (where) => { pages.set(k, where); if (where === "net") opening.add(k); else opening.delete(k); e.waitUntil(mark(k, where).catch(() => {})); };
  const forced = Date.now() - rescue < 15000; rescue = 0;
  let there = "";   // "" = no answer
  if (!forced) try { const { r, buf } = await ask("/set.txt", 3000, { cache: "no-store", redirect: "manual" }); if (!failing(r)) there = r.ok ? new TextDecoder().decode(buf).trim() : "?"; } catch (x) {}
  if (!there || there === s.id) { is(s.id); return page; }
  try { const r = await net(req, 6000); is("net"); return r; } catch (x) { is(s.id); return page; }
}
async function file(e, path) {
  starting.delete(e.clientId); starting.delete("*");
  const req = e.request, w = await whence(e.clientId), code = /\.(js|css)$/.test(path);
  if (w && w !== "net") { const r = await caches.match(path, { cacheName: "set-" + w }).catch(() => null); if (r) return part(req, r); return fetch(req); }   // only ever from its own set
  const s = await current().catch(() => null), id = e.clientId, opens = opening.has(id) || opening.has("*"), had = await here(s, path); if (!had || (code && w === "net" && !opens)) return fetch(req);
  try { return await net(req, 10000); }
  catch (x) {
    if (!(code && w === "net")) return part(req, had);
    // code of the set never goes into a page of a newer version. Still opening → open it again, all of it from the set
    if (!rescue && (opening.has(id) || opening.has("*"))) {
      rescue = Date.now(); opening.delete(id); opening.delete("*"); const c = await self.clients.get(id);
      if (c) { const u = new URL(c.url); u.searchParams.set("again", "1"); e.waitUntil(c.navigate(u.href).catch(() => {})); }   // another address, else one with a # only jumps inside the broken page (offline.js takes it off again)
    }
    throw x;
  }
}
// iPhones ask for a video piece by piece
async function part(req, r) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") || ""); if (!m) return r;
  const b = await r.arrayBuffer(), a = +m[1], z = Math.min(m[2] ? +m[2] : Infinity, b.byteLength - 1), type = r.headers.get("content-type");
  if (a > z) return new Response(null, { status: 416, headers: { "content-range": `bytes */${b.byteLength}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { "content-type": type, "content-length": String(z - a + 1), "content-range": `bytes ${a}-${z}/${b.byteLength}`, "accept-ranges": "bytes" } });
}
async function clip(e, path) {
  if (!await current().catch(() => null)) return fetch(e.request);
  const c = await caches.open(CLIPS).catch(() => null), had = c && await c.match(path).catch(() => null); if (had) return had;
  const r = await fetch(e.request);
  if (c && r.status === 200 && !r.redirected) { const copy = r.clone(); e.waitUntil(c.put(path, copy).then(trim).catch(() => {})); }
  return r;
}
self.addEventListener("fetch", (e) => {
  const q = e.request, u = new URL(q.url), p = u.pathname;
  if (q.method !== "GET" || u.origin !== self.location.origin || p.startsWith("/api/") || ["/sw.js", "/set.txt", "/set.json"].includes(p)) return;
  if (q.mode === "navigate") { if (p === "/") e.respondWith(openPage(e)); return; }
  e.respondWith(p.startsWith("/ex/") ? clip(e, p) : file(e, p));
});

/* ---------- keeping it: the page says when ---------- */
let turn = 0;   // counts "off" and "out": work that was going on when one came stops
// the app as it is on the server now. Files that did not change are taken from the set here
async function takeSet(t) {
  const { r, buf } = await ask("/set.json", 15000, { cache: "no-store", redirect: "error" }); if (!r.ok) return;
  const { id, files } = JSON.parse(new TextDecoder().decode(buf)); if (!isId(id) || !files || !files["/"]) return;
  const cur = await current(), name = "set-" + id; await sweep(name); if (cur && cur.id === id) return;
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
    await c.put("/set.json", new Response(JSON.stringify({ id, files, at: Math.max(Date.now(), cur ? cur.at + 1 : 0) }), { headers: { "content-type": "application/json" } }));
    shelf = null; await sweep(name);
  } catch (e) { left.length = 0; if (e.name === "QuotaExceededError" || t !== turn) await caches.delete(name); throw e; }   // no connection: the next time goes on from here
}
// sets that were begun and never finished, and older ones, except one that an open page still lives on
async function sweep(name) {
  const cur = await current(), used = new Set(); for (const c of await self.clients.matchAll({ type: "window" })) used.add("set-" + await whence(c.id));
  for (const [k, at] of starting) if (Date.now() - at < 10000) used.add("set-" + pages.get(k)); else starting.delete(k);
  for (const k of await caches.keys()) if (k.startsWith("set-") && k !== name && !(cur && cur.name === k) && !used.has(k)) await caches.delete(k);
}
async function takeClips(t, list) {
  if (!Array.isArray(list)) return;
  const want = [...new Set(list.filter((p) => typeof p === "string" && /^\/ex\/[\w\-/]+\.(gif|webp|png|jpe?g)$/i.test(p)))].slice(0, 150), c = await caches.open(CLIPS);
  await c.put(KEEP, new Response(JSON.stringify(want)));
  let bad = 0;
  for (const p of want) {
    if (t !== turn || bad > 2) break; if (await c.match(p)) continue;
    try { const { r, buf } = await ask(p, 30000, { redirect: "error" }); if (r.status === 200 && t === turn) await store(c, p, r, buf); } catch (e) { bad++; }   // one bad clip does not stop the others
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
  // the page has everything it needs to run
  up: (d, id) => { opening.delete(id); opening.delete("*"); },
  // the feature is closed: everything goes, notifications stay
  off: async () => { turn++; pages.clear(); shelf = null; for (const k of await caches.keys()) if (/^(set|clips|open)-/.test(k)) await caches.delete(k); shelf = null; },
  // signed out: which exercises somebody does is theirs. The app itself holds nothing of anybody
  out: async () => { turn++; await caches.delete(CLIPS); },
};
self.addEventListener("message", (e) => { const d = e.data || {}; if (Object.hasOwn(DO, d.offline)) e.waitUntil(DO[d.offline](d, e.source && e.source.id)); });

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
