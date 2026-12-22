/* home-figure.js — Today, "muscle figure" hero (user-approved mock tab 25, 2026-12-10).
   Big body figure (front / back toggle) tinted by recovery %, plus the 8 least-recovered muscles as a list.
   Tap a row → that muscle is highlighted on the figure (and the side flips). A button starts today's next planned workout.
   Loads after home-quest.js and wraps renderHome(). The train / eat cards stay in the DOM (hidden by CSS) so their
   handlers keep working; the body card (details always open) stays under the hero.
   Only shown for today's day view, not "this week" / past days (recPct() is "now"-based).
   Figure art: /img/mus-base.png is front + back side by side (420x647); one half is shown per side. Masks: /img/mus/<m>.png. */
(() => {
  if (typeof renderHome !== "function") return;
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const W0 = 420, H0 = 647, H = 330, HW = Math.round(W0 * H / H0 / 2), LIST_N = 8;
  const BACK_ONLY = new Set(["rear", "lats", "lowback", "tri", "glute", "ham"]);   // muscles only visible from behind; the rest show from the front
  const view = { side: "f", sel: "" };   // survives re-renders (weigh-in etc.)

  const orig = renderHome;
  window.renderHome = function () { const r = orig.apply(this, arguments); try { figure(); } catch (e) { console.error(e); } return r; };

  // today's workout is saved: what was done, with the log and the share card one tap away
  function doneCard(ls) {
    const sets = ls.flatMap(l => Object.values(l.ex || {}).flat()), vol = Math.round(sets.reduce((a, s) => a + setVol(s), 0)), min = Math.round(ls.reduce((a, l) => a + (+l.dur || 0), 0) / 60);
    const c = document.createElement("div"); c.className = "vk-sum";
    c.innerHTML = `<p class="vk-sh"><span aria-hidden="true">✓</span> ${L("วันนี้เล่นแล้ว", "Done today")} · <b>${esc([...new Set(ls.map(l => l.pn || progName(l.prog)))].join(", "))}</b></p>
      <div class="vk-sn"><span><b>${sets.length}</b><small>${nU(sets.length, "เซ็ต").replace(/^\S+\s/, "")}</small></span>${vol ? `<span><b>${vol.toLocaleString()}</b><small>kg</small></span>` : ""}${min ? `<span><b>${min}</b><small>${t("นาที")}</small></span>` : ""}</div>
      <div class="vk-sa"><button type="button" data-sum="log">${L("ดูบันทึก", "View log")} ›</button><button type="button" data-sum="share">${L("แชร์", "Share")} ›</button></div>`;
    c.addEventListener("click", e => { const b = e.target.closest("[data-sum]"); if (!b) return; e.stopPropagation(); if (b.dataset.sum === "share") openShare(ls[ls.length - 1]); else location.hash = "stats"; });
    return c;
  }

  function figure() {
    const box = document.getElementById("v-home"); if (!box) return;
    box.querySelectorAll(".vk").forEach(e => e.remove());
    box.classList.remove("hq-c");   // every render starts with the old cards visible; the class returns only once the hero is in
    const week = typeof homeSeg !== "undefined" && homeSeg === "week";
    if (week || DAY !== TODAY) return;

    const R = recPct(), hist = REC_ORDER.filter(m => R[m]);
    const st = m => R[m] ? recState(R[m]) : 0;
    const pc = m => (!R[m] || st(m) === 4) ? 100 : R[m].pct;   // never trained / neglected = fully rested
    const col = m => REC_C[R[m] ? st(m) : 3];                  // read live: the palette is a setting
    const nRec = hist.filter(m => [1, 2].includes(st(m))).length, nRdy = REC_ORDER.length - nRec;
    const sc = hist.length ? Math.round(hist.reduce((a, m) => a + pc(m), 0) / hist.length) : 100;
    let nxQ = null; try { nxQ = planList().filter(q => PROGS[q] && !planItemDone(q))[0] || null; } catch (e) {}

    const wip = picked && !draft.fromHist && PROGS[cur] && inProg(cur) ? cur : null;   // a workout is running: carry on with it, never offer to start another
    const today = wip ? [] : logs.filter(l => l.date === TODAY);
    const fig = side => {
      const w = Math.round(W0 * H / H0);
      return `<span class="vk-fig" style="width:${HW}px;height:${H}px"><span class="vk-in" style="width:${w}px;height:${H}px;margin-left:${side === "b" ? -HW : 0}px"><img src="/img/mus-base.png" alt="">${MUS_KEYS.map(m => `<i data-m="${m}" style="background:${col(m)};-webkit-mask-image:url(/img/mus/${m}.png);mask-image:url(/img/mus/${m}.png)"></i>`).join("")}<img class="vk-l" src="/img/mus-base.png" alt=""></span></span>`;
    };
    const order = REC_ORDER.slice().sort((a, b) => pc(a) - pc(b) || REC_ORDER.indexOf(a) - REC_ORDER.indexOf(b)).slice(0, LIST_N);
    if (view.sel && !order.includes(view.sel)) view.sel = "";   // the selected muscle left the list: nothing to clear it with, so drop it
    const rows = order.map(m => `<button type="button" class="vk-r" data-m="${m}"><i class="vk-d" style="background:${col(m)}"></i><span class="vk-n">${esc(t(MUS_NAME[m]))}</span><b>${pc(m)}%</b><span class="vk-bar"><i style="width:${pc(m)}%;background:${col(m)}"></i></span></button>`).join("");
    const seg = (s, lbl) => `<button type="button" data-side="${s}">${lbl}</button>`;

    const sec = document.createElement("section"); sec.className = "vk";
    sec.innerHTML = `<div class="vk-hd"><div class="vk-ti"><b>${L("พร้อมเล่น", "Ready")} ${sc}%</b><small>${hist.length ? `${nRec ? `${L("ยังฟื้น", "Recovering")} ${nRec} ${L("ส่วน", "areas")} · ` : ""}${L("พร้อม", "Ready")} ${nRdy} ${L("ส่วน", "areas")}` : L("ยังไม่มีประวัติ — เล่นครั้งแรกแล้วจะเห็นว่ากล้ามส่วนไหนพร้อม", "No history yet — after your first workout you will see which muscles are ready")}</small></div>
      <div class="vk-t" role="group" aria-label="${L("ด้านของหุ่น", "Figure side")}">${seg("f", L("หน้า", "Front"))}${seg("b", L("หลัง", "Back"))}</div></div>
      <div class="vk-bd"><div class="vk-stg" style="height:${H}px;width:${HW}px"><div class="vk-w vk-F">${fig("f")}</div><div class="vk-w vk-B">${fig("b")}</div></div>
      <div class="vk-ls">${rows}<small class="vk-hint">${L("แตะชื่อกล้ามเพื่อดูตำแหน่งบนหุ่น", "Tap a muscle to see it on the figure")}</small></div></div>
      ${nxQ && !wip ? `<button type="button" class="vk-pl${today.length ? " vk-more" : ""}" data-vk-start="${esc(nxQ)}"><span aria-hidden="true">▶</span><b>${L("เริ่ม", "Start")} ${esc(PROGS[nxQ].name)}</b></button>` : ""}`;

    const apply = () => {
      sec.dataset.side = view.side; sec.dataset.sel = view.sel;
      sec.querySelectorAll(".vk-t [data-side]").forEach(b => b.setAttribute("aria-pressed", b.dataset.side === view.side));
      sec.querySelectorAll(".vk-r").forEach(b => b.classList.toggle("on", b.dataset.m === view.sel));
      sec.querySelectorAll(".vk-in i").forEach(i => i.classList.toggle("on", !!view.sel && i.dataset.m === view.sel));
    };
    sec.addEventListener("click", e => {
      const sd = e.target.closest(".vk-t [data-side]"), r = e.target.closest(".vk-r"), go = e.target.closest("[data-vk-start]");
      if (sd) { view.side = sd.dataset.side; apply(); }
      else if (r) { const m = r.dataset.m; view.sel = view.sel === m ? "" : m; if (view.sel) view.side = BACK_ONLY.has(m) ? "b" : "f"; apply(); }
      else if (go) { location.hash = "gym"; try { startPlanItem(go.dataset.vkStart, true); } catch (x) { console.error(x); toast(t("เปิดโปรแกรมไม่สำเร็จ — เลือกจากแท็บออกกำลัง")); } }
    });
    apply();
    if (today.length) sec.prepend(doneCard(today));
    if (wip) { const p = woProgress(); sec.insertAdjacentHTML("afterbegin", `<button type="button" class="vk-pl vk-res" data-resume><span aria-hidden="true">▶</span><b>${L("เล่นต่อ", "Resume")} ${esc(PROGS[wip].name)}</b><small>${p.done}/${nU(p.total, "เซ็ต")}</small></button>`); }   // on top: it is the one thing to do now
    const body = box.querySelector(".hq-body");
    if (body) body.before(sec); else (box.querySelector("#home-cal") || box.firstElementChild).after(sec);
    box.classList.add("hq-c");   // hide the old train / eat cards only once the hero is in (a throw above must never leave Today blank)
  }
  try { if (document.getElementById("v-home")) figure(); } catch (e) {}
})();
