// Deleting an account: everything that belongs to one person, in every table.
// A deleted account leaves only its random id in the table `gone`, so that
//  - a save that was already on its way when the account went is cleaned up a few minutes later (sweepGone, cron), and
//  - the person's other phones learn that their copy has to go too (/api/auth/status?was=<id>).

const MINE_P = "(SELECT id FROM plans WHERE uid = ?1)", MINE_C = "(SELECT id FROM comments WHERE uid = ?1)";
// in this order: rows that find their target through another table go first, the account itself goes last.
// A new table that holds a person's data must be added here (tests/account.mjs fails until it is).
const PURGE = [
  ["reports", `DELETE FROM reports WHERE uid = ?1 OR (kind = 'user' AND target = ?1) OR (kind = 'plan' AND target IN ${MINE_P})
    OR (kind = 'comment' AND target IN (SELECT id FROM comments WHERE uid = ?1 OR pid IN ${MINE_P}))`],
  ["plans", "UPDATE plans SET likes = (SELECT COUNT(*) FROM likes WHERE pid = plans.id AND uid <> ?1) WHERE id IN (SELECT pid FROM likes WHERE uid = ?1)"],
  ["likes", `DELETE FROM likes WHERE uid = ?1 OR pid IN ${MINE_P}`],
  ["saves", `DELETE FROM saves WHERE uid = ?1 OR pid IN ${MINE_P}`],
  // what others answered on somebody else's plan is theirs: it stays, no longer as an answer (one without its parent is not drawn)
  ["comments", `UPDATE comments SET parent = NULL WHERE uid <> ?1 AND parent IN ${MINE_C} AND pid NOT IN ${MINE_P}`],
  ["comments", `DELETE FROM comments WHERE uid = ?1 OR pid IN ${MINE_P}`],
  ["plans", "DELETE FROM plans WHERE uid = ?1"],
  ["follows", "DELETE FROM follows WHERE uid = ?1 OR fid = ?1"],
  ["blocks", "DELETE FROM blocks WHERE uid = ?1 OR bid = ?1"],
  ["activity", "DELETE FROM activity WHERE uid = ?1"],
  ["sent", "DELETE FROM sent WHERE key >= ?1 || '-' AND key < ?1 || '.'"],   // keys are <uid>-<date>-<meal>; '.' comes right after '-'
  ["admin_edits", "DELETE FROM admin_edits WHERE uid = ?1"],   // comes with the admin page: old and new values of what was corrected
  ["tgcodes", "DELETE FROM tgcodes WHERE uid = ?1"],
  ["tgmsg", "DELETE FROM tgmsg WHERE uid = ?1"],   // no longer used, still there in the real database
  ["tg", "DELETE FROM tg WHERE uid = ?1"],
  ["subs", "DELETE FROM subs WHERE uid = ?1"],
  ["creds", "DELETE FROM creds WHERE uid = ?1"],
  ["udocs", "DELETE FROM udocs WHERE uid = ?1"],
  ["sessions", "DELETE FROM sessions WHERE uid = ?1"],
  ["users", "DELETE FROM users WHERE id = ?1"],
];
// not every database has every table
async function purge(env, uid) {
  const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all(), have = new Set(results.map((r) => r.name));
  return PURGE.filter(([t]) => have.has(t)).map(([, sql]) => env.DB.prepare(sql).bind(uid));
}
// "on" = may delete the account in the app · "off" = the switch is off · "owner" = the account that runs the app: without it nobody could.
// The switch is the row SW_delete = {"on":true} in the table config, the form the admin page uses; read fresh every time (conf() keeps its copy).
export async function deleteState(env, uid) {
  const { results } = await env.DB.prepare("SELECT k, v FROM config WHERE k IN ('SW_delete', 'LEGACY_OWNER')").all(), c = Object.fromEntries(results.map((r) => [r.k, r.v]));
  let on = false; try { on = JSON.parse(c.SW_delete).on === true; } catch (e) {}
  return c.LEGACY_OWNER === uid ? "owner" : on ? "on" : "off";
}
export async function deleteAccount(env, uid) {
  await env.DB.batch([env.DB.prepare("INSERT OR REPLACE INTO gone (uid, ts) VALUES (?1, ?2)").bind(uid, Date.now()), ...(await purge(env, uid))]);
}
export const isGone = async (env, uid) => !!(await env.DB.prepare("SELECT 1 AS x FROM gone WHERE uid = ?1").bind(uid).first());
// cron: once more for the accounts deleted in the last hour. Only ids written down in `gone`, never "whoever is not in users"
export async function sweepGone(env, now = Date.now()) {
  const { results } = await env.DB.prepare("SELECT uid FROM gone WHERE ts > ?1").bind(now - 3600e3).all();
  for (const r of results) await env.DB.batch(await purge(env, r.uid));
}
