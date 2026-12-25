// What the owner's page may read and change in people's data (used by src/routes/admin.js).
// Reading: how far each new person got, and one person's recent entries. Changing: one listed field at a time, never a whole document,
// so a phone that is not up to date merges it like a change made on another phone (public/js/sync-merge.js).

import "../public/js/meals-def.js";   // sets globalThis.MEALS_DEF
import { TZ_HOURS } from "./config.js";
import { isOn } from "./switches.js";

const DAY = 864e5;
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v : []);
const parse = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const text = (v, n = 80) => String(v == null ? "" : v).slice(0, n);
const numOr0 = (v) => (Number.isFinite(+v) ? +v : 0);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s);
const dayStart = (date) => Date.parse(date + "T00:00:00Z") - TZ_HOURS * 3600e3;   // midnight in Bangkok

/* ---------- how far people got ---------- */
// 0 signed up · 1 plan set · 2 pressed start · 3 first set logged · 4 finished once (a cardio entry counts too). A later step implies the earlier ones
export function stepOf(settings, draft, days) {
  const d = obj(draft), rows = Object.values(obj(d.ex)).flatMap(arr);
  if (days.finished || days.cardio) return 4;
  if (rows.some((r) => r && (r.ok || arr(obj(r.live).R).length)) || Object.keys(obj(d.off)).length) return 3;
  if (!d.fromHist && (d.started || d.t0)) return 2;
  return settings ? 1 : 0;
}
export async function overview(env, owner, now = Date.now()) {
  const db = env.DB, test = env.TEST_SITE === "1";   // a password opens an account on the test site only (src/routes/session.js)
  const [users, docs, ses, tg] = await Promise.all([
    db.prepare("SELECT id, name, email, created, pw IS NOT NULL AS pw, gsub IS NOT NULL AS g FROM users ORDER BY created DESC").all(),
    // only what the steps need: a broken document counts as empty
    db.prepare(`SELECT uid, id, CASE WHEN NOT json_valid(value) THEN NULL
      WHEN id = 'settings' THEN json_object('p', json_type(value, '$.profile') = 'object', 'n', json_extract(value, '$.profile.name'), 'd', CASE json_type(value, '$.draft') WHEN 'object' THEN json(json_extract(value, '$.draft')) END)
      WHEN id LIKE 'g-%' THEN json_type(value, '$.ex') = 'object' AND json_extract(value, '$.ex') <> '{}'
      WHEN id LIKE 'f-%' THEN COALESCE(json_extract(value, '$.tags.run'), 0) <> 0 OR COALESCE(json_extract(value, '$.tags.bad'), 0) <> 0 OR COALESCE(json_extract(value, '$.tags.cx'), '{}') <> '{}'
      END AS v FROM udocs WHERE id = 'settings' OR id LIKE 'g-%' OR id LIKE 'f-%'`).all(),
    db.prepare("SELECT uid, MAX(MAX(last, created)) AS t FROM sessions GROUP BY uid").all(),
    db.prepare("SELECT uid FROM tg").all(),
  ]);
  const by = new Map(users.results.map((u) => [u.id, { set: false, draft: null, finished: false, cardio: false, last: 0 }]));
  for (const r of docs.results) {
    const x = by.get(r.uid); if (!x) continue;
    if (r.id === "settings") { const v = parse(r.v); if (v) { x.set = !!v.p; x.draft = v.d; x.name = v.n; } continue; }
    const date = r.id.slice(2, 12); if (isDate(date)) { const t = dayStart(date); if (t <= now) x.last = Math.max(x.last, t); }
    if (r.v) x[r.id[0] === "g" ? "finished" : "cardio"] = true;
  }
  const seen = new Map(ses.results.map((r) => [r.uid, r.t])), way = new Set(tg.results.map((r) => r.uid));
  return users.results.map((u) => {
    const x = by.get(u.id), last = Math.max(u.created, seen.get(u.id) || 0, x.last);
    return { id: u.id, name: shownName(u.name, x.name), email: u.email || "", created: u.created, login: !!(u.g || way.has(u.id) || (test && u.pw)), owner: u.id === owner,
      step: stepOf(x.set, x.draft, x), back: now - u.created < 3 * DAY ? null : last >= u.created + 3 * DAY, seen: last };
  });
}

