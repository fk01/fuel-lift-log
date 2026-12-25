// API test against a running `wrangler dev --local` (BASE, default http://localhost:8799) with ACCESS_PIN=1234 and legacy docs seeded.
const BASE = process.env.BASE || "http://localhost:8799";
const jar = () => { let c = ""; const ip = "10.0." + Math.floor(Math.random() * 250) + "." + Math.floor(Math.random() * 250); return async (path, body, method, h) => { const r = await fetch(BASE + path, { method: method || (body ? "POST" : "GET"), headers: { ...h, "content-type": "application/json", cookie: c, "CF-Connecting-IP": ip }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get("set-cookie"); if (sc) c = sc.split(";")[0]; let j = null; try { j = await r.json() } catch (e) {} return { s: r.status, j } } };
const ok = (c, m) => { if (!c) { console.error("FAIL", m); process.exit(1) } console.log("ok", m) };
const a = jar(), b = jar(), email = (n) => `t${n}${Date.now()}@ex.com`;
ok((await a("/api/docs")).s === 401, "docs need sign-in");
const ea = email("a");
ok((await a("/api/auth/signup", { email: ea, password: "short" })).s === 400, "short password rejected");
ok((await a("/api/auth/signup", { email: ea, password: "password-a", name: "A" })).s === 200, "sign up A");
ok((await b("/api/auth/signup", { email: ea, password: "password-b" })).s === 409, "duplicate email rejected");
ok((await b("/api/auth/signup", { email: email("b"), password: "password-b", name: "B" })).s === 200, "sign up B");
const st = (await a("/api/auth/status")).j; ok(st.me && st.me.name === "A" && st.legacy, "status: me + legacy data waiting");
ok((await a("/api/docs/f-2026-01-01", { done: { m1: true } }, "PUT")).s === 200, "A writes a doc");
ok((await b("/api/docs")).j.length === 0, "B can't see A's docs");
ok((await a("/api/docs")).j.length === 1, "A sees own doc");
ok((await b("/api/auth/claim", { pin: "0000" })).s === 401, "claim with wrong PIN refused");
ok((await a("/api/auth/claim", { pin: "1234" })).s === 200, "A claims old data with PIN");
ok((await a("/api/docs")).j.some((d) => d.id === "settings"), "old data now in A");
ok((await b("/api/docs")).j.length === 0, "B still empty");
ok((await b("/api/auth/claim", { pin: "1234" })).s === 409, "second claim refused");
{ const was = JSON.stringify((await a("/api/docs")).j), r = await a("/api/import", { programs: { push: { name: "x" } }, food: { "2026-01-01": { done: {} } } }); ok(r.s === 410 && r.j.error && JSON.stringify((await a("/api/docs")).j) === was, "import by the server is over (it reset the programs): refused, nothing written"); }
ok((await a("/api/logout", {})).s === 200 && (await a("/api/docs")).s === 401, "sign out ends session");
ok((await a("/api/auth/login", { email: ea, password: "wrong-pass" })).s === 401, "wrong password");
ok((await a("/api/auth/login", { email: ea.toUpperCase(), password: "password-a" })).s === 200 && (await a("/api/docs")).j.length >= 2, "sign in again (email case-insensitive)");
ok((await a("/api/auth/google", { credential: "x.y.z" })).s === 401, "bogus Google token refused");
// ---- versions: a save made from an older copy is refused, nothing is overwritten unseen ----
{ const v = jar(), id = "/api/docs/g-2026-02-01-push", at = (n) => ({ "x-base": String(n) }); await v("/api/auth/signup", { email: email("v"), password: "password-v", name: "V" });
  const n = await v(id, { n: 1 }, "PUT", at(0)); ok(n.s === 200 && n.j.updated > 0, "new document: 200 + its version");
  const dup = await v(id, { n: 2 }, "PUT", at(0)); ok(dup.s === 409 && dup.j.value.n === 1 && dup.j.updated === n.j.updated, "'new' again: 409 with the stored copy");
  const up = await v(id, { n: 3 }, "PUT", at(n.j.updated)); ok(up.s === 200 && up.j.updated > n.j.updated, "from the current version: saved, version goes up");
  const old = await v(id, { n: 4 }, "PUT", at(n.j.updated)); ok(old.s === 409 && old.j.value.n === 3, "from an older version: refused");
  const race = await Promise.all([5, 6, 7, 8].map((k) => v(id, { n: k }, "PUT", at(up.j.updated)))); ok(race.filter((r) => r.s === 200).length === 1 && race.filter((r) => r.s === 409).length === 3, "four saves at once from one version: exactly one wins");
  const cur = async () => (await v("/api/docs")).j.find((d) => d.id === "g-2026-02-01-push"), c1 = await cur(); ok(c1.updated === race.find((r) => r.s === 200).j.updated, "the list carries the version");
  ok((await v(id, { n: 9 }, "PUT")).s === 200 && (await cur()).updated > c1.updated, "a page that sends no version saves as before, and the version still goes up");
  ok((await v(id, null, "DELETE", at(c1.updated))).s === 409 && (await cur()).value.n === 9, "delete from an older version: refused");
  ok((await v(id, null, "DELETE", at((await cur()).updated))).s === 200 && !(await cur()), "delete from the current version"); ok((await v(id, null, "DELETE", at(5))).s === 200, "already deleted: fine");
  const trace = async () => (await v("/api/docs")).j.find((d) => d.id === "x-g-2026-02-01-push"), t1 = await trace(); ok(t1 && t1.updated > c1.updated, "a delete leaves a trace newer than what was deleted");
  for (const m of ["PUT", "DELETE"]) ok((await v("/api/docs/x-g-2026-02-01-push", m === "PUT" ? { n: 1 } : null, m, at(0))).s === 400, `a trace cannot be written from outside (${m})`);
  { const w = "/api/docs/g-2026-02-02-pull"; const p = await v(w, { n: 1 }, "PUT", at(0)); await v(w, null, "DELETE", at(p.j.updated - 1)); await v(w, null, "DELETE"); const l = (await v("/api/docs")).j; ok(!l.some((d) => d.id.endsWith("g-2026-02-02-pull")), "a refused delete and one without a version leave no trace"); }
  { const w = "/api/docs/f-2026-02-02"; const p = await v(w, { n: 1 }, "PUT", at(0)); await v(w, null, "DELETE", at(p.j.updated)); ok(!(await v("/api/docs")).j.some((d) => d.id === "x-f-2026-02-02"), "only workouts leave one"); }
  const g = await v(id, { n: 1 }, "PUT", at(5)); ok(g.s === 409 && g.j.gone, "changed here, deleted there: 409 says it is gone"); ok((await v(id, { n: 1 }, "PUT", at("x"))).s === 400, "junk version refused");
  const me = (await v("/api/auth/status")).j.me.id; ok((await v(id, { n: 1 }, "PUT", { ...at(0), "x-uid": "someone-else" })).s === 403 && !(await cur()), "a page of another account cannot write here"); ok((await v("/api/docs", null, "GET", { "x-uid": "someone-else" })).s === 403 && (await v("/api/docs", null, "GET", { "x-uid": me })).s === 200, "nor read into its own copy"); }
// ---- community ----
const c = jar(); ok((await c("/api/auth/signup", { email: email("c"), password: "password-c", name: "Coach C" })).s === 200, "sign up C");
const pub = await c("/api/plans", { kind: "workout", title: "Upper/Lower Gym", desc: "4 days", tags: ["build", "gym"], summary: "4 programs", data: { v: 1, progs: [] } });
ok(pub.s === 200 && pub.j.id, "C shares a plan"); const pid = pub.j.id;
ok((await b("/api/plans?kind=workout")).j.some((x) => x.id === pid && x.author.name === "Coach C"), "B sees it in Explore");
ok((await b("/api/plans?q=upper")).j.some((x) => x.id === pid), "search by title");
ok((await b(`/api/plans/${pid}/like`, {})).j.on === true && (await b(`/api/plans/${pid}`)).j.likes === 1, "B likes");
ok((await b(`/api/plans/${pid}/save`, {})).j.on === true && (await b("/api/plans?saved=1")).j.length === 1, "B saves");
ok((await b(`/api/plans/${pid}/use`, {})).s === 200 && (await b(`/api/plans/${pid}`)).j.uses === 1, "B uses (count)");
ok((await b(`/api/plans/${pid}`, { title: "hack" }, "PUT")).s === 403, "B can't edit C's plan");
const cid = (await b("/api/people?q=coach")).j[0]; ok(cid && cid.name === "Coach C" && cid.plans === 1, "search people by name");
ok((await b(`/api/people/${cid.id}/follow`, {})).j.on === true && (await b("/api/plans?following=1")).j.length === 1, "B follows C → plans from people I follow");
ok((await c(`/api/people/${cid.id}`)).j.followers === 1, "C has 1 follower");
ok((await c("/api/me/profile", { name: "Coach C2", bio: "PT" }, "PUT")).s === 200 && (await b(`/api/people/${cid.id}`)).j.name === "Coach C2", "profile name updates");
// comments, feed, privacy, block, report, admin
ok((await b(`/api/plans/${pid}/comments`, { body: "ใช้ดัมเบลแทนได้ไหม" })).s === 200, "B comments");
const cms = (await c(`/api/plans/${pid}/comments`)).j; ok(cms.length === 1 && cms[0].canDelete, "plan owner sees + can delete comments");
ok((await c(`/api/plans/${pid}/comments`, { body: "ได้ครับ", parent: cms[0].id })).s === 200 && (await b(`/api/plans/${pid}/comments`)).j.some((x) => x.parent === cms[0].id && x.byOwner), "owner replies");
ok((await b(`/api/plans/${pid}/comments`, { body: "again" })).s === 429, "comment rate limit");
ok((await b("/api/feed")).j.some((x) => x.kind === "share" && x.author.name === "Coach C2"), "feed shows a shared plan from someone I follow");
ok((await c("/api/activity", { kind: "workout", data: { prog: "Upper A", sets: 20, mins: 50, vol: 9000 } })).j.logged === false, "workout not shared while privacy is off");
ok((await c("/api/me/privacy", { acts: true, kg: false, eat: true }, "PUT")).s === 200, "C turns on activity sharing");
ok((await c("/api/activity", { kind: "workout", data: { prog: "Upper A", sets: 20, mins: 50, vol: 9000 } })).j.logged === true, "workout shared");
const fw = (await b("/api/feed")).j.find((x) => x.kind === "workout"); ok(fw && fw.data.sets === 20 && fw.data.vol === undefined, "B sees the workout without kg (kg off)");
ok((await c("/api/me/privacy", { acts: false, eat: false }, "PUT")).s === 200 && !(await b("/api/feed")).j.some((x) => x.kind === "workout"), "turning off removes workout activity");
ok((await b("/api/report", { kind: "plan", id: pid, reason: "spam" })).s === 200, "B reports the plan");
ok((await b("/api/admin/reports")).s === 403, "non-admin can't read reports");
ok((await a("/api/admin/reports")).j.some((r) => r.target === pid), "owner (admin) sees the report");
ok((await c(`/api/people/${(await b("/api/auth/status")).j.me.id}/block`, {})).j.on === true, "C blocks B");
ok((await b(`/api/plans/${pid}/comments`, { body: "hi again" })).s === 403 || (await b("/api/plans")).j.every((x) => x.id !== pid), "blocked: B can't comment / doesn't see C");
ok((await c(`/api/plans/${pid}`, null, "DELETE")).s === 200 && (await b("/api/plans")).j.every((x) => x.id !== pid), "C removes the plan");
// ---- Telegram (bot API faked on :8798; token 123456:TEST-token set by api-run.sh) ----
{
  const http = await import("node:http"), { createHmac } = await import("node:crypto");
  const TOKEN = "123456:TEST-token", sent = [], calls = []; let mids = 100, failPhoto = false;
  const mock = http.createServer((q, r) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", () => { const m = q.url.split("/").pop(), j = b ? JSON.parse(b) : {};
    r.setHeader("content-type", "application/json");
    if (m === "getMe") return r.end(JSON.stringify({ ok: true, result: { username: "wg_bot" } }));
    calls.push([m, j]);
    if (m === "sendPhoto") { j.text = j.caption; if (failPhoto) { r.statusCode = 400; return r.end(JSON.stringify({ ok: false, description: "Bad Request: wrong file identifier/HTTP URL specified" })); } }
    if (m === "sendMessage" || m === "sendPhoto") { sent.push(j); if (String(j.chat_id) === "999") { r.statusCode = 403; return r.end(JSON.stringify({ ok: false, description: "Forbidden: bot was blocked by the user" })); }
      j.mid = ++mids; return r.end(JSON.stringify({ ok: true, result: { message_id: j.mid } })); }
    r.end(JSON.stringify({ ok: true, result: true })); }); });
  await new Promise((res) => mock.listen(8798, "127.0.0.1", res));
  const secret = createHmac("sha256", TOKEN).update("weightgram-webhook").digest("hex").slice(0, 48);
  const hook = async (update, sec = secret) => { const r = await fetch(BASE + "/api/tg/webhook", { method: "POST", headers: { "content-type": "application/json", ...(sec ? { "X-Telegram-Bot-Api-Secret-Token": sec } : {}) }, body: JSON.stringify(update) }); let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; };
  const start = (from, text) => hook({ update_id: 1, message: { message_id: 1, from: { id: from, first_name: "T", username: "u" + from, language_code: "th" }, chat: { id: from, type: "private" }, text } });
  const init = (id, ageS = 10, edit) => { const f = { auth_date: String(Math.floor(Date.now() / 1000) - ageS), user: JSON.stringify({ id, first_name: "T", username: "u" + id }) };
    const dcs = Object.entries(f).map(([k, v]) => `${k}=${v}`).sort().join("\n"), key = createHmac("sha256", "WebAppData").update(TOKEN).digest();
    const q = new URLSearchParams({ ...f, hash: createHmac("sha256", key).update(dcs).digest("hex") }).toString(); return edit ? q.replace("u" + id, "x" + id) : q; };
  const codeOf = async (j) => (await j("/api/tg/code", {})).j.url.split("start=")[1];
  const d = jar(); ok((await d("/api/auth/signup", { email: email("d"), password: "password-d", name: "Dee" })).s === 200, "sign up D");
  ok((await d("/api/tg")).j.ready === true && (await d("/api/tg")).j.linked === false, "tg: bot ready, D not linked");
  ok((await hook({ message: {} }, null)).s === 401 && (await hook({ message: {} }, "x".repeat(48))).s === 401, "tg: webhook refuses a missing / wrong secret");
  const url = (await d("/api/tg/code", {})).j.url; ok(/^https:\/\/t\.me\/wg_bot\?start=[\w-]{20,}$/.test(url), "tg: one-time link to the bot");
  const code = url.split("start=")[1];
  ok((await start(4242, "/start " + code)).j.text.includes("เชื่อมกับ WeightGram แล้ว"), "tg: /start <code> links and replies in the webhook response");
  const st = (await d("/api/tg")).j; ok(st.linked && st.username === "u4242", "tg: D linked as @u4242");
  ok((await start(4243, "/start " + code)).j.text.includes("หมดอายุ"), "tg: the same code can't be used twice");
  ok((await start(4243, "/start")).j.text.includes("เพิ่มเติม › Telegram"), "tg: bare /start explains how to link");
  ok((await hook({ message: { from: { id: 1 }, chat: { id: -5, type: "group" }, text: "/start " + code } })).j.method === undefined, "tg: group chats ignored");
  ok((await d("/api/tg/prefs", { days: [9], time: "18:00" }, "PUT")).s === 400 && (await d("/api/tg/prefs", { days: [1], time: "25:00" }, "PUT")).s === 400, "tg: bad days / time refused");
  ok((await d("/api/tg/prefs", { days: [5, 1, 1], time: "06:15", lang: "en" }, "PUT")).s === 200 && JSON.stringify((await d("/api/tg")).j.days) === "[1,5]", "tg: days + time saved (deduped, sorted)");
  sent.length = 0; ok((await d("/api/tg/test", {})).s === 200 && sent.length === 1 && String(sent[0].chat_id) === "4242" && sent[0].text.includes("Test"), "tg: test message goes to the linked chat, in the saved language");
  const e = jar(); ok((await e("/api/tg/auth", { initData: init(4242) })).s === 200 && (await e("/api/docs")).s === 200, "tg: Mini App sign-in with verified initData of a linked user");
  ok((await jar()("/api/tg/auth", { initData: init(4242, 10, true) })).s === 401, "tg: edited initData refused");
  ok((await jar()("/api/tg/auth", { initData: init(4242, 7200) })).s === 401, "tg: stale initData refused");
  ok((await jar()("/api/tg/auth", { initData: init(5555) })).j.linked === false, "tg: unlinked Telegram user → normal sign-in");
  const f = jar(); ok((await f("/api/auth/signup", { email: email("f"), password: "password-f", name: "Eff" })).s === 200, "sign up F");
  ok((await f("/api/tg/link", { initData: init(4242) })).s === 409, "tg: can't take a Telegram account linked to someone else");
  ok((await f("/api/tg/link", { initData: init(5555) })).s === 200 && (await f("/api/tg")).j.username === "u5555", "tg: link from inside the Mini App after sign-in");
  ok((await f("/api/tg/link", { initData: "x" })).s === 401, "tg: link needs valid initData");
  ok((await start(4242, "/start " + (await codeOf(f)))).j.text.includes("แล้ว") && (await d("/api/tg")).j.linked === false && (await f("/api/tg")).j.username === "u4242", "tg: relinking moves the Telegram account (one account each)");
  ok((await start(999, "/start " + (await codeOf(d)))).s === 200 && (await d("/api/tg/test", {})).s === 410 && (await d("/api/tg")).j.linked === false, "tg: bot blocked (403) → unlinked");
  await hook({ my_chat_member: { chat: { id: 4242, type: "private" }, from: { id: 4242 }, new_chat_member: { status: "kicked" } } });
  ok((await f("/api/tg")).j.linked === false, "tg: blocking the bot unlinks");
  ok((await start(4242, "/start " + (await codeOf(f)))).s === 200 && (await f("/api/tg", null, "DELETE")).s === 200 && (await f("/api/tg")).j.linked === false, "tg: unlink");
  ok((await jar()("/api/tg")).s === 401 && (await jar()("/api/tg/code", {})).s === 401, "tg: settings need sign-in");
  // cron: a training reminder on a picked day/time = the next program in the queue, sent once
  const g = jar(); ok((await g("/api/auth/signup", { email: email("g"), password: "password-g", name: "Gee" })).s === 200, "sign up G");
  ok((await start(7777, "/start " + (await codeOf(g)))).s === 200, "tg: G linked");
  const tAt = Math.floor(Date.now() / 900e3) * 900e3, cronAt = BASE + `/cdn-cgi/local/scheduled?cron=*/5+*+*+*+*&time=${tAt}`;
  const bk = new Date(tAt + 7 * 3600e3), q = (bk.getUTCHours() * 60 + bk.getUTCMinutes()) % 1440;
  const hm = `${String(Math.floor(q / 60)).padStart(2, "0")}:${String(q % 60).padStart(2, "0")}`;
  const E = (id, n, s, r) => ({ id, n, s, r: String(r) });
  await g("/api/docs/settings", { progs: { a: { name: "Push A", ex: [E("bench", "Bench Press", 3, 5)] }, b: { name: "Pull A", ex: [E("row", "Barbell Row", 3, 8)] } }, sched: { active: "p", plans: [{ id: "p", name: "P", n: 2, slots: ["Push A", "Pull A"] }] } }, "PUT");
  await g("/api/docs/g-2026-01-01-a", { date: "2026-01-01", prog: "a", ex: {} }, "PUT");
  ok((await g("/api/tg/prefs", { days: [bk.getUTCDay()], time: hm }, "PUT")).s === 200, "tg: G picks today at this time");
  sent.length = 0; await fetch(cronAt); await new Promise((r) => setTimeout(r, 800));
  const tr = sent.filter((m) => String(m.chat_id) === "7777" && /วันนี้เทรน/.test(m.text));
  ok(tr.length === 1 && tr[0].text.includes("Pull A · Day 2 จาก 2") && tr[0].text.includes("Barbell Row 3×8"), "cron: training reminder = next program in the queue");
  sent.length = 0; await fetch(cronAt); await new Promise((r) => setTimeout(r, 800));
  ok(!sent.some((m) => String(m.chat_id) === "7777" && /วันนี้เทรน/.test(m.text)), "cron: not sent twice the same day");
  const today = bk.toISOString().slice(0, 10), h2 = jar(); ok((await h2("/api/auth/signup", { email: email("h"), password: "password-h", name: "Aitch" })).s === 200, "sign up H");
  ok((await start(8888, "/start " + (await codeOf(h2)))).s === 200, "tg: H linked");
  await h2("/api/docs/settings", { progs: { a: { name: "Push A", ex: [E("bench", "Bench Press", 3, 5)] } } }, "PUT");
  await h2(`/api/docs/g-${today}-a`, { date: today, prog: "a", ex: {} }, "PUT");
  await h2("/api/tg/prefs", { days: [bk.getUTCDay()], time: hm }, "PUT");
  sent.length = 0; await fetch(cronAt); await new Promise((r) => setTimeout(r, 800));
  ok(!sent.some((m) => String(m.chat_id) === "8888" && /วันนี้เทรน/.test(m.text)), "cron: no training reminder after training today");
  // meal reminders at 08:00 Bangkok: linked → Telegram only; unlinked with web push → web push path as before (claimed in `sent`)
  const { execFileSync } = await import("node:child_process");
  const mm = jar(); ok((await mm("/api/auth/signup", { email: email("m"), password: "password-m", name: "Em" })).s === 200, "sign up M");
  ok((await start(6161, "/start " + (await codeOf(mm)))).s === 200, "tg: M linked");
  await mm("/api/push/subscribe", { endpoint: "https://push.example/m", keys: { p256dh: "x", auth: "y" } });
  const nn = jar(); ok((await nn("/api/auth/signup", { email: email("n"), password: "password-n", name: "En" })).s === 200, "sign up N");
  await nn("/api/push/subscribe", { endpoint: "https://push.example/n", keys: { p256dh: "x", auth: "y" } });
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), at8 = Date.parse(day + "T01:00:00Z");
  sent.length = 0; await fetch(BASE + `/cdn-cgi/local/scheduled?cron=*/5+*+*+*+*&time=${at8}`); await new Promise((r) => setTimeout(r, 1000));
  const mMsgs = sent.filter((m) => String(m.chat_id) === "6161");
  ok(mMsgs.length === 1 && mMsgs[0].text === "<b>🍳 มื้อเช้า</b> · 08:00" && mMsgs[0].parse_mode === "HTML" && mMsgs[0].photo === "https://wg.test/img/tg/m1-due.jpg?v=2", "cron 08:00: linked M gets breakfast once, via Telegram, as the card image");
  const sq = (q) => JSON.parse(execFileSync("npx", ["wrangler", "d1", "execute", "fuel-lift-log", "--local", "--json", "--command", q], { encoding: "utf8", env: { ...process.env, WRANGLER_HIDE_BANNER: "true" } }))[0].results;
  const mid = (await mm("/api/auth/status")).j.me.id, nid = (await nn("/api/auth/status")).j.me.id;
  const keys = sq(`SELECT key FROM sent WHERE key LIKE '%-${day}-m1'`).map((r) => r.key);
  ok(keys.includes(`${mid}-${day}-m1`) && keys.includes(`${nid}-${day}-m1`), "cron 08:00: both reminders claimed once (M by Telegram, N by web push)");
  ok(sent.filter((m) => /มื้อเช้า/.test(m.text)).every((m) => ["6161", "7777", "8888"].includes(String(m.chat_id))), "cron 08:00: Telegram breakfast only to linked chats");
  sent.length = 0; await fetch(BASE + `/cdn-cgi/local/scheduled?cron=*/5+*+*+*+*&time=${at8}`); await new Promise((r) => setTimeout(r, 800));
  ok(!sent.some((m) => String(m.chat_id) === "6161"), "cron 08:00 again: not sent twice");
  // "✅ eaten" button; each reminder is sent once, at its time, ticked or not
  const kb = mMsgs[0].reply_markup.inline_keyboard[0];
  ok(kb.length === 2 && kb[0].text === "✅ กินแล้ว" && kb[0].callback_data === `eat:${day}:m1` && /\?go=food$/.test(kb[1].web_app.url), "meal reminder: ✅ eaten + open-app buttons");
  const cron = async (ms) => { sent.length = 0; calls.length = 0; await fetch(BASE + `/cdn-cgi/local/scheduled?cron=*/5+*+*+*+*&time=${ms}`); await new Promise((r) => setTimeout(r, 900)); };
  for (const m of [5, 10, 65]) { await cron(at8 + m * 60e3);
    ok(!calls.some(([k]) => /^send|^delete/.test(k)), `${m} min after breakfast, not ticked: no reminder sent or deleted`); }
  const cb = (from, data) => hook({ update_id: 9, callback_query: { id: "cq" + from, from: { id: from }, data, message: { message_id: 76, chat: { id: from, type: "private" }, text: "🍳 มื้อเช้า" } } });
  const tapPhoto = (from, data) => hook({ update_id: 10, callback_query: { id: "cp" + from, from: { id: from }, data, message: { message_id: 77, chat: { id: from, type: "private" }, photo: [{ file_id: "x" }], caption: "x" } } });
  const tap = await cb(6161, `eat:${day}:m1`);
  ok(tap.j.method === "answerCallbackQuery" && tap.j.text === "บันทึกแล้ว ✓", "tap ✅: answered in the webhook response");
  const ed = calls.find(([m]) => m === "editMessageText");
  ok(ed && ed[1].message_id === 76 && /✅ กินแล้ว \d\d:\d\d$/.test(ed[1].text) && !(ed[1].reply_markup && ed[1].reply_markup.inline_keyboard[0].some((b) => b.callback_data)), "tap ✅: message shows the time, eaten button gone");
  const fday = async () => ((await mm("/api/docs")).j.find((x) => x.id === "f-" + day) || {}).value;
  const fv = await fday();
  ok(fv && fv.done && fv.done.m1 === true && fv.tgDone && fv.tgDone.m1 > 0, "tap ✅: breakfast ticked in the app's day");
  calls.length = 0; ok((await tapPhoto(6161, `eat:${day}:m1`)).j.text === "ติ๊กไว้แล้ว ✓", "tap ✅ again: already ticked");
  const em = calls.find(([m]) => m === "editMessageMedia");
  ok(em && em[1].message_id === 77 && em[1].media.media === "https://wg.test/img/tg/m1-done.jpg?v=2" && /✅ กินแล้ว \d\d:\d\d$/.test(em[1].media.caption), "tap ✅ on a card: it becomes the eaten card");
  ok((await cb(6161, `eat:${day}:zz`)).j.text === "ปุ่มนี้ใช้ไม่ได้แล้ว" && (await cb(5555, `eat:${day}:m1`)).j.text === "ปุ่มนี้ใช้ไม่ได้แล้ว", "tap ✅: unknown meal / unlinked user refused");
  await cb(6161, `eat:${day}:m2`); await cron(at8 + 4.5 * 3600e3);
  ok(!sent.some((m) => String(m.chat_id) === "6161") && sq(`SELECT key FROM sent WHERE key = '${nid}-${day}-m2'`).length === 1, "lunch ticked before 12:30: not reminded (N, not ticked, is)");
  // an app that has not loaded the Telegram tick cannot drop it; once it has, its own undo wins
  await mm(`/api/docs/f-${day}`, { date: day, done: { v1: true }, tags: {} }, "PUT");
  const v1 = await fday();
  ok(v1.done && v1.done.m1 === true && v1.done.v1 === true, "stale app save keeps the Telegram tick");
  await mm(`/api/docs/f-${day}`, { date: day, done: { v1: true }, tags: {}, tgDone: v1.tgDone }, "PUT");
  const v2 = await fday();
  ok(!(v2.done && v2.done.m1) && v2.done.v1 === true, "app that saw the tick can untick it");
  // Telegram refuses the photo → the reminder still arrives as text (HTML, same buttons)
  failPhoto = true; await cron(at8 + 7 * 3600e3); failPhoto = false;   // 15:00 afternoon snack
  const fb = sent.filter((m) => String(m.chat_id) === "6161" && !m.photo && m.text.includes("🥤"));
  ok(calls.some(([m, j]) => m === "sendPhoto" && String(j.chat_id) === "6161") && fb.length === 1 && fb[0].parse_mode === "HTML" && fb[0].text.startsWith("<b>🥤 มื้อบ่าย</b> · 15:00\nIso Soy")
    && fb[0].reply_markup.inline_keyboard[0][0].callback_data === `eat:${day}:m3`, "photo refused → text reminder with the same buttons");
  // a "late" day moves dinner to 18:00: the card shows that time
  const cur = await fday(); await mm(`/api/docs/f-${day}`, { ...cur, tags: { late: true } }, "PUT");
  await cron(at8 + 10 * 3600e3);
  const dn = sent.find((m) => String(m.chat_id) === "6161" && m.text.includes("🍽️"));
  ok(dn && dn.photo === "https://wg.test/img/tg/m4-due-late.jpg?v=2" && dn.text.endsWith("· 18:00"), "late day: dinner at 18:00 with the 18:00 card");
  await cron(at8 + 11 * 3600e3); ok(!sent.some((m) => String(m.chat_id) === "6161"), "late day: no second dinner reminder at 19:00");
  { const r = await fetch(BASE + "/img/tg/m1-due.jpg"); ok(r.status === 200 && /image\/jpeg/.test(r.headers.get("content-type") || ""), "card images are served for Telegram to fetch"); }
  // own meal plan: its times and names, not the default menu's
  {
    const pp = jar(), at = (hhmm) => Date.parse(`${day}T${hhmm}:00+07:00`), PM = (id, time, name, k, items = []) => ({ id, time, name, k, p: 20, items });
    const plan = (meals) => pp("/api/docs/settings", { progs: {}, mealplan: { k: 2000, p: 100, meals } }, "PUT"), mine = () => sent.filter((m) => String(m.chat_id) === "5151");
    ok((await pp("/api/auth/signup", { email: email("p"), password: "password-p", name: "Pea" })).s === 200 && (await start(5151, "/start " + (await codeOf(pp)))).s === 200, "tg: P linked");
    ok((await plan([PM("m1", "08:00", "เช้า", 500), PM("m2", "12:30", "กลางวัน", 600), PM("m3", "16:00", "ว่างบ่าย", 300, ["โยเกิร์ต <1 ถ้วย>"]), PM("m4", "19:30", "เย็น", 600)])).s === 200, "P saves a 4-meal plan");
    const qq = jar(); await qq("/api/auth/signup", { email: email("q"), password: "password-q", name: "Cue" }); await qq("/api/push/subscribe", { endpoint: "https://push.example/q", keys: { p256dh: "x", auth: "y" } });
    ok((await fetch(BASE + "/api/tg")).status === 401 && (await qq("/api/tg")).j.push === true && (await pp("/api/tg")).j.push === false, "GET /api/tg says whether web push is on for the account");
    await qq(`/api/docs/f-${day}`, null, "PUT"); await qq("/api/docs/settings", { lang: "en", mealplan: { meals: "junk" } }, "PUT");   // odd data in one account must not stop the others
    for (const t of ["08:15", "15:00", "19:00", "19:15"]) { await cron(at(t)); ok(mine().length === 0, `own plan: nothing at ${t} (default menu's time)`); }
    await cron(at("16:00")); const sn = mine();
    ok(sn.length === 1 && sn[0].text === "<b>🍽️ มื้อว่างบ่าย</b> · 16:00\nโยเกิร์ต &lt;1 ถ้วย&gt;\n300 kcal · โปรตีน 20 g" && sn[0].photo === "https://wg.test/img/tg/meal-due.jpg?v=2", "own plan 16:00: name, time and food with the general card");
    const data = sn[0].reply_markup.inline_keyboard[0][0].callback_data; ok(/^eat:\d{4}-\d\d-\d\d:m3:\w+$/.test(data), "own plan: the button names the meal");
    await cron(at("16:00")); ok(mine().length === 0, "own plan: sent once");
    // plan changed during the day: m3 is dinner now. The old button must not tick it, and its own reminder still goes out
    await plan([PM("m1", "08:00", "เช้า", 500), PM("m2", "12:30", "กลางวัน", 600), PM("m3", "18:30", "เย็น", 600)]);
    ok((await cb(5151, data)).j.text === "ปุ่มนี้ใช้ไม่ได้แล้ว" && !((await pp("/api/docs")).j.some((x) => x.id === "f-" + day)), "button of a meal no longer in the plan: refused, nothing ticked");
    ok((await cb(5151, `eat:${day}:m3`)).j.text === "ปุ่มนี้ใช้ไม่ได้แล้ว" && !((await pp("/api/docs")).j.some((x) => x.id === "f-" + day)), "button of the default 15:00 meal: cannot tick dinner either");
    await cron(at("18:30")); const di = mine(); ok(di.length === 1 && di[0].text.startsWith("<b>🍽️ มื้อเย็น</b> · 18:30"), "same id, another meal: reminded");
    calls.length = 0; ok((await tapPhoto(5151, di[0].reply_markup.inline_keyboard[0][0].callback_data)).j.text === "บันทึกแล้ว ✓", "own plan: ✅ ticks it");
    const e2 = calls.find(([m]) => m === "editMessageMedia"); ok(e2 && e2[1].media.media === "https://wg.test/img/tg/meal-done.jpg?v=2" && e2[1].media.caption.startsWith("<b>🍽️ มื้อเย็น</b> · ✅"), "own plan: the card turns into the eaten card");
    ok((await pp("/api/docs")).j.find((x) => x.id === "f-" + day).value.done.m3 === true, "own plan: dinner ticked in the app's day");
    await pp(`/api/docs/f-${day}`, { date: day, done: { m2: true }, tags: {} }, "PUT"); await cron(at("12:30")); ok(mine().length === 0, "own plan: ticked before its time → not reminded");
    for (const n of ["meal-due", "meal-done", "vit-due", "vit-done", "meal-due-en", "meal-done-en", "vit-due-en", "vit-done-en"]) { const r = await fetch(`${BASE}/img/tg/${n}.jpg`); ok(r.status === 200 && /image\/jpeg/.test(r.headers.get("content-type") || ""), `card ${n} is served`); }
  }
  await mm("/api/tg?lang=en"); const lr = sq(`SELECT lang FROM tg WHERE tid = '6161'`); ok(lr[0] && lr[0].lang === "en", "the app's language becomes the bot's language");
  mock.close();
}
console.log("API PASS");
