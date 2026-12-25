// The owner's page (public/admin/): its page and its calls. Only the account in config LEGACY_OWNER gets in, checked on every request.
// adminRoutes returns a Response when the route matches, otherwise null.

import { authed } from "../auth.js";
import { edit, overview, person, undo } from "../admin-data.js";
import { SWITCHES, setSwitch, switchList } from "../switches.js";
import { json } from "../utils.js";

// read fresh, not through conf() (remembered while the Worker lives). No owner known → nobody
async function ownerId(env) { const r = await env.DB.prepare("SELECT v FROM config WHERE k = 'LEGACY_OWNER'").first(); return (r && r.v) || null; }
const isOwner = async (env, uid) => { const o = await ownerId(env); return !!o && !!uid && o === uid; };
const SAY = { ok: [{ ok: true }, 200], gone: [{ error: "not found" }, 404], bad: [{ error: "bad value" }, 400], changed: [{ error: "changed" }, 409] };
const say = (r) => json(...SAY[r]);

export async function adminRoutes(req, env, url, uid) {
  const p = url.pathname, m = req.method;
  if (p !== "/api/admin" && !p.startsWith("/api/admin/")) return null;
  if (!(await isOwner(env, uid))) return json({ error: "forbidden" }, 403);
  if (p === "/api/admin/overview" && m === "GET")
    return json({ now: Date.now(), people: await overview(env, uid), switches: await switchList(env), ...(env.TEST_SITE === "1" ? { testSite: true } : {}) });
  if (m !== "POST") return json({ error: "not found" }, 404);
  // another site must not be able to send these with the owner's cookie
  if (req.headers.get("Origin") !== url.origin || !/^application\/json\b/i.test(req.headers.get("content-type") || "")) return json({ error: "forbidden" }, 403);
  const raw = await req.text(); if (raw.length > 60_000) return json({ error: "too large" }, 413);
  let b = null; try { b = JSON.parse(raw); } catch (e) {} if (!b || typeof b !== "object") return json({ error: "bad request" }, 400);
  if (p === "/api/admin/person") { const r = await person(env, String(b.uid || "")); return r ? json(r) : say("gone"); }
  if (p === "/api/admin/edit") return say(await edit(env, String(b.uid || ""), b));
  if (p === "/api/admin/undo") return say(await undo(env, b.id));
  if (p === "/api/admin/switch") {
    if (typeof b.key !== "string" || !Object.hasOwn(SWITCHES, b.key) || typeof b.on !== "boolean") return say("bad");
    await setSwitch(env, b.key, b.on); return json({ switches: await switchList(env) });
  }
  return json({ error: "not found" }, 404);
}

/* ---------- the page itself: /admin and every file under it ---------- */
const SAFE = { "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer" };
const CSP = "default-src 'none'; connect-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const NO = (msg, test) => `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>แอดมิน · WeightGram</title>
<link rel="stylesheet" href="/css/fonts.css"><style>body{margin:0;background:#0b0c0e;color:#f2f2f3;font:16px/1.5 "IBM Plex Sans Thai",system-ui,sans-serif}.t{background:#F5B301;color:#1D1D1F;font-size:12px;font-weight:600;line-height:24px;text-align:center}main{max-width:720px;margin:0 auto;padding:32px 16px}h1{margin:0 0 24px;font-size:20px;line-height:28px}a{display:inline-flex;align-items:center;min-height:48px;padding:0 24px;border-radius:999px;background:#ffc93c;color:#1d1d1f;font-weight:700;text-decoration:none}a:focus-visible{outline:2px solid #fff;outline-offset:2px}</style></head>
<body>${test ? '<div class="t">เว็บทดสอบ</div>' : ""}<main><h1>${msg}</h1><a href="/">กลับแอป</a></main></body></html>`;
export async function adminPage(req, env) {
  const uid = await authed(req, env), test = env.TEST_SITE === "1";
  if (!(await isOwner(env, uid))) return new Response(NO(uid ? "หน้านี้เปิดได้เฉพาะเจ้าของแอป" : "เข้าสู่ระบบในแอปก่อน แล้วค่อยเปิดหน้านี้", test), { status: uid ? 403 : 401, headers: { ...SAFE, "content-type": "text/html; charset=utf-8", "content-security-policy": CSP + "; style-src 'self' 'unsafe-inline'" } });
  if (req.method !== "GET" && req.method !== "HEAD") return json({ error: "not found" }, 404);
  const r = await env.ASSETS.fetch(req), h = new Headers(r.headers);
  for (const [k, v] of Object.entries(SAFE)) h.set(k, v);
  // the test site's strip (public/js/test-strip.js) writes its own <style>; the real site does not need that
  h.set("content-security-policy", `${CSP}; script-src 'self'; style-src 'self'${test ? " 'unsafe-inline'" : ""}`);
  return new Response(r.body, { status: r.status, headers: h });
}