/* ---------- one person ---------- */
// the name stands in two places: the account, and the profile in the settings. The profile's is shown when they differ: it goes
// through the phone's queue and arrives in the end, the account's is sent once. (For a moment after an online rename the account's can be the newer one)
const shownName = (account, profile) => (typeof profile === "string" && profile.trim() ? profile : account || "");
const profileOf = (v) => (v && v.profile && typeof v.profile === "object" && !Array.isArray(v.profile) ? v.profile : null);
export const LIMIT = { workouts: 30, body: 30, food: 14, edits: 30 };
const nameOf = (id, log, st) => { const n = obj(log.names)[id]; if (n) return n; for (const p of Object.values(obj(st.progs))) { const e = arr(obj(p).ex).find((x) => x && x.id === id); if (e) return e.n; } const x = arr(st.lib).find((q) => q && q.id === id); return (x && x.n) || id; };
const val = (v) => (v == null || v === "" || !Number.isFinite(+v) ? null : +v);
export async function person(env, uid) {
  const u = await env.DB.prepare("SELECT id, name, email FROM users WHERE id = ?1").bind(uid).first(); if (!u) return null;
  const latest = (p, n) => env.DB.prepare(`SELECT id, value FROM udocs WHERE uid = ?1 AND id LIKE '${p}-%' ORDER BY id DESC LIMIT ${n + 1}`).bind(uid).all();
  const [st0, g, f, ed] = await Promise.all([env.DB.prepare("SELECT id, value FROM udocs WHERE uid = ?1 AND id IN ('settings', 'body')").bind(uid).all(), latest("g", LIMIT.workouts), latest("f", LIMIT.food),
    env.DB.prepare("SELECT id, what, doc, changes, at, undone FROM admin_edits WHERE uid = ?1 ORDER BY at DESC, rowid DESC LIMIT ?2").bind(uid, LIMIT.edits).all()]);
  const doc = (id) => obj(parse((st0.results.find((r) => r.id === id) || {}).value || "null")), st = doc("settings"), mp = st.mealplan && typeof st.mealplan === "object" ? st.mealplan : null;
  const plan = arr(mp && mp.meals).length ? mp.meals : globalThis.MEALS_DEF, list = arr(doc("body").list).filter((b) => b && isDate(b.d) && val(b.kg) !== null).sort((a, b) => (a.d < b.d ? 1 : -1));
  const day = (r) => { const v = obj(parse(r.value)), done = obj(v.done); return { id: r.id, date: r.id.slice(2), meals: plan.filter((m) => m && typeof m.id === "string").map((m) => ({ id: m.id, name: text(m.name, 40), done: !!(own(done, m.id) && done[m.id]) })),
    log: arr(v.log).filter((x) => x && x.id != null).map((x) => ({ id: String(x.id), n: text(x.n, 60) + (x.q != null && +x.q !== 1 ? ` ×${+x.q || 0}` : ""), k: val(x.k), p: val(x.p) })) }; };
  // which corrections still stand: every document they are in, read once
  const ids = [...new Set(ed.results.filter((e) => !e.undone).map((e) => (e.doc === "name" ? "settings" : e.doc)))], now = new Map();
  if (ids.length) for (const x of (await env.DB.prepare("SELECT id, value FROM udocs WHERE uid = ?1 AND id IN (SELECT value FROM json_each(?2))").bind(uid, JSON.stringify(ids)).all()).results) now.set(x.id, x.value);
  now.set("name", now.get("settings"));
  const edits = [];
  for (const e of ed.results) { const ch = arr(parse(e.changes)); edits.push({ id: e.id, what: e.what, changes: ch.map((c) => ({ from: c.from, to: c.to })), at: e.at, undone: !!e.undone, live: !e.undone && !!back(e.doc, ch, u.name, now.get(e.doc)) }); }
  return { id: u.id, name: shownName(u.name, (profileOf(st) || {}).name), email: u.email || "", targets: mp ? { k: val(mp.k), p: val(mp.p), min: kcalFloor(st, await isOn(env, "safe")) } : null,
    body: list.slice(0, LIMIT.body).map((b) => ({ d: b.d, kg: +b.kg })),
    workouts: g.results.slice(0, LIMIT.workouts).map((r) => { const v = obj(parse(r.value)); return { id: r.id, date: isDate(v.date) ? v.date : r.id.slice(2, 12), name: text(v.pn || (obj(st.progs)[v.prog] || {}).name || v.prog, 60),
      ex: Object.entries(obj(v.ex)).filter(([, s]) => Array.isArray(s)).map(([id, s]) => ({ id, n: text(nameOf(id, v, st), 80), sets: s.map((x) => ({ kg: val(obj(x).kg), reps: val(obj(x).reps) })) })) }; }),
    food: f.results.filter((r) => isDate(r.id.slice(2))).slice(0, LIMIT.food).map(day), edits,
    more: { workouts: g.results.length > LIMIT.workouts, body: list.length > LIMIT.body, food: f.results.length > LIMIT.food } };
}

