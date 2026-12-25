/* getting-started.js — new-user flow (user-approved, steps 3 + 4 + Stats empty state):
   - Today: "Getting started · n/5" checklist at the top; each item takes you where to do it; hides itself when done
     (or with Hide). Only for new accounts (fewer than 3 workouts logged).
   - First time in a workout: three tips, one at a time (weight & reps · tap the set number = rest timer · Finish). Tap = next, shown once.
   - Stats with nothing logged: one line explaining when the charts appear + a way to Train, instead of a page of zeros. */
(() => {
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* ---------- meal reminders: on = this account gets them on some device or in Telegram (GET /api/tg) ---------- */
  const remOn = () => !!(TG.linked || TG.push), remCan = () => remOn() || (TG.ready && !TG.off) || (pushCan() && !svcOff("push"));
  // this phone when it can, else (or when refused) Telegram
  const remGo = async () => { if (pushCan() && !svcOff("push") && !document.documentElement.classList.contains("tg")) { try { if (await pushEnable()) return; } catch (e) { toast(t("เปิดแจ้งเตือนไม่สำเร็จ")); } } if (TG.ready && !TG.off) openTg(); };
  let remWas = "";
  window.gsRemind = () => { const s = `${remCan()}${remOn()}`; if (s !== remWas) { remWas = s; checklist(); } };   // the answer comes after Today is drawn
  Object.assign(EN, { "เปิดแจ้งเตือนไม่สำเร็จ": "Couldn't turn reminders on" });

  /* ---------- checklist ---------- */
  const items = () => {
    const anyMeal = Object.values(typeof food !== "undefined" ? food : {}).some(d => d && d.done && Object.values(d.done).some(Boolean));
    const nextK = (() => { try { return planList().find(q => PROGS[q] && !isCardio(PROGS[q])); } catch (e) { return null; } })();
    return [
      { k: "plan", t: L("ตั้งแผนของคุณ", "Set up your plan"), s: "", done: typeof PROFILE !== "undefined" && !!PROFILE, go: () => openOnboarding() },
      { k: "wo", t: L("เล่น workout แรก", "Do your first workout"), s: nextK ? `${PROGS[nextK].name} · ~${estMin(PROGS[nextK])} ${t("นาที")}` : L("ที่แท็บ Train", "on the Train tab"), done: logs.length > 0, lead: true,
        go: () => { location.hash = "gym"; if (nextK) setTimeout(() => { try { startPlanItem(nextK, true); } catch (e) {} }, 80); } },
      { k: "meal", t: L("ติ๊กมื้อแรก", "Tick your first meal"), s: L("Eat → กด ✓ กินแล้ว", "Eat → tap ✓ Ate it"), done: anyMeal, go: () => { location.hash = "food"; } },
      ...(remCan() ? [{ k: "rem", t: L("เปิดเตือนมื้อ", "Turn on meal reminders"), s: L("เตือนตามเวลามื้อในแผนของคุณ", "at the meal times in your plan"), done: remOn(), go: remGo }] : []),
      { k: "bw", t: L("บันทึกน้ำหนัก", "Log your weight"), s: L("เพื่อดูความเปลี่ยนแปลง", "so we can track progress"), done: typeof BODY !== "undefined" && BODY.length > 0,
        go: () => { const w = document.querySelector("#v-home [data-weigh]"); if (w) w.click(); else try { openBodyLog(DAY, true); } catch (e) {} } },
      { k: "share", t: L("แชร์การ์ดแรก", "Share your first card"), s: L("หลังเล่นจบ", "after the workout"), done: ls.get("gs-shared") === "1",
        go: () => { const l = logs[logs.length - 1]; if (l) { try { openShare(l); } catch (e) {} } else toast(L("เล่น workout แรกก่อน แล้วแชร์ได้เลย", "Finish a workout first, then share it")); } },
    ];
  };
  const showList = () => ls.get("gs-hide") !== "1" && logs.length < 3 && !(typeof easyPlan === "function" && (easyPlan() || draft.easy));   // the easy first workout has the one card there is, also while it runs (easy-start.js)
  function checklist() {
    const box = document.getElementById("v-home"); if (!box) return;
    box.querySelector(".gs-card")?.remove();
    if (!showList()) return;
    const it = items(), n = it.filter(x => x.done).length; if (n === it.length) return;
    const c = document.createElement("section"); c.className = "gs-card";
    c.innerHTML = `<div class="gs-h"><span>${L("เริ่มต้นใช้งาน", "Getting started")} · ${n}/${it.length}</span><button type="button" class="gs-hide">${L("ซ่อน", "Hide")}</button></div>
      <span class="gs-bar"><i style="width:${(n / it.length * 100).toFixed(0)}%"></i></span>
      ${it.map(x => `<button type="button" class="gs-i${x.done ? " done" : ""}" data-gs="${x.k}"${x.done ? " disabled" : ""}><span class="gs-b"></span><span class="gs-t"><b>${x.t}</b>${x.s && !x.done ? `<small>${esc(x.s)}</small>` : ""}</span><span class="gs-go">${x.done ? "" : x.lead ? "▶" : "›"}</span></button>`).join("")}`;
    (box.querySelector("#home-cal") || box.firstElementChild).after(c);
    c.querySelector(".gs-hide").addEventListener("click", () => { ls.set("gs-hide", "1"); c.remove(); });
    c.querySelectorAll("[data-gs]").forEach(b => b.addEventListener("click", () => { const x = it.find(q => q.k === b.dataset.gs); if (x && !x.done) x.go(); }));
  }
  if (typeof openShare === "function") { const o = openShare; window.openShare = function () { ls.set("gs-shared", "1"); return o.apply(this, arguments); }; }
  document.addEventListener("DOMContentLoaded", () => {
    if (typeof renderHome !== "function") return;
    const o = renderHome; window.renderHome = function () { const r = o.apply(this, arguments); try { checklist(); } catch (e) { console.error(e); } return r; };
  });

  /* ---------- first workout: speech bubbles ---------- */
  function tips() {
    if (ls.get("tip-wo") === "1" || document.querySelector(".gs-tips")) return;
    if (typeof PROFILE === "undefined" || !PROFILE || logs.length) return;   // only a new account's very first workout
    const card = document.querySelector("#exs > .ex.pg-on"); if (!card || !card.getBoundingClientRect().height) return;
    if (!tips.scrolled) { tips.scrolled = 1; try { (typeof appScroll === "function" && appScroll() || document.scrollingElement).scrollTop = 0; } catch (e) {} setTimeout(tips, 250); return; }   // top bar + card in view first
    const now = () => document.querySelector("#exs > .ex.pg-on") || card;   // cards can be rebuilt while a tip is open: look the control up at each step
    const line = card.querySelector(".sets .st-val");   // list layout: the set line opens the set sheet (kg/reps boxes hidden, mock tab 75)
    const kg = () => now().querySelector(".sets .st-val") || now().querySelector('.sets [data-pad="kg"]') || now().querySelector(".sets .mk-pill") || now().querySelector(".sets");
    const tick = () => now().querySelector(".sets .st-num") || now().querySelector(".sets label");   // the set number is how a set is finished (tick-left.js)
    const fin = () => document.querySelector("#wo-top .wt-fin");
    const ov = document.createElement("div"); ov.className = "gs-tips"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", L("วิธีใช้", "How it works"));
    // one tip at a time, in the words the buttons really use; tap = next, ✕ = stop
    const steps = [
      [kg, line ? L("แตะเซ็ต ใส่น้ำหนักกับจำนวนครั้งที่ทำได้", "Tap a set to enter the weight & reps you did") : L("ใส่น้ำหนักกับจำนวนครั้งที่ทำได้", "Type the weight & reps you did"), true],
      [tick, L("เล่นจบเซ็ตแล้ว แตะเลขเซ็ตนี้ จับเวลาพักให้เอง", "Finished a set? Tap its number and the rest timer starts"), true],
      [fin, L("ครบทุกท่าแล้ว กด “จบ” ตรงนี้", "Done with everything? Tap “Finish” here"), true],
    ].filter(s => s[0]());
    let i = 0; const end = () => { ls.set("tip-wo", "1"); document.querySelectorAll(".gs-hi").forEach(x => x.classList.remove("gs-hi")); ov.remove(); };
    const step = () => {
      const [find, txt] = steps[i], r = (find() || now()).getBoundingClientRect(), last = i === steps.length - 1;
      const below = r.bottom + 180 < innerHeight, left = Math.min(Math.max(16, r.left - 20), innerWidth - 296), ax = Math.min(248, Math.max(16, r.left + r.width / 2 - left));   // tail points at the control
      ov.innerHTML = `<span class="gs-ring sel" style="top:${r.top - 4}px;left:${r.left - 4}px;width:${r.width + 8}px;height:${r.height + 8}px"></span>
        <div class="gs-bub gs-one${below ? " up" : ""}" style="${below ? `top:${r.bottom + 16}px` : `bottom:${innerHeight - r.top + 16}px`};left:${left}px;--ax:${ax.toFixed(0)}px"><p>${txt}</p>
        <div class="gs-nav"><small>${i + 1}/${steps.length}</small>${last ? "" : `<button type="button" data-gsx>${L("ข้าม", "Skip")}</button>`}<button type="button" class="gs-nx" data-gsn>${last ? L("เริ่มเล่น", "Let's go") : L("ต่อไป", "Next")}</button></div></div>`;
      ov.querySelector("[data-gsn]").focus({ preventScroll: true });
    };
    ov.addEventListener("click", e => { if (e.target.closest("[data-gsx]") || i >= steps.length - 1) { end(); return; } i++; step(); });
    step();
    document.body.appendChild(ov);
  }
  window.gsTips = tips;
  if (typeof startPlanItem === "function") {
    const o = startPlanItem; window.startPlanItem = function () { const r = o.apply(this, arguments); setTimeout(() => { try { tips(); } catch (e) { console.error(e); } }, 700); return r; };
  }

  /* ---------- Stats with nothing logged ---------- */
  function statsEmpty() {
    const v = document.getElementById("v-stats"); if (!v) return;
    const empty = !logs.length;
    v.classList.toggle("st-empty", empty);
    let e = v.querySelector(".gs-stats");
    if (!empty) { e?.remove(); return; }
    if (e && e.dataset.l !== lang) { e.remove(); e = null; }   // language switched
    if (!e) { e = document.createElement("div"); e.className = "gs-stats"; e.dataset.l = lang;
      e.innerHTML = `<b>${L("กราฟจะขึ้นหลังเล่น workout แรก", "Your charts appear after your first workout")}</b><small>${L("ทุกเซ็ตที่บันทึกจะกลายเป็นวอลุ่ม, 1RM และกล้ามที่ได้เล่นในหน้านี้", "Every set you log turns into volume, 1RM and muscles worked here")}</small><button type="button" class="gs-gotrain">▶ ${L("ไปที่ Train", "Go to Train")}</button>`;
      e.querySelector(".gs-gotrain").addEventListener("click", () => { location.hash = "gym"; });
      const s = v.querySelector(".st-pane[data-pane=\"train\"]") || v.firstElementChild; s.before(e); }
  }
  window.addEventListener("hashchange", () => { try { statsEmpty(); } catch (e) {} });
  document.addEventListener("DOMContentLoaded", () => { try { statsEmpty(); } catch (e) {} });
  window.gsRefresh = () => { try { checklist(); statsEmpty(); } catch (e) {} };
})();
