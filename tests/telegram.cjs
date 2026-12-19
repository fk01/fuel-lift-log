// Telegram (mock tab 79): More › Telegram row + sheet (link, days + time, test, unlink), push row hand-over,
// Mini App mode (SDK only when launched from Telegram, back button, closing confirmation, sign-in). Run: node tests/telegram.cjs
const { chromium } = require("playwright");
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve("public"), types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", json: "application/json" };
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  const f = path.join(root, q.url === "/" || q.url.startsWith("/?") ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[f.split(".").pop()] || "text/html" }); r.end(d); });
});
// a stand-in for telegram-web-app.js: records calls, parses the launch hash like the real one
const SDK = `(()=>{const h=new URLSearchParams(location.hash.slice(1)),calls=window.__tg=[];const rec=n=>(...a)=>{calls.push(n);};
  const bb={_cb:null,isVisible:false,show(){this.isVisible=true;calls.push("back.show")},hide(){this.isVisible=false;calls.push("back.hide")},onClick(f){this._cb=f}};
  window.Telegram={WebApp:{initData:h.get("tgWebAppData")||"",version:"8.0",isVersionAtLeast:v=>parseFloat(v)<=8,ready:rec("ready"),expand:rec("expand"),
    disableVerticalSwipes:rec("disableVerticalSwipes"),enableClosingConfirmation:rec("closeConfirm.on"),disableClosingConfirmation:rec("closeConfirm.off"),
    viewportStableHeight:700,onEvent:rec("onEvent"),openTelegramLink:u=>calls.push("openTelegramLink:"+u),BackButton:bb}};})();`;