/* ---------- one field ---------- */
const between = (min, max, int) => (v) => typeof v === "number" && v >= min && v <= max && (!int || Number.isInteger(v));
const canon = (v) => (Array.isArray(v) ? "[" + v.map(canon).join() + "]" : v && typeof v === "object" ? "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ":" + canon(v[k])).join() + "}" : v === undefined ? "null" : JSON.stringify(v));
export const same = (a, b) => canon(a) === canon(b);
const like = (old, to) => (typeof old === "string" && old !== "" ? String(to) : to);   // a number the app keeps as text stays text
// finds the place a path means: { get, set(v), cur (what the page shows), ok(to), put(to) → the new stored value } or null.
// Only these places exist. Everything else in a document (running workout, programs, dates, ids) cannot be reached from here
// the lowest daily kcal somebody can be given, the same rule as in the app (kcalMin, public/js/limits.js, switch "safe")
export const kcalFloor = (st, safe) => { const p = obj(st.profile); return !safe || (+p.age > 0 && +p.age < 18) ? 0 : p.sex === "m" ? 1500 : 1200; };
export function place(id, root, path, safe) {
  if (!Array.isArray(path) || path.length > 5) return null;
  const at = (o, k) => ({ get: () => (own(o, k) ? o[k] : undefined), set: (v) => { if (v === undefined) delete o[k]; else o[k] = v; } });
  const [a, b, c, d] = path;
  if (id === "settings" && path.length === 2 && a === "mealplan" && (b === "k" || b === "p") && root.mealplan && typeof root.mealplan === "object") {
    const mp = root.mealplan, x = at(mp, b);
    return { get: x.get, cur: () => val(x.get()), ok: between(b === "k" ? kcalFloor(root, safe) : 0, b === "k" ? 10000 : 1000, true), put: (to) => like(x.get(), to),
      set: (v) => { x.set(v); const s = arr(mp.saved).find((q) => q && q.id === mp.cur); if (s) { if (v === undefined) delete s[b]; else s[b] = v; } } };   // the plan in use is kept twice
  }
  if (id === "body" && path.length === 3 && a === "list" && c === "kg") { const r = arr(root.list).find((x) => x && x.d === b); if (!r) return null; const x = at(r, "kg"); return { ...x, cur: () => val(x.get()), ok: between(20, 400), put: (to) => like(x.get(), to) }; }
  if (/^g-/.test(id) && path.length === 4 && a === "ex" && (d === "kg" || d === "reps") && Number.isInteger(c)) {
    const ex = obj(root.ex), s = typeof b === "string" && own(ex, b) && Array.isArray(ex[b]) ? ex[b] : null; if (!s || !s[c] || typeof s[c] !== "object") return null;
    // the whole set is kept and put back: rounds inside a set (rest-pause, Myo-Reps) no longer add up once its total is changed, so they go
    return { get: () => s[c], set: (v) => { s[c] = v; }, cur: () => val(s[c][d]), ok: d === "kg" ? between(0, 1000) : between(0, 999, true),
      put: (to) => { const n = { ...s[c], [d]: like(s[c][d], to) }; delete n.miniKg; if (d === "reps") { delete n.mini; delete n.myo; } return n; } };
  }
  if (/^f-\d{4}-\d\d-\d\d$/.test(id)) {
    if (path.length === 2 && a === "done" && typeof b === "string" && /^[\w-]{1,20}$/.test(b) && !(b in {})) { if (!root.done || typeof root.done !== "object") root.done = {}; const x = at(root.done, b); return { ...x, cur: () => !!x.get(), ok: (v) => typeof v === "boolean", put: (to) => to }; }
    if (path.length === 3 && a === "log" && (c === "k" || c === "p")) { const r = arr(root.log).find((x) => x && String(x.id) === b); if (!r) return null; const x = at(r, c); return { ...x, cur: () => val(x.get()), ok: between(0, c === "k" ? 10000 : 1000), put: (to) => like(x.get(), to) }; }
  }
  return null;
}
const readDoc = async (env, uid, id) => { const r = await env.DB.prepare("SELECT value, updated FROM udocs WHERE uid = ?1 AND id = ?2").bind(uid, id).first(); if (!r) return null; const v = parse(r.value); return v && typeof v === "object" && !Array.isArray(v) ? { v, updated: r.updated } : null; };
// write one document and the log together, or neither: the log goes in only when this very save won
async function write(env, uid, id, cur, log) {
  const { _s, ...v } = cur.v, at = Math.max(Date.now(), cur.updated + 1), j = JSON.stringify(v);   // _s marks a phone's own save (sync.js): this one is not
  const r = await env.DB.batch([env.DB.prepare("UPDATE udocs SET value = ?3, updated = ?4 WHERE uid = ?1 AND id = ?2 AND updated = ?5").bind(uid, id, j, at, cur.updated),
    ...log("EXISTS (SELECT 1 FROM udocs WHERE uid = ?1 AND id = ?2 AND updated = ?3 AND value = ?4)", [uid, id, at, j])]);
  return !!(r[0].meta && r[0].meta.changes);
}
const newId = () => "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const logInsert = (env, uid, what, doc, ch, id = newId()) => (cond, args) => { const n = args.length; return [env.DB.prepare(`INSERT INTO admin_edits (id, uid, what, doc, changes, at) SELECT ?${n + 1}, ?1, ?${n + 2}, ?${n + 3}, ?${n + 4}, ?${n + 5} WHERE ${cond}`).bind(...args, id, text(what, 80), doc, JSON.stringify(ch), Date.now())]; };
const logUndone = (env, eid) => (cond, args) => [env.DB.prepare(`UPDATE admin_edits SET undone = ?${args.length + 1} WHERE id = ?${args.length + 2} AND ${cond}`).bind(...args, Date.now(), eid)];

