/* easy-start.js — the first three workouts for somebody who never lifted (switch "easy") and the rest-day advice (switch "safe"); mock tab 96, approved.
   Classic script, loads right before workout.js, which asks it for names while the other files may still be on their way; switches and limits are in limits.js.
   - Today: a card with 3 / 4 / 5 easy moves and a start weight, instead of the "Getting started" list. "I've trained before" turns it off for good.
   - The session is the ordinary empty workout ("free") with its moves and weights filled in, marked draft.easy: saving, sync, history and the plan's queue need nothing new, and the
     plan's own programs are never touched. Same for the light version of a planned program (draft.light).
   - After a set: too light / just right / too heavy. The next set follows; the next easy workout starts where this one ended.
   - Yesterday's workout still in more than half of the muscles: rest is suggested, with a light version for who wants to train anyway. */
(() => {
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  Object.assign(EN, { "แบบง่าย ครั้งที่": "Easy", "แบบเบา": "Light" });

  /* ---------- the moves ---------- */
  // start weight = about 40-50% of a beginner's one-rep max. lo = women, under 18, 60 and over, under 50 kg, or a profile that was skipped; hi = everybody else.
  // Dumbbells: the weight of one. st = how much a "too light" / "too heavy" changes it. rep = bodyweight: the reps move instead.
  const M = (id, th, n, z, mp, ms, lo, hi, st, x) => ({ id, th, n, z, mp, ms, lo, hi, st, ...x });
  const LIST = {
    gym: [M("leg-press", "ดันขา", "Leg Press", "🔩", ["quad"], ["glute"], 20, 40, 5), M("chest-press", "ดันอก", "Chest Press Machine", "🔩", ["chest"], ["tri", "delt"], 5, 15, 2.5),
      M("seated-cable-row", "ดึงหลัง", "Seated Cable Row", "🔗", ["lats", "traps"], ["bi"], 10, 15, 2.5), M("leg-curl", "งอเข่า", "Leg Curl", "🔩", ["ham"], [], 5, 10, 2.5),
      M("lat-pulldown", "ดึงลง", "Lat Pulldown", "🔩", ["lats"], ["bi"], 10, 15, 2.5)],
    db: [M("goblet-squat", "ย่อขา", "Goblet Squat", "🏋️", ["quad", "glute"], [], 4, 6, 1), M("db-bench", "ดันอก", "Dumbbell Bench Press", "🏋️", ["chest"], ["tri", "delt"], 3, 7, 1),
      M("db-row", "ดึงหลัง", "One-Arm Dumbbell Row", "🏋️", ["lats"], ["bi", "rear"], 4, 7, 1)],
    body: [M("bw-squat", "ย่อขา", "Bodyweight Squat", "🤸", ["quad", "glute"], [], 0, 0, 0, { rep: 1 }), M("knee-pushup", "วิดพื้นวางเข่า", "Knee Push-up", "🤸", ["chest"], ["tri", "delt"], 0, 0, 0, { rep: 1 }),
      M("glute-bridge", "ยกสะโพก", "Glute Bridge", "🤸", ["glute"], ["ham"], 0, 0, 0, { rep: 1 })] };
  const DEF = Object.fromEntries(Object.values(LIST).flat().map(m => [m.id, m]));
  const SETS = 2, REPS = "10-12", REP0 = 10, FIRST = 3, MINS = { 3: 15, 4: 20, 5: 25 };
  const FEEL = { easy: 1, ok: 0, hard: -1 };

  const strong = () => { const p = PROFILE || {}; return p.sex === "m" && !p.est && +p.age >= 18 && +p.age < 60 && +p.w >= 50; };
  const exOwn = m => EXLIB.find(x => x.id === m.id) || m;   // the person's own copy: the unit, a demo or a new name stay
  const stepIn = (m, u) => u !== "lb" ? m.st : { 5: 10, 2.5: 5, 1: 2.5 }[m.st];
  // the last easy set of this move, moved by how it felt; else the table. In the unit the move is shown in
  function startOf(m) {
    const u = unitOf(exOwn(m)); let s = null, d = "";
    logs.forEach(l => { const a = l && l.easy && l.ex && l.ex[m.id]; if (a && a.length && l.date >= d) { s = a[a.length - 1]; d = l.date; } });
    if (m.rep) return s && +s.reps > 0 ? Math.max(4, +s.reps + 2 * (FEEL[s.feel] || 0)) : REP0;
    const st = stepIn(m, u); if (s && +s.kg > 0) return Math.max(st, toDisp(s.kg, u) + st * (FEEL[s.feel] || 0));
    const kg = strong() ? m.hi : m.lo; return u === "lb" ? Math.max(st, Math.round(kg * LB / st) * st) : kg;
  }
  const amount = m => m.rep ? `${startOf(m)} ${L("ครั้ง", "reps")}` : `${startOf(m)} ${unitOf(exOwn(m))}`;

  /* ---------- is an easy workout the next thing to do ---------- */
  function planAt(loc) {
    if (!loc || !hasType(loc, "gym")) return null;
    for (const kind of ["gym", "db", "body"]) { const ok = LIST[kind].filter(m => canDo(exOwn(m), loc)); if (ok.length >= 3) return { loc, kind, moves: ok.slice(0, 3 + Math.min(2, logs.length)) }; }
    return null;
  }
  window.easyPlan = () => {
    if (!feat("easy") || !PROFILE || PROFILE.easyOff || DAY !== TODAY || logs.length >= FIRST || logs.some(l => l.date === TODAY) || picked || draftWork(draft) || dayMode() === "rest") return null;
    const here = hereLoc(), p = planAt(here) || (LOCS || []).map(planAt).find(Boolean); return p ? { ...p, n: logs.length + 1 } : null;
  };

  /* ---------- start a session that stands on the empty workout ---------- */
  function begin(loc, extra, ex, part) {
    let add = false; extra.forEach(e => { if (!EXLIB.some(x => x.id === e.id)) { EXLIB.push(libPick(e)); add = true; } }); if (add) save("exlib", EXLIB);   // so its name and how-to are found everywhere
    if (!PROGS.free) PROGS.free = { name: t("ออกแบบอิสระ"), sub: "", ex: [] };
    dayKind = { date: TODAY, k: "gym" }; save("daykind", dayKind); setDayMode("train");
    curLoc = loc; pickAnyway = false; locPrev = null; locDay = { date: TODAY, id: loc }; save("locday", locDay);
    cur = "free"; woIdx = 0; picked = true; chosen = false; editing = false;
    draft = { prog: "free", loc, ex, extra, started: 1, idx: 0, day: DAY, t0: Date.now(), ...part, ...offOf(draft) }; save("gymdraft", draft);
    location.hash = "gym"; renderAll(); scrollAppTop();
  }
  window.easyStart = () => {
    const p = easyPlan(); if (!p) { location.hash = "gym"; return; }
    const ex = {}; p.moves.forEach(m => { const u = unitOf(exOwn(m)), v = startOf(m); ex[m.id] = Array.from({ length: SETS }, () => m.rep ? { kg: "", reps: v, ok: false } : { kg: fromDisp(String(v), u), reps: "", ok: false }); });
    begin(p.loc.id, p.moves.map(m => ({ ...libPick(m), ...libPick(exOwn(m)), s: SETS, r: REPS })), ex, { easy: 1, pn: `${t("แบบง่าย ครั้งที่")} ${p.n}` });
    setTimeout(() => { try { if (window.gsTips) gsTips(); } catch (e) { console.error(e); } }, 700);
  };
  // "I've trained before": the full program from now on, on every phone of this account
  function easyOff() {
    PROFILE.easyOff = 1; save("profile", PROFILE); renderAll();
    const k = nextWeights(); location.hash = "gym"; if (k) setTimeout(() => { try { startPlanItem(k, true); } catch (e) { console.error(e); } }, 80);
  }
  const nextWeights = () => { try { return planList().find(k => PROGS[k] && !isCardio(PROGS[k]) && !planItemDone(k)) || null; } catch (e) { return null; } };

  /* ---------- during an easy workout (called by workout.js, workout-list.js and rest-pause.js) ---------- */
  const easyDef = e => draft.easy && !draft.fromHist && e && DEF[e.id] || null;
  window.easyName = e => { const m = easyDef(e); return m && lang === "th" ? `${m.th} · ${e.n}` : e.n; };
  window.easyHint = e => { const m = easyDef(e); return m && !m.rep ? L(`เริ่มเบาที่ ${startOf(m)} ${unitOf(e)} แล้วแอปปรับให้`, `Start light at ${startOf(m)} ${unitOf(e)}, the app adjusts it`) : ""; };
  window.easyStep = (e, u) => { const m = easyDef(e); return m && m.st ? stepIn(m, u) : 0; };
  // the set sheet of an easy move: what to watch for and how it felt. false = an ordinary move, the sheet stays as it is
  window.easySheet = (box, st) => {
    const m = easyDef(st.e); if (!m) return false;
    const last = st.i >= ((draft.ex || {})[st.e.id] || []).length - 1;
    const why = m.rep ? "" : m.id === "leg-press" ? L("นับเฉพาะแผ่นน้ำหนัก ไม่รวมแท่น", "Count the plates only, not the sled") : m.z === "🏋️" ? L("น้ำหนักของดัมเบล 1 ลูก", "The weight of one dumbbell") : L("ถ้าเครื่องเริ่มหนักกว่านี้ ใช้แผ่นเบาสุด", "If the machine starts heavier, use its lightest plate");
    const d = document.createElement("div"); d.className = "ez-in";
    d.innerHTML = `<p class="ez-why">${why ? `<b>${why}</b><br>` : ""}${L("เจ็บ แน่นหน้าอก หรือเวียนหัว ให้หยุดทันที", "Pain, a tight chest or dizziness: stop right away")}</p>
      <div class="ez-feel" role="group" aria-labelledby="ez-ask"><p id="ez-ask">${last ? L("เซ็ตนี้เป็นยังไง แอปจะปรับครั้งหน้าให้", "How was this set? The app adjusts next time") : L("เซ็ตนี้เป็นยังไง แอปจะปรับเซ็ตหน้าให้", "How was this set? The app adjusts the next one")}</p>
      <div>${[["easy", L("เบาไป", "Too light")], ["ok", L("พอดี", "Just right")], ["hard", L("หนักไป", "Too heavy")]].map(([k, l]) => `<button type="button" data-feel="${k}" aria-pressed="${st.feel === k}">${l}</button>`).join("")}</div></div>`;
    d.querySelectorAll("[data-feel]").forEach(b => b.addEventListener("click", () => { st.feel = st.feel === b.dataset.feel ? "" : b.dataset.feel; d.querySelectorAll("[data-feel]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.feel === st.feel))); }));
    box.querySelector(".rps-rows").after(d); return true;
  };
  // the set is about to be ticked: remember how it felt and get the next one ready (through its own boxes, like typing it). False = not an easy move
  window.easyCommit = (card, e, i, row, feel) => {
    const m = easyDef(e); if (!m) return false;
    if (feel) row.feel = feel; else delete row.feel;
    const nx = ((draft.ex || {})[e.id] || [])[i + 1]; if (!feel || !nx || hasWork(nx)) return true;
    const u = unitOf(e), v = m.rep ? Math.max(4, (+row.reps || REP0) + 2 * FEEL[feel]) : Math.max(stepIn(m, u), (+toDisp(row.kg, u) || 0) + FEEL[feel] * stepIn(m, u));
    const inp = card.querySelector(`#${m.rep ? "rp" : "kg"}-${CSS.escape(e.id)}-${i + 1}`); if (!inp) return true;
    inp.value = String(v); inp.dispatchEvent(new Event("input", { bubbles: true }));
    setTimeout(() => toast(m.rep ? L(`เซ็ตหน้าทำ ${v} ครั้ง`, `Next set: ${v} reps`) : L(`เซ็ตหน้าใช้ ${v} ${u}`, `Next set: ${v} ${u}`)), 60); return true;
  };

  /* ---------- rest advice (switch "safe") ---------- */
  const plusDay = (ds, n) => { const d = new Date(ds + "T12:00:00"); d.setDate(d.getDate() + n); return dkey(d); };
  const dayNm = ds => lang === "th" ? "วัน" + ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์"][new Date(ds + "T12:00:00").getDay()] : thDate(ds, { weekday: "long" });
  // the next weights program and its day: the queue goes on tomorrow; a program tied to weekdays on its own day
  function nextUp() {
    const k = nextWeights() || (typeof schedNext === "function" && schedNext()) || ""; if (k && PROGS[k]) return { k, d: plusDay(TODAY, 1) };
    for (let i = 1; i <= 7; i++) { const d = plusDay(TODAY, i), q = planKeys(d).find(x => PROGS[x] && !isCardio(PROGS[x])); if (q) return { k: q, d }; } return null;
  }
  const TIRED = 10;   // of the 19 muscles
  function restPlan() {
    if (!feat("safe") || DAY !== TODAY || picked || draftWork(draft) || logs.some(l => l.date === TODAY)) return null;
    const next = nextUp(); if (dayMode() === "rest") return { rested: 1, next };
    const y = plusDay(TODAY, -1), was = logs.filter(l => l.date === y).pop(); if (!was) return null;
    const R = recPct(), n = REC_ORDER.filter(m => [1, 2].includes(recState(R[m]))).length; return n >= TIRED ? { was, n, next } : null;
  }
  // the planned program, lighter: two sets of each move at about 10% less than last time. Saved under its own name, so the plan stays where it is
  function lightStart(k) {
    const P = PROGS[k]; if (!P) return; if (draft.fromHist) return;
    const loc = locOf(P) === "*" ? (locById(P.lastLoc) ? P.lastLoc : curLoc) : locOf(P); curLoc = loc;
    const extra = P.ex.map(e => { const o = { ...libPick(e), s: SETS, r: isMyo(e) ? "10-12" : e.r || "8-12" }; return o; }), ex = {};
    extra.forEach(e => { const last = lastFor(e.id), u = unitOf(e);
      ex[e.id] = Array.from({ length: SETS }, (_, i) => { const s = last && (last.sets[i] || last.sets[last.sets.length - 1]), kg = s ? +s.kg || 0 : 0;
        if (!(kg > 0)) return { kg: "", reps: "", ok: false };
        const small = isDbEx(e) && kg < 10, st = u === "lb" ? (small ? 2.5 : 5) : small ? 1 : 2.5, v = toDisp(kg, u), w = Math.floor(v * .9 / st + 1e-9) * st;
        return { kg: fromDisp(String(w > 0 ? w : Math.min(v, st)), u), reps: "", ok: false }; }); });
    begin(loc, extra, ex, { light: 1, pn: `${t("แบบเบา")} · ${P.name}` });
    toast(L("แบบเบา: ท่าละ 2 เซ็ต น้ำหนักเบาลง", "Light: 2 sets each, a bit less weight"));
  }

  /* ---------- the card on Today ---------- */
  function card() {
    const box = document.getElementById("v-home"); if (!box) return; box.querySelectorAll(":scope .ez-home").forEach(x => x.remove());
    const at = box.querySelector(".vk"); if (!at) return;   // no hero = the week view or another day
    const p = easyPlan(), r = p ? null : restPlan(); if (!p && !r) return;
    const c = document.createElement("section"); c.className = "ez ez-home";
    if (p) {
      const eq = { gym: L("ใช้เครื่องทั้งหมด", "all on machines"), db: L("ใช้ดัมเบล", "with dumbbells"), body: L("ไม่ต้องใช้อุปกรณ์", "no equipment") }[p.kind];
      c.dataset.kind = "easy"; c.innerHTML = `<small>${L(`วันนี้ · แบบง่าย ครั้งที่ ${p.n} จาก ${FIRST}`, `Today · Easy workout ${p.n} of ${FIRST}`)}</small><h2>${L(`${p.moves.length} ท่า ประมาณ ${MINS[p.moves.length]} นาที`, `${p.moves.length} moves, about ${MINS[p.moves.length]} minutes`)}</h2>
        <small>${L("ท่าละ 2 เซ็ต", "2 sets each,")} ${eq}${p.n > 1 ? "" : L(" เริ่มเบาแล้วแอปปรับให้", ". Start light, the app adjusts it")}</small>
        <ul>${p.moves.map(m => `<li>${esc(lang === "th" ? m.th : exOwn(m).n)}<span>${lang === "th" ? `${esc(exOwn(m).n)} · ` : ""}<b>${esc(amount(m))}</b></span></li>`).join("")}</ul>
        <div class="ez-act"><button type="button" class="lk" data-ez="off">${L("เคยเล่นแล้ว เล่นเต็ม ›", "I've trained before, full plan ›")}</button><button type="button" class="go" data-ez="go">${L("เริ่มเล่น", "Start")}</button></div>`;
    } else {
      const nx = r.next, when = nx ? `${nx.d === plusDay(TODAY, 1) ? L("พรุ่งนี้ ", "Tomorrow, ") : ""}${dayNm(nx.d)}` : "", nm = nx ? esc(PROGS[nx.k].name) : "";
      c.dataset.kind = "rest"; c.innerHTML = r.rested ? `<small>${L("วันนี้", "Today")}</small><h2>${L("วันพัก", "Rest day")}</h2>${nx ? `<small>${when} ${L("เล่น", "·")} ${nm}</small>` : ""}`
        : `<small>${L("วันนี้", "Today")}</small><h2>${L("แนะนำให้พัก", "Rest is a good idea")}</h2><small>${L(`เมื่อวานเล่น ${esc(logName(r.was))} กล้ามยังฟื้น ${r.n} จาก ${REC_ORDER.length} ส่วน`, `Yesterday: ${esc(logName(r.was))}. ${r.n} of ${REC_ORDER.length} muscles still recovering`)}</small>
        <ul><li>${L("เดินเบาๆ", "Easy walk")}<span>${L("20 นาที ถ้าอยากขยับ", "20 minutes, if you feel like moving")}</span></li>${nx ? `<li>${L("เล่นครั้งต่อไป", "Next workout")}<span>${when} · ${nm}</span></li>` : ""}</ul>
        <div class="ez-act">${nx ? `<button type="button" class="lk" data-ez="light">${L("เล่นแบบเบาแทน ›", "Train light instead ›")}</button>` : "<span></span>"}<button type="button" class="go" data-ez="rest">${L("วันนี้พัก", "Rest today")}</button></div>`;
    }
    c.addEventListener("click", ev => { const b = ev.target.closest("button[data-ez]"), a = b && b.dataset.ez; if (!a) return;
      if (a === "go") easyStart(); else if (a === "off") easyOff(); else if (a === "rest") { setDayMode("rest"); renderAll(); } else if (a === "light") lightStart(r.next.k); });
    at.before(c);
  }
  window.ezCard = () => { try { teenUi(); card(); } catch (e) { console.error(e); } };
  document.addEventListener("DOMContentLoaded", () => setTimeout(() => {   // after the other files wrapped renderHome: the card goes right above the hero they draw
    if (typeof renderHome !== "function") return;
    const o = renderHome; window.renderHome = function () { const r = o.apply(this, arguments); ezCard(); return r; }; ezCard();
  }, 0));
})();
