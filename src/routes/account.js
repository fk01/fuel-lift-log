// Delete my account (requires login)
// Returns a Response when the route matches, otherwise null.

import { deleteAccount, deleteState } from "../account.js";
import { sessionCookie } from "../auth.js";
import { json } from "../utils.js";

export async function accountRoutes(req, env, url, uid) {
  if (url.pathname !== "/api/me/delete" || req.method !== "POST") return null;
  const b = await req.json().catch(() => ({}));
  // the page says whose account it shows: with another account signed in from another tab, the wrong one would go
  if (!b || b.uid !== uid) return json({ error: "other account" }, 403);
  const st = await deleteState(env, uid);
  if (st !== "on") return json({ error: st }, 403);
  await deleteAccount(env, uid);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(null) });
}