(async () => {
  await new Promise(res => srv.listen(0, "127.0.0.1", res));
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch(), fails = [];
  const fresh = async (o = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [], api = [], sdk = [], loads = [];
    p.on("request", q => { if (q.resourceType() === "document" && q.frame() === p.mainFrame()) loads.push(1); });
    p.on("pageerror", e => errs.push(e.message));
    const st = { ready: o.ready !== false, linked: !!o.linked, username: "fk01", days: o.days || [], time: "18:00" };
    await p.route("https://telegram.org/**", r => { sdk.push(r.request().url()); r.fulfill({ contentType: "text/javascript", body: SDK }); });
    await p.route("**/api/**", async r => {
      const u = new URL(r.request().url()), m = r.request().method(), body = r.request().postData();
      api.push(m + " " + u.pathname + (body ? " " + body : "")); if (u.pathname === "/api/tg/link") api.linkLoad = loads.length;
      const j = (v, s) => r.fulfill({ status: s || 200, contentType: "application/json", body: JSON.stringify(v) });
      if (u.pathname === "/api/auth/status") return j({ me: o.signedOut ? null : { id: "u1", name: "Fk", owner: true }, googleClientId: "", legacy: false });
      if (u.pathname === "/api/docs") return j([]);
      if (u.pathname === "/api/tg" && m === "GET") return j(st);
      if (u.pathname === "/api/tg/code") return o.codeFails ? j({ error: "x" }, 502) : j({ url: "https://t.me/wg_bot?start=CODE1234567890ABCD" });
      if (u.pathname === "/api/tg/prefs") { const v = JSON.parse(body); st.days = v.days; st.time = v.time; return j({ ok: true }); }
      if (u.pathname === "/api/tg/test") return o.blocked ? (st.linked = false, j({ unlinked: true }, 410)) : j({ ok: true });
      if (u.pathname === "/api/tg" && m === "DELETE") { st.linked = false; return j({ ok: true }); }
      if (u.pathname === "/api/tg/auth") return j(o.authLinked ? { ok: true } : { linked: false });
      if (u.pathname === "/api/tg/link") return j({ ok: true });
      return j({});
    });
    await p.addInitScript(([l, noUid]) => { localStorage.setItem("scheme", "4"); if (!localStorage.getItem("lang")) localStorage.setItem("lang", l); if (!noUid) localStorage.setItem("uid", "u1"); }, [o.lang || "en", !!o.noUid]);
    await p.goto(base + (o.url || ""));
    await p.waitForFunction(() => typeof openTg === "function" && document.querySelector("link[data-telegram]"), null, { timeout: 15000 });
    await p.waitForTimeout(600);
    return { p, ctx, errs, api, sdk, st, loads };
  };
  const tc = async (name, o, fn) => { const w = await fresh(o); try { await fn(w); if (w.errs.length) throw new Error("page errors: " + w.errs.join(" | ")); console.log("ok", name); }
    catch (e) { fails.push(name); console.log("FAIL", name, "→", e.message.split("\n")[0]); } finally { await w.ctx.close(); } };
  const openMore = async p => { await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "more"; }); await p.waitForTimeout(300); };
  const tgRow = '#v-more [data-act="tg"]';

  await tc("no bot set up: no Telegram row, no request to telegram.org", { ready: false }, async ({ p, sdk }) => {
    await openMore(p);
    assert.equal(await p.locator(tgRow).isVisible(), false);
    assert.equal(sdk.length, 0);
  });

  await tc("row: Not linked + Link, sits above Notifications, 44px+", {}, async ({ p, sdk }) => {
    await openMore(p);
    const row = p.locator(tgRow); assert.ok(await row.isVisible());
    assert.equal((await p.textContent("#tg-state")).trim(), "Not linked");
    assert.equal((await p.textContent("#tg-mc")).trim(), "Link");
    assert.equal(await p.evaluate(() => document.querySelector('#v-more [data-act="tg"]').nextElementSibling.dataset.act), "push");
    assert.ok((await row.boundingBox()).height >= 44);
    assert.equal(sdk.length, 0, "web mode never loads the Telegram SDK");
  });

  await tc("unlinked sheet: steps + a real t.me link with a one-time code", {}, async ({ p, api }) => {
    await openMore(p); await p.click(tgRow);
    await p.waitForSelector("#gen-body #tg-link[href]");
    assert.equal(await p.getAttribute("#tg-link", "href"), "https://t.me/wg_bot?start=CODE1234567890ABCD");
    assert.equal(await p.getAttribute("#tg-link", "target"), "_blank");
    assert.equal(await p.locator("#gen-body .tg-steps li").count(), 3);
    assert.ok(api.some(x => x.startsWith("POST /api/tg/code")));
    const bx = await p.locator("#tg-link").boundingBox(); assert.ok(bx.height >= 44 && bx.x >= 0 && bx.x + bx.width <= 390);
  });

  await tc("code request fails: button turns into Try again (no dead link)", { codeFails: true }, async ({ p }) => {
    await openMore(p); await p.click(tgRow);
    await p.waitForFunction(() => document.querySelector("#tg-link")?.dataset.retry === "1");
    assert.equal(await p.getAttribute("#tg-link", "href"), null);
    assert.equal((await p.textContent("#tg-link")).trim(), "Retry");
  });

  await tc("linked: @name, push row hands over to Telegram", { linked: true }, async ({ p }) => {
    await openMore(p);
    assert.equal((await p.textContent("#tg-state")).trim(), "Linked · @fk01");
    assert.equal((await p.textContent("#tg-mc")).trim(), "›");
    await p.waitForFunction(() => document.getElementById("push-state").textContent === "Sent via Telegram instead");
    assert.equal(await p.locator("#push-on").isVisible(), false);
  });

  await tc("linked sheet: weekday chips + time save, line explains, Thai", { linked: true, lang: "th" }, async ({ p, api, st }) => {
    await openMore(p); await p.click(tgRow); await p.waitForSelector("#gen-body .tg-st");
    assert.equal(await p.locator("#gen-body [data-days] .chip").count(), 7);
    assert.match(await p.textContent("#tg-line"), /ยังไม่เลือกวัน/);
    await p.click('#gen-body [data-days] .chip[data-d="1"]'); await p.click('#gen-body [data-days] .chip[data-d="5"]');
    assert.equal(await p.getAttribute('#gen-body [data-days] .chip[data-d="1"]', "aria-pressed"), "true");
    await p.fill("#tg-time", "06:20"); await p.dispatchEvent("#tg-time", "change");
    assert.equal(await p.inputValue("#tg-time"), "06:15", "snaps to the 15-minute cron");
    await p.waitForFunction(() => true); await p.waitForTimeout(800);
    assert.deepEqual(st.days, [1, 5]); assert.equal(st.time, "06:15");
    assert.ok(api.some(x => x.startsWith("PUT /api/tg/prefs") && x.includes('"lang":"th"')));
    assert.match(await p.textContent("#tg-line"), /ทุก จ ศ เวลา 06:15/);
    const chip = await p.locator('#gen-body [data-days] .chip').first().boundingBox(); assert.ok(chip.height >= 44);
    const bg = await p.$eval('#gen-body [data-days] .chip[data-d="1"]', e => getComputedStyle(e).backgroundColor);
    assert.equal(bg, "rgb(255, 201, 60)", "picked day is yellow");
  });

  await tc("linked sheet: Send a test; Unlink asks first, then falls back", { linked: true }, async ({ p, api }) => {
    await openMore(p); await p.click(tgRow); await p.waitForSelector("#gen-body .tg-st");
    await p.click("#tg-test"); await p.waitForTimeout(300);
    assert.ok(api.some(x => x.startsWith("POST /api/tg/test")));
    await p.click("#tg-off"); await p.waitForSelector("#cf-sheet:not([hidden])");
    await p.locator("#cf-sheet button", { hasText: "Unlink" }).click(); await p.waitForTimeout(300);
    assert.ok(api.some(x => x.startsWith("DELETE /api/tg")));
    assert.equal((await p.textContent("#tg-state")).trim(), "Not linked");
  });

  await tc("test send finds the bot blocked: unlinked and told", { linked: true, blocked: true }, async ({ p }) => {
    await openMore(p); await p.click(tgRow); await p.waitForSelector("#gen-body .tg-st");
    await p.click("#tg-test"); await p.waitForTimeout(400);
    assert.equal((await p.textContent("#tg-state")).trim(), "Not linked");
    assert.equal(await p.locator("#gen-sheet").isHidden(), true);
  });

  const LAUNCH = "?go=gym#tgWebAppData=" + encodeURIComponent("user=%7B%22id%22%3A42%7D&auth_date=1&hash=ab") + "&tgWebAppVersion=8.0";
  await tc("Mini App: SDK loaded, ready/expand/no vertical swipes, URL cleaned, ?go= tab, signs in with initData", { url: LAUNCH, authLinked: true }, async ({ p, sdk, api }) => {
    assert.equal(sdk.length, 1);
    const calls = await p.evaluate(() => window.__tg);
    for (const c of ["ready", "expand", "disableVerticalSwipes"]) assert.ok(calls.includes(c), c);
    assert.equal(await p.evaluate(() => location.hash), "#gym");
    assert.equal(await p.evaluate(() => location.search), "");
    assert.ok(await p.evaluate(() => document.documentElement.classList.contains("tg")));
    assert.equal(await p.evaluate(() => document.documentElement.style.getPropertyValue("--app-h")), "700px");
    assert.ok(api.some(x => x.startsWith("POST /api/tg/auth") && x.includes("tgWebAppData") === false && x.includes("auth_date")));
  });

  await tc("Mini App: Back closes the sheet first, then goes back a tab", { url: LAUNCH, linked: true }, async ({ p }) => {
    await p.evaluate(() => { document.getElementById("login").hidden = true; location.hash = "food"; }); await p.waitForTimeout(200);
    await p.evaluate(() => { location.hash = "more"; }); await p.waitForTimeout(200);
    await p.click(tgRow); await p.waitForSelector("#gen-sheet:not([hidden]) .tg-sh");
    assert.ok(await p.evaluate(() => Telegram.WebApp.BackButton.isVisible));
    await p.evaluate(() => Telegram.WebApp.BackButton._cb()); await p.waitForTimeout(200);
    assert.equal(await p.locator("#gen-sheet").isHidden(), true, "sheet closed");
    assert.equal(await p.evaluate(() => location.hash), "#more", "still on More");
    await p.evaluate(() => Telegram.WebApp.BackButton._cb()); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => location.hash), "#food");
  });

  await tc("Mini App: closing confirmation only while a workout is running", { url: LAUNCH, linked: true }, async ({ p }) => {
    await p.waitForTimeout(1200);
    assert.ok((await p.evaluate(() => window.__tg)).includes("closeConfirm.off"));
    await p.evaluate(() => { picked = true; }); await p.waitForTimeout(1300);
    assert.equal((await p.evaluate(() => window.__tg)).filter(c => c.startsWith("closeConfirm")).pop(), "closeConfirm.on");
    await p.evaluate(() => { picked = false; });
  });

  await tc("Mini App, Telegram not linked yet: sign-in then auto-link", { url: LAUNCH }, async ({ p, api }) => {
    await p.waitForTimeout(400);
    assert.ok(api.some(x => x.startsWith("POST /api/tg/auth")));
    assert.ok(api.some(x => x.startsWith("POST /api/tg/link")), "linked after boot with a signed-in account");
  });

  await tc("Mini App, first sign-in on this device (boot reloads): auto-link still happens, once", { url: LAUNCH, noUid: true }, async ({ p, api, loads }) => {
    await p.waitForFunction(() => localStorage.getItem("uid") === "u1", null, { timeout: 10000 });
    await p.waitForTimeout(1500);
    assert.equal(api.filter(x => x.startsWith("POST /api/tg/link")).length, 1);
    assert.ok(loads.length >= 2 && api.linkLoad === loads.length, `linked on the page after the reload (loads ${loads.length}, link at ${api.linkLoad}, api ${api.filter(x=>!x.includes("docs")).join(", ")})`);
    assert.equal(await p.evaluate(() => sessionStorage.getItem("tglink")), null, "flag cleared after the server answered");
  });

  await tc("linked: the Notifications row opens the Telegram sheet (web push stays off)", { linked: true }, async ({ p, api }) => {
    await openMore(p); await p.waitForFunction(() => document.querySelector('#v-more [data-act="push"]').classList.contains("tg-via"));
    await p.click('#v-more [data-act="push"]'); await p.waitForSelector("#gen-sheet:not([hidden]) .tg-sh");
    assert.ok(!api.some(x => x.includes("/api/push/")));
  });

  await tc("language switch redraws the Telegram texts", { linked: true }, async ({ p }) => {
    await openMore(p); assert.equal((await p.textContent("#tg-state")).trim(), "Linked · @fk01");
    await p.click('#v-more [data-act="lang"]'); await p.waitForTimeout(300);
    assert.equal((await p.textContent("#tg-state")).trim(), "เชื่อมแล้ว · @fk01");
    assert.equal(await p.textContent("#push-state"), "ส่งทาง Telegram แทน");
  });

  await b.close(); srv.close();
  if (fails.length) { console.log(`telegram: ${fails.length} FAILED`); process.exit(1); }
  console.log("telegram: all passed");
})();
