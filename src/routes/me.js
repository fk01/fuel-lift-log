// The signed-in person's own name and bio (set in onboarding and Profile)
// Returns a Response when the route matches, otherwise null.

import { json } from "../utils.js";

const str = (v, n) => String(v == null ? "" : v).slice(0, n);

export async function meRoutes(req, env, url, uid) {
  if (url.pathname !== "/api/me/profile" || req.method !== "PUT") return null;
  const b = await req.json().catch(() => ({}));
  const name = str(b.name, 40).trim(); if (!name) return json({ error: "name required" }, 400);
  await env.DB.prepare("UPDATE users SET name = ?2, bio = ?3 WHERE id = ?1").bind(uid, name, str(b.bio, 160)).run();
  return json({ ok: true });
}