const goodName = (v) => typeof v === "string" && !!v.trim() && v.length <= 60;
// both names change together, or neither. log(cond, args) is the row that says so: written first, only while both still are what was
// read, and the two saves happen only when it was. won = what that row looks like afterwards
async function rename(env, uid, was, set, log, won) {
  const cur = was.settings, pr = cur && profileOf(cur.v), q = [log(`EXISTS (SELECT 1 FROM users WHERE id = ?1 AND name IS ?2) AND COALESCE((SELECT updated FROM udocs WHERE uid = ?1 AND id = 'settings'), 0) = ?3`, [uid, was.name, cur ? cur.updated : 0])];
  q.push(env.DB.prepare(`UPDATE users SET name = ?2 WHERE id = ?1 AND name IS ?3 AND ${won.sql(4)}`).bind(uid, set.account, was.name, ...won.args));
  if (pr) { if (set.profile === undefined) delete pr.name; else pr.name = set.profile; const { _s, ...v } = cur.v; q.push(env.DB.prepare(`UPDATE udocs SET value = ?2, updated = MAX(?3, updated + 1) WHERE uid = ?1 AND id = 'settings' AND updated = ?4 AND ${won.sql(5)}`).bind(uid, JSON.stringify(v), Date.now(), cur.updated, ...won.args)); }
  const r = await env.DB.batch(q); return !!(r[0].meta && r[0].meta.changes);
}
const names = async (env, uid) => { const u = await env.DB.prepare("SELECT name FROM users WHERE id = ?1").bind(uid).first(); if (!u) return null; const r = await env.DB.prepare("SELECT value, updated FROM udocs WHERE uid = ?1 AND id = 'settings'").bind(uid).first();
  const settings = r && { v: obj(parse(r.value)), updated: r.updated };   // settings that cannot be read hold no name, and are left alone
  return { name: u.name, settings, profile: settings && (profileOf(settings.v) || {}).name }; };

