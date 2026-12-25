// review5.js — full-app review round 4, part 2 (mock tab 74): lifter tools.
// L4 progression: "try +2.5 kg today" on the exercise card (user rule: every set of last time reached the top of the move's range, limits.js upTop / upStep) + best e1RM; "new best" note on the set sheet.
// L5 warm-up guide on the first set's sheet (not logged, so never counted). The "reps left" (RIR) chips were cut (mock tab 75); a RIR already stored stays on its set and in History.
// L6 replace: a short "suggested" strip on top of the swap picker (same main muscle, a real alternative).
// L7 weekly summary on top of the workout history: days, sets, volume vs last week, sets per main muscle.
(function () {
  const e1 = s => (+s.kg || 0) * (1 + (Array.isArray(s.mini) && s.mini.length > 1 ? +s.mini[0] || 0 : +s.reps || 0) / 30);   // Epley; a rest-pause set counts its first round only (the total would inflate it)
  const toKg = (v, u) => u === "lb" ? (+v || 0) / LB : +v || 0;
  const step = u => u === "lb" ? 5 : 2.5;
  const roundTo = (v, st) => Math.round(v / st) * st;
  // best e1RM of this exercise before the workout's day (all places), and today's other ticked sets
  function bestBefore(id, skipI) {
    const before = (typeof draft !== "undefined" && draft.day) || DAY; let b = 0;
    logs.forEach(l => { if (l && l.ex && l.date < before && Array.isArray(l.ex[id])) l.ex[id].forEach(s => { b = Math.max(b, e1(s)); }); });
    const rows = ((typeof draft !== "undefined" && draft.ex) || {})[id] || [];
    rows.forEach((r, k) => { if (k !== skipI && r.ok && +r.reps > 0) b = Math.max(b, e1(r)); });
    return b;
  }
  const hasHist = id => logs.some(l => l && l.ex && Array.isArray(l.ex[id]) && l.ex[id].some(s => +s.kg > 0));

  /* ---------- L4: card line ---------- */
  window.r5Card = function (e, last, u) {
    if (typeof allowsBlankWorkoutWeight === "function" && allowsBlankWorkoutWeight(e)) return "";
    try { if (isCardio(PROGS[cur])) return ""; } catch (x) {}
    const up = last ? last.sets.filter(s => s.ok !== false && +s.reps > 0 && !s.myo) : [];   // a Myo-Reps total says nothing about straight sets
    const hit = up.length > 0 && up.some(s => +s.kg > 0) && up.every(s => +s.reps >= upTop(e)), quiet = !!(draft.easy || draft.light);   // an easy or light session is not the day to add weight
    const best = hasHist(e.id) ? bestBefore(e.id, -1) : 0;
    let h = "";
    if (isMyo(e)) h += typeof myoCard === "function" ? myoCard(e, last, u) : "";   // Myo-Reps has its own progression rule (myo.js)
    else if (quiet) h = "";
    else if (hit) {
      const top = Math.max(...up.map(s => +s.kg || 0)), st = upStep(e, u, top), tgt = st < step(u) ? Math.floor((toDisp(top, u) + st) / st) * st : roundTo(toDisp(top, u) + st, st);
      const rows = (draft.ex || {})[e.id] || [], left = rows.filter(r => !r.ok), set = !left.length || left.every(r => +toDisp(r.kg, u) >= tgt);
      h += set ? (left.length ? `<span class="r5-up on">✓ ${t("วันนี้")} ${tgt} ${esc(u)}</span>` : "")
        : `<button type="button" class="r5-up" data-r5up="${tgt}" aria-label="${t("ลอง_u")} ${tgt} ${esc(u)} · ${t("ใช้น้ำหนักนี้กับเซ็ตที่ยังไม่ทำ")}">↑ ${t("ลอง_u")} ${tgt} ${esc(u)}</button>`;
    }
    else if (feat("step") && up.some(s => +s.kg > 0) && ((draft.ex || {})[e.id] || []).some(r => !r.ok)) h += `<span class="r5-wait">${lang === "th" ? `ครบ ${upTop(e)} ครั้งทุกเซ็ต แล้วค่อยเพิ่ม` : `Add weight once every set hits ${upTop(e)}`}</span>`;
    if (best > 0) h += `<span class="r5-e1">${t("สถิติ_e")} e1RM ${toDisp(Math.round(best * 10) / 10, u)} ${esc(u)}</span>`;
    return h ? `<span class="r5-pg">${h}</span>` : "";
  };
  document.addEventListener("click", ev => {
    const b = ev.target.closest && ev.target.closest("[data-r5up]"); if (!b) return;
    ev.stopPropagation(); ev.preventDefault();
    const card = b.closest(".ex"), cards = [...document.querySelectorAll("#exs>.ex")], e = sessEx()[cards.indexOf(card)]; if (!e) return;
    const id = CSS.escape(e.id), v = b.dataset.r5up;
    ((draft.ex || {})[e.id] || []).forEach((r, i) => { if (hasWork(r)) return; const kb = card.querySelector(`#kg-${id}-${i}`); if (kb) { kb.value = v; kb.dispatchEvent(new Event("input", { bubbles: true })); } });
    save("gymdraft", draft); delete card.dataset.mk; card.querySelector(".mk-h")?.remove();
    try { renderEx(); } catch (x) {}
    toast("✓ " + t("ใส่น้ำหนักเป้าให้เซ็ตที่ยังไม่ทำแล้ว"));
  }, true);

  /* ---------- L4 + L5: set sheet ---------- */
  window.r5Sheet = function (body, st) {
    const box = body.querySelector(".rps"); if (!box || !st) return;
    const { e, i } = st, u = unitOf(e), weighted = !(typeof allowsBlankWorkoutWeight === "function" && allowsBlankWorkoutWeight(e));
    const good = st.R.filter(x => x > 0), reps = good.length ? good[0] : 0, kg = toKg(st.kg, u);   // first round = the set's real strength
    let ex = box.querySelector(".r5-sh");
    if (!ex) {
      ex = document.createElement("div"); ex.className = "r5-sh";
      const anchor = box.querySelector(".rps-add") || box.querySelector(".rps-rows"); anchor.after(ex);
    }
    // warm-up guide: first set, nothing done yet for this exercise, a real working weight
    const rows = (draft.ex || {})[e.id] || [], first = i === 0 && !rows.some(r => r.ok);
    let wu = "";
    if (weighted && first && kg >= 30) {
      const s = step(u), w = toDisp(kg, u), a = Math.max(s, roundTo(w * .5, s)), b = Math.max(s, roundTo(w * .75, s));
      if (b < w) wu = `<p class="r5-wu"><b>${t("วอร์มอัพก่อน")}</b> ${a} ${esc(u)} × 8 → ${b} ${esc(u)} × 3 <span>· ${t("ไม่ต้องบันทึก ไม่นับเซ็ต")}</span></p>`;
    }
    // new best (only once there is a past best to beat)
    let pr = "";
    if (weighted && kg > 0 && reps > 0 && hasHist(e.id)) {
      const best = bestBefore(e.id, i), now = e1({ kg, reps });
      if (best > 0 && now > best + 0.05) pr = `<p class="r5-pr">🏆 ${t("สถิติใหม่")} · e1RM ${toDisp(Math.round(now * 10) / 10, u)} ${esc(u)} <span>(${t("เดิม")} ${toDisp(Math.round(best * 10) / 10, u)})</span></p>`;
    }
    ex.innerHTML = pr;   // the "reps left" (RIR) chips were cut (mock tab 75, user); a RIR stored earlier stays on its set
    let wb = box.querySelector(".r5-wub"); if (!wb) { wb = document.createElement("div"); wb.className = "r5-wub"; ex.after(wb); }   // below the rounds: it comes and goes with the weight, so it must not push them
    wb.innerHTML = wu;
  };
  window.r5Commit = function (e, i, row, rir) {
    if (rir == null) delete row.rir; else row.rir = rir;
    if (row.ok || allowsBlankWorkoutWeight(e) || !hasHist(e.id)) return;   // row.ok = it was done before this save: an edit is not a new best
    const best = bestBefore(e.id, i), now = e1(row), u = unitOf(e);
    if (best > 0 && now > best + 0.05) setTimeout(() => toast(`🏆 ${t("สถิติใหม่")} · ${e.n} e1RM ${toDisp(Math.round(now * 10) / 10, u)} ${u}`), 400);
  };

  /* ---------- L6: suggested swaps ---------- */
  const POP = /\b(leg press|hack squat|goblet|lunge|split squat|leg extension|leg curl|romanian|hip thrust|lat pulldown|pull-?up|chin-?up|seated cable row|cable row|dumbbell row|chest press|bench press|incline|push-?up|dip|shoulder press|overhead press|lateral raise|face pull|rear delt|curl|pushdown|skull|calf raise|plank|crunch)\b/i;
  const pm = x => (musOf(x)[0] || [])[0];
  window.exSuggest = suggestions;   // also used by the workout's ⇄ sheet (workout-list.js)
  function suggestions(like, from) {
    const [lp, ls] = musOf(like), m = lp[0]; if (!m) return [];
    const mine = new Set(lp.concat(ls || []));   // same main muscle, or works it with a shared main muscle (the catalog files hack squat / leg press under glutes)
    const fits = x => { const [p, q] = musOf(x); return p[0] === m || (p.some(k => mine.has(k)) && p.concat(q || []).includes(m)); };
    const ln = (like.n || "").toLowerCase(), words = ln.split(/[^a-z]+/).filter(w => w.length > 3), le = libEqTxt(like);
    const pool = (from || window.__libAll || []).filter(x => x.id !== like.id && fits(x) && !/stretch|smr|foam|clean|snatch|jerk/i.test(x.n || "") && (m === "calf" || !/calf/i.test(x.n || "")));
    const sc = x => { const n = (x.n || "").toLowerCase(); let v = 0;
      if (!x.cat) v += 4;                                   // already in my library
      if (POP.test(n)) v += 3;                              // a well-known move
      if (words.some(w => n.includes(w))) v += 1;           // same family (squat → hack squat)
      if (libEqTxt(x) !== le) v += 1;                       // a real alternative (other equipment)
      try { if (canDo(x)) v += 2; } catch (_) {}
      if (gifOf(x)) v += 1;
      if (n.length > 28) v -= 2;                            // exotic variations last
      if (/suspended|alternate|one.?(arm|leg)|single|twist|bosu|ball|band|jump|step-?up|side|male|kick|yoga|pose|with|reverse push|jm /.test(n)) v -= 3;   // and the plain version before its harder twin
      if (pm(x) === m) v += 2;                              // same main muscle first
      return v; };
    const seen = new Set(), out = [];
    pool.map(x => [x, sc(x)]).sort((a, b) => b[1] - a[1] || (a[0].n || "").length - (b[0].n || "").length).forEach(([x]) => {
      let k = (x.n || "").toLowerCase().replace(/\b(barbell|dumbbell|lever|leverage|sled|smith|cable|band|kettlebell|weighted|suspended|machine|45 degrees?|one|single|alternate)\b/g, "").replace(/[^a-z]/g, ""); const pat = ((x.n || "").match(POP) || [])[0]; if (pat) k = pat.toLowerCase().replace(/[^a-z]/g, "");   // one per kind of move: variety (goblet, split squat, leg press, hack squat)
      if (out.length < 4 && !seen.has(k)) { seen.add(k); out.push(x); } });
    return out;
  }
  if (typeof renderLib === "function") {
    const o = renderLib;
    renderLib = function () {
      const r = o.apply(this, arguments);
      try {
        if (libMode && libMode.like && !libQ.trim() && !libEdit) {
          const box = document.getElementById("lib-list"), L = suggestions(libMode.like);
          if (L.length) {
            const s = document.createElement("div"); s.className = "r5-sug";
            s.innerHTML = `<p class="r5-sug-h">${t("แนะนำแทน_s")} ${esc(libMode.like.n || "")}</p><div class="r5-sug-l">${L.map((x, k) => `<button type="button" data-r5s="${k}"><b>${esc(x.n)}</b><small>${esc(libEqTxt(x) || "")}${canDo(x) ? "" : " · " + t("ไม่มีอุปกรณ์ที่นี่")}</small></button>`).join("")}</div>`;
            s.querySelectorAll("[data-r5s]").forEach(b => b.addEventListener("click", () => { const x = L[+b.dataset.r5s], y = x.cat ? adoptCat(x) : x, m = libMode; closeLib(); m.onPick(y); }));
            box.prepend(s);
          }
        }
      } catch (x) { console.error(x); }
      return r;
    };
  }

  /* ---------- L7: this week on top of the history ---------- */
  const mon = ds => { const d = new Date(ds + "T12:00:00"); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dkey(d); };
  const addD = (ds, n) => { const d = new Date(ds + "T12:00:00"); d.setDate(d.getDate() + n); return dkey(d); };
  function weekOf(a, b) {
    const L = logs.filter(l => l && l.ex && l.date >= a && l.date <= b), mus = {};
    let sets = 0, vol = 0;
    L.forEach(l => Object.entries(l.ex).forEach(([id, s]) => { sets += s.length; s.forEach(q => vol += setVol(q));
      const p = musOf(exOf(id, l))[0] || []; p.forEach(m => mus[m] = (mus[m] || 0) + s.length); }));
    return { days: new Set(L.map(l => l.date)).size, sets, vol: Math.round(vol), mus };
  }
  window.r5Week = function () {
    const m0 = mon(TODAY), w = weekOf(m0, TODAY), p = weekOf(addD(m0, -7), addD(TODAY, -7));   // last week up to the same weekday: a fair race on a Tuesday
    if (!w.days) {   // nothing yet this week: a plain fact about last week, not "↓ 100%"
      const lw = weekOf(addD(m0, -7), addD(m0, -1)); if (!lw.days) return "";
      return `<div class="card r5-wk"><p class="r5-wk-h">${t("สัปดาห์นี้")} <small>${thDate(m0, { day: "numeric", month: "short" })} – ${thDate(TODAY, { day: "numeric", month: "short" })}</small></p>
      <p class="r5-wk-0"><b>${t("ยังไม่ได้เล่นเวทสัปดาห์นี้")}</b><small>${t("สัปดาห์ก่อนเล่น")} ${lw.days} ${t(lw.days === 1 ? "วัน_o" : "วัน_w")} · ${lw.sets} ${t(lw.sets === 1 ? "เซ็ต_o" : "เซ็ต_w")}</small></p></div>`;
    }
    const pct = p.vol > 0 ? Math.round((w.vol - p.vol) / p.vol * 100) : null;
    const delta = pct == null ? "" : `<span class="r5-d ${pct >= 0 ? "up" : "dn"}">${pct >= 0 ? "↑" : "↓"} ${Math.abs(pct)}% ${t("จากช่วงเดียวกันสัปดาห์ก่อน")}</span>`;
    const top = Object.entries(w.mus).sort((a, b) => b[1] - a[1]).slice(0, 6);
    return `<div class="card r5-wk"><p class="r5-wk-h">${t("สัปดาห์นี้")} <small>${thDate(m0, { day: "numeric", month: "short" })} – ${thDate(TODAY, { day: "numeric", month: "short" })}</small></p>
      <div class="r5-wk-n"><span><b>${w.days}</b> ${t(w.days === 1 ? "วัน_o" : "วัน_w")}</span><span><b>${w.sets}</b> ${t(w.sets === 1 ? "เซ็ต_o" : "เซ็ต_w")}</span><span><b>${w.vol.toLocaleString()}</b> kg</span></div>
      <p class="r5-wk-c">${delta}<small>${t("สัปดาห์ก่อน ถึงวันเดียวกัน")} ${p.vol.toLocaleString()} kg · ${p.sets} ${t(p.sets === 1 ? "เซ็ต_o" : "เซ็ต_w")}</small></p>
      ${top.length ? `<p class="r5-wk-m"><small>${t("เซ็ตต่อกล้าม (กล้ามหลัก)")}</small>${top.map(([m, n]) => `<span>${esc(t(MUS_NAME[m] || m))} <b>${n}</b></span>`).join("")}</p>` : ""}</div>`;
  };
  if (typeof renderSessions === "function") {
    const o = renderSessions;
    renderSessions = function () { const r = o.apply(this, arguments);
      try { const box = document.getElementById("sessions"), h = logs.length ? r5Week() : ""; if (box && h) box.insertAdjacentHTML("afterbegin", h); } catch (x) { console.error(x); }
      return r; };
  }

  Object.assign(EN, { "ลอง_u": "Try", "สถิติ_e": "Best", "ใช้น้ำหนักนี้กับเซ็ตที่ยังไม่ทำ": "Use this weight for the sets left",
    "ใส่น้ำหนักเป้าให้เซ็ตที่ยังไม่ทำแล้ว": "Target weight set for the sets left", "วอร์มอัพก่อน": "Warm up first", "ไม่ต้องบันทึก ไม่นับเซ็ต": "not logged, not counted",
    "สถิติใหม่": "New best", "เดิม": "was", "เหลือแรงอีกกี่ครั้ง": "Reps left in the tank", "ไม่ใส่ก็ได้": "optional",
    "แนะนำแทน_s": "Suggested instead of", "ไม่มีอุปกรณ์ที่นี่": "no equipment here", "สัปดาห์นี้": "This week", "จากช่วงเดียวกันสัปดาห์ก่อน": "vs the same days last week",
    "สัปดาห์ก่อน ถึงวันเดียวกัน": "Last week, same days", "เซ็ตต่อกล้าม (กล้ามหลัก)": "Sets per main muscle", "ยังไม่ได้เล่นเวทสัปดาห์นี้": "No lifting yet this week", "สัปดาห์ก่อนเล่น": "Last week:", "วัน_w": "days", "วัน_o": "day", "เซ็ต_w": "sets", "เซ็ต_o": "set" });
})();
