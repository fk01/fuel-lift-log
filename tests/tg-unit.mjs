// Telegram server logic without a server: Mini App initData check, reminder timing, training text, shared queue (rot-core).
// Run: node tests/tg-unit.mjs
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyInitData, dueTraining, round15, bkk, nextTrainingText, trainedOn, hookSecret, ensureWebhook } from "../src/telegram.js";
const ROT = globalThis.ROT;
const ok = (m) => console.log("ok", m);
const TOKEN = "123456:TEST-token";
// sign launch data the way Telegram does
const sign = (fields, token = TOKEN) => {
  const dcs = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const hash = createHmac("sha256", secret).update(dcs).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
};
const now = Date.UTC(2026, 11, 19, 3, 0, 0), at = String(Math.floor(now / 1000) - 60);
const user = JSON.stringify({ id: 42, first_name: "Fk", username: "fk01" });

{ const raw = sign({ auth_date: at, query_id: "AAE", user, signature: "sig" });
  const u = await verifyInitData(TOKEN, raw, 3600, now); assert.equal(u && u.id, 42); ok("initData: valid launch data → the Telegram user (signature field kept in the check)");
  assert.equal(await verifyInitData(TOKEN, raw.replace("fk01", "fk02"), 3600, now), null); ok("initData: edited user → refused");
  assert.equal(await verifyInitData("999:other", raw, 3600, now), null); ok("initData: another bot's data → refused");
  assert.equal(await verifyInitData(TOKEN, sign({ auth_date: String(Math.floor(now / 1000) - 7200), user }), 3600, now), null); ok("initData: older than an hour → refused");
  assert.equal(await verifyInitData(TOKEN, sign({ auth_date: String(Math.floor(now / 1000) + 600), user }), 3600, now), null); ok("initData: from the future → refused");
  assert.equal(await verifyInitData(TOKEN, sign({ auth_date: at }), 3600, now), null); ok("initData: no user → refused");
  for (const bad of ["", "hash=zz", "x".repeat(5000), null, 7]) assert.equal(await verifyInitData(TOKEN, bad, 3600, now), null);
  assert.equal(await verifyInitData("", raw, 3600, now), null); ok("initData: junk / no token → refused"); }

{ const s = await hookSecret(TOKEN); assert.match(s, /^[0-9a-f]{48}$/); assert.notEqual(s, await hookSecret("999:other")); ok("webhook secret: derived from the token, allowed charset"); }

{ assert.equal(round15("06:20"), "06:15"); assert.equal(round15("06:23"), "06:30"); assert.equal(round15("23:55"), "00:00"); assert.equal(round15("bad"), ""); ok("time snaps to the 15-minute cron");
  // 2026-12-19 is a Saturday; 11:00 UTC = 18:00 Bangkok
  const t = Date.UTC(2026, 11, 19, 11, 0, 0);
  assert.deepEqual(bkk(t), { date: "2026-12-19", wd: 6, hhmm: "18:00" });
  assert.equal(bkk(t + 5 * 60e3).hhmm, "18:05"); assert.equal(dueTraining(t + 5 * 60e3, { days: "[6]", time: "18:00" }), false);
  assert.equal(dueTraining(t, { days: "[6]", time: "18:00" }), true);
  assert.equal(dueTraining(t, { days: "[1,5]", time: "18:00" }), false);
  assert.equal(dueTraining(t, { days: "[6]", time: "18:15" }), false);
  assert.equal(dueTraining(t, { days: "[]", time: "18:00" }), false);
  assert.equal(dueTraining(t, { days: "oops", time: "18:00" }), false);
  // 18:00 UTC Friday = 01:00 Saturday in Bangkok: the weekday is Bangkok's
  const late = Date.UTC(2026, 11, 18, 18, 0, 0); assert.equal(bkk(late).wd, 6); assert.equal(dueTraining(late, { days: "[6]", time: "01:00" }), true);
  ok("training reminder due only on a picked Bangkok weekday at the picked time"); }