// → "ok" | "gone" (no such place) | "bad" (value not allowed) | "changed" (not what the page showed any more)
export async function edit(env, uid, { what, doc, changes }) {
  if (typeof doc !== "string" || !Array.isArray(changes) || !changes.length || changes.length > 200) return "bad";
  const safe = doc === "settings" && (await isOn(env, "safe"));
  for (let i = 0; i < 5; i++) {
    if (doc === "name") {
      const c = changes[0]; if (changes.length !== 1 || !c || !same(c.path, ["name"]) || !goodName(c.to)) return "bad";
      const was = await names(env, uid); if (!was) return "gone"; const from = shownName(was.name, was.profile); if (from !== (c.from || "")) return "changed";
      const to = c.to.trim(), id = newId(), ch = [{ path: ["name"], from, to, b: { account: was.name, ...(was.profile === undefined || was.profile === null ? {} : { profile: was.profile }) }, a: to }];
      if (await rename(env, uid, was, { account: to, profile: to }, (cond, args) => logInsert(env, uid, what, doc, ch, id)(cond, args)[0], { sql: (n) => `EXISTS (SELECT 1 FROM admin_edits WHERE id = ?${n})`, args: [id] })) return "ok";
      continue;
    }
    const cur = await readDoc(env, uid, doc); if (!cur) return "gone";
    const log = [];
    for (const c of changes) {
      const p = c && place(doc, cur.v, c.path, safe); if (!p) return "gone"; if (!p.ok(c.to)) return "bad";
      const from = p.cur(); if (!same(from, c.from ?? (typeof from === "boolean" ? false : null))) return "changed";
      const b = p.get(), a = p.put(c.to); p.set(a); log.push({ path: c.path, from, to: c.to, b, a });
    }
    if (await write(env, uid, doc, cur, logInsert(env, uid, what, doc, log))) return "ok";
  }
  return "changed";
}
// the document as it was before these changes, or null when any of it is not the value the owner put there any more.
// value = the stored document (for a name: the settings), account = the name of the account
function back(doc, changes, account, value) {
  if (!changes.length) return null; const v = parse(value ?? "null"), root = v && typeof v === "object" && !Array.isArray(v) ? v : null;
  if (doc === "name") { const a = changes[0].a, pr = profileOf(root); return account === a && (!pr || pr.name === a) ? { name: true } : null; }
  if (!root) return null;
  for (const c of [...changes].reverse()) { const p = place(doc, root, c.path); if (!p || !same(p.get(), c.a)) return null; p.set(own(c, "b") ? c.b : undefined); }
  return root;
}
export async function undo(env, eid) {
  const e = await env.DB.prepare("SELECT id, uid, doc, changes, undone FROM admin_edits WHERE id = ?1").bind(String(eid)).first(); if (!e) return "gone"; if (e.undone) return "changed";
  const ch = arr(parse(e.changes)), at = Date.now();
  for (let i = 0; i < 5; i++) {
    if (e.doc === "name") {
      const was = await names(env, e.uid); if (!was || !back("name", ch, was.name, was.settings && JSON.stringify(was.settings.v))) return "changed";
      if (await rename(env, e.uid, was, ch[0].b, (cond, args) => env.DB.prepare(`UPDATE admin_edits SET undone = ?${args.length + 1} WHERE id = ?${args.length + 2} AND undone IS NULL AND ${cond}`).bind(...args, at, e.id), { sql: (n) => `EXISTS (SELECT 1 FROM admin_edits WHERE id = ?${n} AND undone = ?${n + 1})`, args: [e.id, at] })) return "ok";
      continue;
    }
    const cur = await readDoc(env, e.uid, e.doc), v = cur && back(e.doc, ch, null, JSON.stringify(cur.v)); if (!v) return "changed";
    if (await write(env, e.uid, e.doc, { v, updated: cur.updated }, logUndone(env, e.id))) return "ok";
  }
  return "changed";
}
