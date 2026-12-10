/* home-coach.js — Today, design J "โค้ชสรุป" (user choice, mock tab 20).
   Last session summary + 4 short coaching rows: lift to add weight to, protein left, weigh-in, recovering muscle.
   Loads after home-quest.js and wraps renderHome(). The train / eat cards stay in the DOM (hidden by CSS)
   so their handlers keep working; the body card stays visible under the rows. Only shown for today's day view, not "this week" / past days.
   Weight rule (user, 2026-12-10): every recorded set of a lift reached 8 reps → add 2.5 kg next time; otherwise repeat the weight. */
(() => {
  if (typeof renderHome !== "function") return;
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const NEED = typeof UP_REPS === "number" ? UP_REPS : 8, STEP = 2.5;   // UP_REPS lives in workout.js (shared with the workout hint)
  const r1 = v => Math.round(v * 10) / 10;

  // Pick the lift to show from the last session: the first one that earns +STEP, else the first one with a weight (repeat it).
  function coachPick(l) {
    if (!l || !l.ex) return null;
    let rep = null;
    for (const [id, s] of Object.entries(l.ex)) {
      const w = (s || []).filter(x => x.ok !== false && +x.reps > 0);
      if (!w.length) continue;
      const kg = Math.max(...w.map(x => +x.kg || 0));
      if (!(kg > 0)) continue;   // bodyweight: nothing to add
      const up = w.every(x => +x.reps >= NEED), r = { id, kg, up, to: up ? r1(kg + STEP) : kg, min: Math.min(...w.map(x => +x.reps)) };
      if (up) return r;
      if (!rep) rep = r;
    }
    return rep;
  }
  window.coachPick = coachPick;

  const orig = renderHome;
  window.renderHome = function () { const r = orig.apply(this, arguments); try { coach(); } catch (e) { console.error(e); } return r; };

  function coach() {
    const box = document.getElementById("v-home"); if (!box) return;
    box.querySelectorAll(".hq-coach").forEach(e => e.remove());
    box.classList.remove("hq-c");   // every render starts with the old cards visible; the class returns only once the coach card is in
    const week = typeof homeSeg !== "undefined" && homeSeg === "week";
    const on = !week && DAY === TODAY;
    if (!on) return;

    // ---- data ----
    const R = recPct(), hist = REC_ORDER.filter(m => R[m]);
    const rec = hist.filter(m => [1, 2].includes(recState(R[m])) && R[m].ready > Date.now()).sort((a, b) => R[a].ready - R[b].ready);
    const hrs = m => Math.max(1, Math.round((R[m].ready - Date.now()) / 36e5));
    let nxQ = null; try { nxQ = planList().filter(q => PROGS[q] && !planItemDone(q))[0] || null; } catch (e) {}
    const ml = mealList(), dn = ((food[DAY] || {}).done) || {}, x = logSum(DAY); let p = x.p; ml.forEach(m => { if (dn[m.id]) p += +m.p || 0; });
    p = Math.round(p); const left = Math.max(0, Math.round(P_TARGET - p));
    const BL = (typeof BODY !== "undefined" ? BODY : []).filter(b => b.kg > 0).sort((a, b) => String(a.d || "").localeCompare(String(b.d || ""))), z = BL[BL.length - 1];
    const wk = z && BL.filter(b => (ds2d(z.d) - ds2d(b.d)) / 864e5 >= 6).slice(-1)[0];
    const dkg = z && wk ? r1(z.kg - wk.kg) : null, weighed = !!(z && z.d === DAY);
    let last = null; logs.forEach(l => { if (l && l.date && l.date <= TODAY && (!last || l.date >= last.date)) last = l; });   // latest day; a later log the same day wins

    // ---- last session summary ----
    let sets = 0, vol = 0;
    if (last) Object.values(last.ex || {}).forEach(s => (s || []).forEach(v => { if (v.ok !== false && +v.reps > 0) { sets++; vol += (+v.kg || 0) * (+v.reps || 0); } }));
    const ago = last ? Math.max(0, Math.round((ds2d(TODAY) - ds2d(last.date)) / 864e5) || 0) : 0;
    const sum = `<div class="hqc-c hqc-r"><small>${L("ครั้งก่อน", "Last time")} · ${ago ? `${ago} ${L("วันที่แล้ว", "days ago")}` : L("วันนี้", "today")}</small>${last
      ? `<b>${esc(progName(last.prog))}</b><div class="hqc-st"><span><b>${sets}</b><small>${L("เซ็ต", "sets")}</small></span><span><b>${Math.round(vol).toLocaleString()}</b><small>kg</small></span>${+last.dur > 0 ? `<span><b>${Math.round(last.dur / 60)}</b><small>${L("นาที", "min")}</small></span>` : ""}</div>`
      : `<b>${L("ยังไม่มีประวัติ", "No history yet")}</b>`}</div>`;

    // ---- coaching rows ----
    const row = (ic, h, s, a) => `<button type="button" class="hqc-c hqc-i" ${a}><span class="hqc-ic">${ic}</span><span class="hqc-tx"><b>${h}</b><small>${s}</small></span><em>›</em></button>`;
    const pk = coachPick(last);
    let nm = "", u = "kg"; if (pk) { try { nm = exOf(pk.id, last).n || pk.id; } catch (e) { nm = pk.id; } try { u = uOf(pk.id) === "lb" ? "lb" : "kg"; } catch (e) {} }
    const dFrom = pk ? toDisp(pk.kg, u) : 0, dStep = u === "lb" ? 5 : STEP, dTo = Math.round((dFrom + dStep) * 100) / 100;   // lifts kept in lb step by 5 lb, like the workout screen
    const rows = [
      pk ? (pk.up ? row("📈", `${ago ? L("วันนี้ลอง", "Try") : L("ครั้งหน้าลอง", "Next time try")} ${esc(nm)} ${dTo} ${u}`, `${ago ? L("ครั้งก่อน", "Last") : L("วันนี้", "Today")} ${dFrom} ${u} · ${L(`ทำได้ ${NEED} ครั้งขึ้นไปทุกเซ็ต เพิ่ม ${dStep} ${u}`, `${NEED}+ reps every set, add ${dStep} ${u}`)}`, 'data-hqc-go="gym"')
        : row("📈", `${esc(nm)} ${dFrom} ${u} ${L("ซ้ำน้ำหนักเดิม", "— repeat")}`, `${L("ครั้งก่อนเซ็ตต่ำสุด", "Last, lowest set")} ${pk.min} ${L("ครั้ง ถึง", "reps · reach")} ${NEED} ${L("ทุกเซ็ตค่อยเพิ่ม", "every set to add weight")}`, 'data-hqc-go="gym"')) : "",
      row("🥩", left ? `${L("โปรตีนเหลือ", "Protein left")} ${left} g` : L("โปรตีนครบแล้ว", "Protein done"), `${L("กินแล้ว", "Eaten")} ${p} / ${P_TARGET} g`, 'data-hqc-go="food"'),
      row("⚖️", weighed ? `${L("ชั่งแล้ว", "Weighed")} ${z.kg} kg` : L("ยังไม่ได้ชั่งวันนี้", "Not weighed today"), dkg !== null ? `${dkg > 0 ? "+" : ""}${dkg} kg ${L("ใน 7 วัน", "in 7 days")}` : L("ชั่งเพื่อดูแนวโน้ม", "Weigh in to see the trend"), 'data-hqc-weigh="1"'),
      rec.length ? row("💤", `${t(MUS_NAME[rec[0]])} ${L("ยังฟื้น", "still recovering")} ~${hrs(rec[0])} ${L("ชม.", "h")}`, nxQ ? `${L("แผนวันนี้", "Today's plan")} ${esc(PROGS[nxQ].name)}` : L("พักได้", "Rest is fine"), 'data-hqc-go="gym"')
        : row("✅", hist.length ? L("กล้ามพร้อมทุกส่วน", "All muscles ready") : L("ยังไม่มีประวัติ", "No history yet"), nxQ ? `${L("แผนวันนี้", "Today's plan")} ${esc(PROGS[nxQ].name)}` : "", 'data-hqc-go="gym"'),
    ].filter(Boolean);

    const sec = document.createElement("section"); sec.className = "hq-coach";
    sec.innerHTML = sum + `<div class="hqc-l">${rows.join("")}</div>`;
    (box.querySelector("#home-cal") || box.firstElementChild).after(sec);
    box.classList.add("hq-c");   // hide the old cards only once the coach card is in (a throw above must never leave Today blank)
    sec.addEventListener("click", e => {
      const g = e.target.closest("[data-hqc-go]"), w = e.target.closest("[data-hqc-weigh]");
      if (g) location.hash = g.dataset.hqcGo;
      else if (w) box.querySelector("[data-weigh]")?.click();
    });
  }
  try { if (document.getElementById("v-home")) coach(); } catch (e) {}
})();