// the queue: same code as the app
const E = (id, n, s, r) => ({ id, n, s, r: String(r) });
const progs = {
  psh: { name: "PSH-SUN", loc: "gym", ex: [E("chest-press", "Chest Press Machine", 4, 8)] },
  lwr: { name: "LWR-TUE", loc: "gym", ex: [E("squat", "Squat", 4, 6), E("leg-ext", "Leg Extension", 3, 12)] },
  lwrc: { name: "LWR-TUE", loc: "condo", slot: "lwr", ex: [E("goblet-squat", "Goblet Squat", 4, 10)] },
  upp: { name: "UPP-WED", loc: "gym", ex: [E("lat-pulldown", "Lat Pulldown", 4, 10)] },
  run: { name: "วิ่ง", kind: "cardio", ex: [], days: [] },
};
const sched = { active: "p1", plans: [{ id: "p1", name: "Plan 1", n: 4, slots: ["PSH-SUN", "LWR-TUE", "", "UPP-WED"] }] };
{ const st = ROT.rotState(progs, sched, [{ date: "2026-12-17", prog: "psh" }, { date: "2026-12-16", prog: "upp" }, { date: "2026-12-18", prog: "run" }]);
  assert.deepEqual(st.R.map((r) => [r.name, r.keys, r.day]), [["PSH-SUN", ["psh"], 1], ["LWR-TUE", ["lwr", "lwrc"], 2], ["UPP-WED", ["upp"], 4]]);
  assert.equal(st.next, 1); ok("queue: plan slots, empty slot skipped, gym/condo copies are one step, cardio never counts");
  const d = { progs, sched, lib: [{ id: "squat", n: "Back Squat" }], logs: [{ date: "2026-12-17", prog: "psh" }] };
  assert.equal(nextTrainingText(d, "th"), "🏋️ วันนี้เทรน LWR-TUE · Day 2 จาก 4\nBack Squat 4×6\nLeg Extension 3×12");
  assert.equal(nextTrainingText(d, "en").split("\n")[0], "🏋️ Today: LWR-TUE · Day 2 of 4");
  d.logs.push({ date: "2026-12-10", prog: "lwrc" });
  assert.match(nextTrainingText(d, "th"), /Goblet Squat 4×10/); ok("training text: next program, the copy used last, library names, plan day");
  assert.equal(trainedOn(d, "2026-12-17"), true); assert.equal(trainedOn({ ...d, logs: [{ date: "2026-12-18", prog: "run" }] }, "2026-12-18"), false); ok("already trained = a weights log that day (cardio doesn't count)");
  assert.equal(nextTrainingText({ progs: {}, sched: null, lib: [], logs: [] }, "th"), null);
  assert.equal(nextTrainingText({ progs, sched: { active: "x", plans: [{ id: 5 }] }, lib: [], logs: [] }, "th").split("\n")[0], "🏋️ วันนี้เทรน PSH-SUN · Day 1 จาก 3"); ok("no programs → no message; broken plan → falls back to the program queue");
  // pn-only logs (program deleted since) still move the queue
  assert.equal(ROT.rotState(progs, sched, [{ date: "2026-12-18", prog: "gone", pn: "LWR-TUE" }]).next, 2); ok("a log of a deleted program counts by its saved name"); }

{ // chat menu button: opens the app as a Mini App; set only when Telegram's current one differs
  const calls = [], real = globalThis.fetch; let menu = { type: "commands" };
  const hookUrl = "https://wg.example.dev/api/tg/webhook";
  globalThis.fetch = async (u, o) => { const m = String(u).split("/").pop(), j = JSON.parse(o.body); calls.push([m, j]);
    if (m === "setChatMenuButton") menu = j.menu_button;
    const result = m === "getChatMenuButton" ? menu : m === "getWebhookInfo" ? { url: hookUrl } : true;
    return new Response(JSON.stringify({ ok: true, result }), { headers: { "content-type": "application/json" } }); };
  try {
    const saved = []; const env = { __conf: { TELEGRAM_BOT_TOKEN: TOKEN, APP_ORIGIN: "https://wg.example.dev" }, DB: { prepare: (q) => ({ bind: (...a) => ({ run: async () => { saved.push([q, a]); return {}; } }) }) } };
    assert.equal(await ensureWebhook(env), true);
    const set = calls.find((c) => c[0] === "setChatMenuButton");
    assert.deepEqual(set && set[1], { menu_button: { type: "web_app", text: "WeightGram", web_app: { url: "https://wg.example.dev/" } } });
    calls.length = 0; await ensureWebhook(env);
    assert.ok(calls.some((c) => c[0] === "getChatMenuButton") && !calls.some((c) => c[0] === "setChatMenuButton"));
    assert.ok(saved.some(([q, a]) => q.includes("TG_HOOK_V") && a[0] === "2") && env.__conf.TG_HOOK_V === "2");
    saved.length = 0; calls.length = 0; await ensureWebhook(env); assert.equal(saved.length, 0);
    ok("menu button: set to open the app (web_app), left alone once it matches; webhook version saved once");
    // settings changed in code (stored version stale) → set again even though Telegram already matches
    env.__conf.TG_HOOK_V = "1"; calls.length = 0; saved.length = 0;
    const realF = globalThis.fetch; globalThis.fetch = async (u, o) => { const m = String(u).split("/").pop(); if (m === "getWebhookInfo") { calls.push([m, {}]); return new Response(JSON.stringify({ ok: true, result: { url: hookUrl, allowed_updates: ["message", "my_chat_member", "callback_query"] } })); } return realF(u, o); };
    await ensureWebhook(env); globalThis.fetch = realF;
    assert.ok(calls.some((c) => c[0] === "setChatMenuButton") && calls.some((c) => c[0] === "setWebhook") && env.__conf.TG_HOOK_V === "2");
    ok("stale webhook version: menu + webhook set again, version saved");
  } finally { globalThis.fetch = real; } }
console.log("tg-unit: all passed");
