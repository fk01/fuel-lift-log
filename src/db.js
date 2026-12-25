// D1 access: schema bootstrap and config lookup

let ready = false;
// ค่าตั้งเก็บใน D1 (ตาราง config) ใช้แทน Secret ใน Dashboard ได้ — Secret ใน Dashboard ถ้ามีจะมีผลก่อน
export async function conf(env) {
  if (env.__conf) return env.__conf;
  const out = {};
  try { const { results } = await env.DB.prepare("SELECT k, v FROM config").all(); for (const r of results) out[r.k] = r.v; } catch (e) {}
  for (const k of ["ACCESS_PIN", "PIN_HASH", "GOOGLE_CLIENT_ID", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_JWK", "VAPID_SUBJECT", "TELEGRAM_BOT_TOKEN", "TELEGRAM_BOT_USERNAME", "TELEGRAM_API", "APP_ORIGIN"]) if (env[k]) out[k] = env[k];
  env.__conf = out;
  return out;
}
export async function init(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS docs (id TEXT PRIMARY KEY, value TEXT NOT NULL, updated INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, sub TEXT NOT NULL, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS sent (key TEXT PRIMARY KEY, ts INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL)"),
    // creds, challenges: Face ID, removed 2026-12-25; the tables stay so that the version before it still runs
    env.DB.prepare("CREATE TABLE IF NOT EXISTS creds (id TEXT PRIMARY KEY, pk TEXT NOT NULL, alg INTEGER NOT NULL, name TEXT, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS challenges (c TEXT PRIMARY KEY, kind TEXT NOT NULL, ts INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, pw TEXT, salt TEXT, gsub TEXT UNIQUE, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS sessions (th TEXT PRIMARY KEY, uid TEXT NOT NULL, created INTEGER NOT NULL, last INTEGER NOT NULL)"),
    // accounts deleted by their owner: only the random id (src/account.js)
    env.DB.prepare("CREATE TABLE IF NOT EXISTS gone (uid TEXT PRIMARY KEY, ts INTEGER NOT NULL)"),
    // per-user documents; the old single-user table "docs" stays untouched until its owner claims it (it is copied, not moved)
    env.DB.prepare("CREATE TABLE IF NOT EXISTS udocs (uid TEXT NOT NULL, id TEXT NOT NULL, value TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (uid, id))"),
  ]);
  // Community was removed (2026-12): nothing reads or writes these eight tables any more. They stay, with their rows, on purpose;
  // the names are kept here so that deleting an account can clear its rows on any database, old or new.
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS plans (id TEXT PRIMARY KEY, uid TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, descr TEXT, tags TEXT, summary TEXT, data TEXT NOT NULL, likes INTEGER NOT NULL DEFAULT 0, uses INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS likes (uid TEXT NOT NULL, pid TEXT NOT NULL, PRIMARY KEY (uid, pid))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS saves (uid TEXT NOT NULL, pid TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (uid, pid))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS follows (uid TEXT NOT NULL, fid TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (uid, fid))"),
  ]);
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, pid TEXT NOT NULL, uid TEXT NOT NULL, parent TEXT, body TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS activity (id TEXT PRIMARY KEY, uid TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, uid TEXT NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL, reason TEXT, done INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS blocks (uid TEXT NOT NULL, bid TEXT NOT NULL, PRIMARY KEY (uid, bid))"),
  ]);
  // Telegram: one linked chat per account (tid unique), training-reminder days (JSON weekday list) + time; one-time link codes
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS tg (uid TEXT PRIMARY KEY, tid TEXT NOT NULL UNIQUE, chat TEXT NOT NULL, uname TEXT, lang TEXT, days TEXT NOT NULL DEFAULT '[]', time TEXT NOT NULL DEFAULT '18:00', created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS tgcodes (code TEXT PRIMARY KEY, uid TEXT NOT NULL, ts INTEGER NOT NULL)"),
  ]);
  // what the owner changed on the admin page: which field, the value before and after, so that it can be undone (src/admin-data.js)
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS admin_edits (id TEXT PRIMARY KEY, uid TEXT NOT NULL, what TEXT NOT NULL, doc TEXT NOT NULL, changes TEXT NOT NULL, at INTEGER NOT NULL, undone INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS admin_edits_uid ON admin_edits (uid, at)"),
  ]);
  for (const c of ["bio TEXT", "priv TEXT"]) { try { await env.DB.prepare(`ALTER TABLE users ADD COLUMN ${c}`).run(); } catch (e) {} }
  for (const t of ["creds", "subs"]) { try { await env.DB.prepare(`ALTER TABLE ${t} ADD COLUMN uid TEXT`).run(); } catch (e) {} }
  ready = true;
}
