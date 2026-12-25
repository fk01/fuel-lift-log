/* train-week.js — Train tab, option A (user's final choice): rotation boxes, today's card = next in line, weekly goal.
   (Earlier G/D week rows were replaced.)
   Today's row opens as a glass card: the program's exercises (sets × reps), a place / program
   switch when today has more than one, ▶ Start, Rest today, Change today. Other days: tap to see the
   exercises; ⇄ edits which programs are on that weekday (the weekly schedule = each program's days).
   All programs fold under one line. Loads after locations.js and wraps renderPlan(); the original
   rows stay in the DOM (hidden) so the existing handlers keep working. */
(() => {
  if (typeof renderPlan !== "function") return;
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const DN = [["อา", "Sun"], ["จ", "Mon"], ["อ", "Tue"], ["พ", "Wed"], ["พฤ", "Thu"], ["ศ", "Fri"], ["ส", "Sat"]];
  const dayName = ds => L(...DN[new Date(ds + "T12:00:00").getDay()]);
  const placeOf = k => { try { const P = PROGS[k], l = locById(locOf(P) === "*" ? P.lastLoc : locOf(P)); return l ? t(l.name) : ""; } catch (e) { return ""; } };
  const exN = e => { try { return exOf(e.id).n || e.n; } catch (_) { return e.n || e.id; } };
  let open = null, pickK = null, focusK = null, allOpen = false;   // pickK = place tab chosen by hand; focusK = program just added via Pick another
// rest per set for the today card's REST column
const restMS = e => { let v = 90; try { v = restFor(e); } catch (_) {} v = Math.max(0, Math.round(+v || 0)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`; };   // 2:30, the way the rest timer shows it
const twPad = v => String(v).replace(/(^|[^\d.:])0+(?=\d)/g, "$1");   // plain numbers on screen (6, 8-12), never "06"
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let exOpen = null, doneTab = "log", hs = null;   // hs = History tab state {k, sel, wk, cal, mo}   // the exercise row opened in the sheet's Exercises tab
  let sheetTab = (() => { try { return localStorage.getItem("tw-tab") === "hist" ? "hist" : "ex"; } catch (e) { return "ex"; } })();
  const short = n => String(n || "").replace(/\s*\(.*\)\s*$/, "") || String(n || "");      // "Push A (Chest, …)" → "Push A"
  const detail = n => (String(n || "").match(/\(([^)]*)\)\s*$/) || [])[1] || "";

  /* ---- option D: rotation. The weights programs form a queue in weekday order (Push A → Pull A → Push B → Pull B);
     today's weights = the one after the last one done, whatever day it is, so a break never makes you repeat one.
     Gym / Condo copies of a program share a name and count as one step. ---- */
  const cleanPlans = () => ROT.cleanPlans(typeof SCHED !== "undefined" ? SCHED : null);   // pure queue logic lives in rot-core.js (shared with the Worker)
  const SCH = () => { const ps = cleanPlans(), p = ps.find(q => q.id === SCHED.active) || ps[0]; return p || null; };
  const legacyRotation = () => ROT.legacyRotation(PROGS, typeof WEEK !== "undefined" ? WEEK : undefined);
  // weekly schedule: day slots 1..N, each holds a program name; the queue follows the slots, never the calendar
  // Train chips: today's slot + the next two, then "+N all"; tapping it shows every day of the plan (Day 1..N) + "less"
  const chipsOf = (R, f, start) => { if (!SCH()) return R.map(f);
    if (allOpen && R.length > 3) return R.map(f);   // "less" sits in the plan header, so it never wraps onto a row of its own
    const nx = start >= 0 ? start : Math.max(0, rotState().next), idx = [...Array(Math.min(3, R.length))].map((_, k) => (nx + k) % R.length), rest = R.length - idx.length;
    return idx.map(j => f(R[j], j)).concat(rest > 0 ? [`<button type="button" class="tw-more" data-tw="all" aria-expanded="false"><b>+${rest}</b><small>${L("ทั้งหมด", "all")} ›</small></button>`] : []); };
  const rotation = () => ROT.rotation(PROGS, SCH() ? { active: SCH().id, plans: [SCH()] } : null, typeof WEEK !== "undefined" ? WEEK : undefined);
  const norm = n => short(n).trim().toLowerCase();
  const logName = l => (l.easy || l.light) && l.pn || (PROGS[l.prog] && PROGS[l.prog].name) || l.pn || (typeof progName === "function" ? progName(l.prog) : "") || "";
  // where the queue stands (shared with the Worker's training reminder)
  const rotState = () => ROT.rotState(PROGS, SCH() ? { active: SCH().id, plans: [SCH()] } : null, logs, typeof WEEK !== "undefined" ? WEEK : undefined, typeof progName === "function" ? progName : null);
  const copiesAt = (r, locs) => { const at = r.keys.filter(k => locs.has(locOf(PROGS[k]))); return at.length ? at : [r.keys.find(k => locOf(PROGS[k]) === curLoc) || r.keys[0]]; };
  // once a day: swap today's scheduled weights for the next one in line (Change today / Skip still win afterwards)
  function applyRotation() {
    if (typeof DAY === "undefined" || DAY !== TODAY) return;
    const d = dp(); if (d.rot) return;
    const done = () => { const x = dp(); x.rot = 1; save("dayplan", dayPlan); };
    const st = rotState(); if (st.R.length < (SCH() ? 1 : 2)) return;   // no rotation yet (e.g. before setup): try again later today
    if (logs.some(l => l.date === TODAY && PROGS[l.prog] && !isCardio(PROGS[l.prog]))) return done();
    const nx = st.R[st.next], sched = planKeys(TODAY).filter(k => PROGS[k] && !isCardio(PROGS[k]));
    if (nx && !sched.some(k => PROGS[k].name === nx.name)) { sched.forEach(k => planDel(k)); nx.keys.forEach(k => planAdd(k)); focusK = null; }
    done();
  }
  window.applyRotation = applyRotation;
  window.twFocus = k => { focusK = k || null; pickK = null; };   // "Pick another" → the program just added becomes today's card
  // the key of the program the schedule says is next (at the current place), or "" when no schedule
  window.schedGoal = () => (SCH() ? SCH().n : 0);
  window.schedNext = () => { if (!SCH()) return ""; try { const st = rotState(), r = st.R[st.next]; return r ? copiesAt(r, new Set([curLoc]))[0] || "" : ""; } catch (e) { return ""; } };
  try { applyRotation(); } catch (e) {}
  document.addEventListener("DOMContentLoaded", () => { if (typeof renderHome !== "function") return; const o = renderHome; window.renderHome = function () { try { applyRotation(); } catch (e) {} return o.apply(this, arguments); }; });


  /* ---- plans: each plan = a name + days per week + a program in each day slot (Day 1..N). One plan is active; the queue
     position of each plan comes from the workout log, so switching back resumes where that plan stopped. ---- */
  const plansOf = () => cleanPlans();
  const pid = () => "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const setPlans = (plans, active) => { SCHED = plans.length ? { active: active || (plans.find(p => p.id === (SCHED && SCHED.active)) || plans[0]).id, plans } : null; save("sched", SCHED);
    try { const x = dp(); delete x.rot; save("dayplan", dayPlan); } catch (e) {} try { renderGym(); } catch (e) {} };
  // import (ai-coach.js): make these programs the plan in use. The same programs again (under the same name, if one is given) reuse their plan; any other plan is never written over. Returns the plan's name.
  window.wgPlanFrom = (name, slots) => { const ps = plansOf(), lc = x => x.trim().toLowerCase(), key = a => a.filter(Boolean).map(norm).join("|");
    const old = ps.find(p => key(p.slots.slice(0, p.n)) === key(slots) && (!name || lc(p.name) === lc(name)));
    let nm = old ? old.name : name || L("แผน ", "Plan ") + slots.length + L(" วัน", " days"); if (!old) for (let c = 2, b = nm.slice(0, 27); ps.some(p => lc(p.name) === lc(nm)); c++) nm = `${b} ${c}`;
    const plan = { id: old ? old.id : pid(), name: nm, n: slots.length, slots: slots.slice() }, rot = picked && dp().rot;
    setPlans(old ? ps.map(p => p.id === old.id ? plan : p) : [...ps, plan], plan.id);
    if (rot) { dp().rot = rot; save("dayplan", dayPlan); }   // a workout is running: today stays as it is, the new queue starts tomorrow
    return nm; };
  const progNames = (withEmpty) => { const names = []; Object.keys(PROGS).forEach(k => { const p = PROGS[k]; if (k !== "free" && p && !isCardio(p) && (withEmpty || (p.ex || []).length) && !names.some(n => norm(n) === norm(p.name))) names.push(p.name); }); return names; };
  const hasProg = nm => progNames().some(n => norm(n) === norm(nm));

  // list of plans: switch the active one, create, edit, copy, delete
  function openPlans() {
    const draw = () => { const act = SCH(), ps = plansOf();
      openGen(L("แผน", "Plans"), `<div class="pa-step">${L("เลือกแผนที่ใช้อยู่", "Pick the plan in use")}</div>
        ${ps.map(p => `<div class="pln-r"><button type="button" class="pln-pick" data-pa="${esc(p.id)}" aria-pressed="${!!act && act.id === p.id}"><i class="pln-dot"></i><span><b>${esc(p.name)}</b><small>${p.n} ${L("วัน", "days")} · ${esc(p.slots.slice(0, p.n).filter(Boolean).map(short).join(", ") || L("ยังไม่มีโปรแกรม", "no programs yet"))}</small></span></button>
          <span class="pln-ac"><button type="button" data-pe="${esc(p.id)}">${L("แก้", "Edit")}</button><button type="button" data-pc="${esc(p.id)}">${L("สำเนา", "Copy")}</button><button type="button" data-pd="${esc(p.id)}">${L("ลบ", "Delete")}</button></span></div>`).join("")}
        <button type="button" class="btn sticky-b pln-new" data-pnew>+ ${L("สร้างแผน", "New plan")}</button>
        <button type="button" class="pa-new sch-prog" data-pprog>${L("โปรแกรมของฉัน (สร้าง / แก้ / ลบ)", "My programs (create / edit / delete)")} ›</button>
        ${ps.length ? `<button type="button" class="pa-new sch-prog" data-preset>${L("ไม่ใช้แผน (อัตโนมัติตามวันในโปรแกรม)", "No plan (automatic, by program weekdays)")}</button>` : ""}`, b => {
        b.querySelectorAll("[data-pa]").forEach(x => x.addEventListener("click", () => { setPlans(plansOf(), x.dataset.pa); closeGen(); toast(L("เปลี่ยนแผนแล้ว", "Plan switched")); }));
        b.querySelectorAll("[data-pe]").forEach(x => x.addEventListener("click", () => openSchedule(x.dataset.pe)));
        b.querySelectorAll("[data-pc]").forEach(x => x.addEventListener("click", () => { const p = plansOf().find(q => q.id === x.dataset.pc); if (!p) return;
          setPlans([...plansOf(), { ...p, id: pid(), slots: p.slots.slice(), name: (p.name + " " + L("(สำเนา)", "(copy)")).slice(0, 30) }]); draw(); }));
        b.querySelectorAll("[data-pd]").forEach(x => x.addEventListener("click", async () => { const p = plansOf().find(q => q.id === x.dataset.pd); if (!p) return;
          if (!await cfm(`${L("ลบแผน", "Delete plan")}?<br>${esc(p.name)}`, L("โปรแกรมในแผนไม่ถูกลบ", "The programs stay"), L("ลบแผน", "Delete plan"), 1)) return;
          const wasActive = SCH() && SCH().id === p.id; setPlans(plansOf().filter(q => q.id !== p.id)); if (wasActive && SCH()) toast(L("ใช้แผน ", "Now using ") + SCH().name); if (plansOf().length) draw(); else closeGen(); }));
        b.querySelector("[data-pnew]").addEventListener("click", () => openSchedule(null));
        b.querySelector("[data-pprog]").addEventListener("click", () => { closeGen(); document.querySelector("[data-plmine]")?.click(); });
        b.querySelector("[data-preset]")?.addEventListener("click", () => { SCHED = null; save("sched", null); try { const x = dp(); delete x.rot; save("dayplan", dayPlan); } catch (e) {} closeGen(); try { renderGym(); } catch (e) {} toast(L("กลับไปแบบอัตโนมัติแล้ว", "Back to automatic")); });
      }); };
    draw();
  }

  // create / edit one plan (id = null → new)
  const CHK = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>`;
  function openSchedule(id) {
    const cur = id ? plansOf().find(p => p.id === id) : null, leg = legacyRotation().map(r => r.name).filter((n, i, a) => a.findIndex(x => norm(x) === norm(n)) === i);
    const d = cur ? { name: cur.name, n: cur.n, slots: cur.slots.slice(0, cur.n) }
      : { name: L("แผน ", "Plan ") + (plansOf().length + 1), n: Math.min(7, Math.max(1, (!plansOf().length && leg.length) || 4)), slots: plansOf().length ? [] : leg.slice(0, 7) };
    while (d.slots.length < d.n) d.slots.push("");
    let openRow = -1;
    const exN2 = nm => { const k = Object.keys(PROGS).find(q => PROGS[q] && norm(PROGS[q].name) === norm(nm)); return k ? (PROGS[k].ex || []).length : 0; };
    const draw = () => {
      const names = progNames(true);
      const dayOf = new Map(); d.slots.slice(0, d.n).forEach((x, i) => { if (!x) return; const k = norm(x); dayOf.set(k, [...(dayOf.get(k) || []), i + 1]); });   // program → the days it already sits in
      const known = nm => names.some(n => norm(n) === norm(nm)), picked = d.slots.slice(0, d.n).filter(x => x && known(x)).length;
      const rows = [...Array(d.n)].map((_, i) => { const nm = d.slots[i] || "", op = openRow === i, miss = nm && !known(nm), empty0 = nm && !miss && !hasProg(nm);
        return `<div class="sch-r${op ? " open" : ""}${miss ? " miss" : nm ? " has" : " none"}"><div class="sch-top"><i class="sch-no">${i + 1}</i>
          <button type="button" class="sch-pick" data-sr="${i}" aria-expanded="${op}"><b>${nm ? esc(short(nm)) : L("เลือกโปรแกรม", "Pick a program")}</b><small>${miss ? L("ไม่พบโปรแกรมนี้ — เลือกใหม่", "program not found — pick again") : empty0 ? L("ยังไม่มีท่า — เพิ่มท่าก่อนถึงจะเข้าคิว", "no exercises yet — add some to join the queue") : nm ? `${exN2(nm)} ${L("ท่า", "exercises")}` : L("ว่าง — ช่องนี้ถูกข้าม", "empty — this slot is skipped")}</small><em>${op ? "⌃" : "⌄"}</em></button>
          <span class="sch-mv"><button type="button" data-su="${i}" ${i ? "" : "disabled"} aria-label="${L("เลื่อนขึ้น", "Move up")}">↑</button><button type="button" data-sd="${i}" ${i < d.n - 1 ? "" : "disabled"} aria-label="${L("เลื่อนลง", "Move down")}">↓</button></span></div>
          ${op ? `<div class="chips sch-opts">${names.map(n => { const me = !!nm && norm(n) === norm(nm), at = !me && dayOf.get(norm(n));   // in another day already → says which day, not tappable
            return `<button type="button" class="chip${me ? " on" : at ? " used" : ""}" data-sp="${i}" data-n="${esc(n)}" aria-pressed="${me}"${at ? " disabled" : ""}><span>${esc(short(n))}</span>${at ? `<small>${CHK}${L("วัน", "Day")} ${at.join(", ")}</small>` : ""}</button>`; }).join("")}${nm ? `<button type="button" class="chip" data-sp="${i}" data-n="">${L("ล้างช่อง", "Clear")}</button>` : ""}<button type="button" class="chip sch-newp" data-snew="${i}">+ ${L("สร้างโปรแกรมใหม่", "New program")}</button></div>` : ""}</div>`; }).join("");
      const ok = d.slots.slice(0, d.n).some(x => x && hasProg(x)) && d.name.trim();
      openGen(cur ? L("แก้แผน", "Edit plan") : L("สร้างแผน", "New plan"), `<label class="pa-step" for="sch-name">${L("ชื่อแผน", "Plan name")}</label>
        <input id="sch-name" class="sch-name" maxlength="30" value="${esc(d.name)}" autocomplete="off">
        <div class="pa-step">1 · ${L("เล่นกี่วันต่อสัปดาห์?", "Days per week?")}</div>
        <div class="chips sch-n">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" class="chip" data-sn="${n}" aria-pressed="${n === d.n}">${n}</button>`).join("")}</div>
        <div class="pa-step sch-h"><span>2 · ${L("ใส่โปรแกรมในแต่ละวัน", "Drop a program into each day")}</span><span class="sch-cnt">${L("เลือกแล้ว", "Picked")} <b>${picked}/${d.n}</b></span></div>${rows}
        <p class="sch-note">${L("ไม่ผูกกับวันในปฏิทิน: เล่นเสร็จแล้วถึงขยับไปวันถัดไป ถ้าพักหรือพลาด คิวค้างไว้ที่เดิม", "Not tied to calendar dates: the queue moves on only after you finish. Rest or miss a day and it waits.")}</p>
        <button type="button" class="pa-new sch-prog" data-sprog>${L("โปรแกรมทั้งหมด (แก้ท่า / ลบ)", "All programs (edit exercises / delete)")} ›</button>
        <button class="btn primary sticky-b" data-ssave${ok ? "" : " disabled"}>${cur ? L("บันทึกแผน", "Save plan") : L("สร้างแผน", "Create plan")}</button>`, b => {
        const nameEl = b.querySelector("#sch-name"); nameEl.addEventListener("input", () => { d.name = nameEl.value; b.querySelector("[data-ssave]").disabled = !(d.slots.slice(0, d.n).some(x => x && hasProg(x)) && d.name.trim()); });
        b.querySelectorAll("[data-sn]").forEach(x => x.addEventListener("click", () => { d.n = +x.dataset.sn; d.slots.length = Math.min(d.slots.length, d.n); while (d.slots.length < d.n) d.slots.push(""); openRow = -1; draw(); }));
        b.querySelectorAll("[data-sr]").forEach(x => x.addEventListener("click", () => { openRow = openRow === +x.dataset.sr ? -1 : +x.dataset.sr; draw(); }));
        b.querySelectorAll("[data-snew]").forEach(x => x.addEventListener("click", () => { const i = +x.dataset.snew;   // create a program right here, it lands in this slot
          quickProg("gym", curLoc, k => { d.slots[i] = PROGS[k].name; openRow = -1; draw(); }, () => draw()); }));
        b.querySelectorAll("[data-sp]").forEach(x => x.addEventListener("click", () => { d.slots[+x.dataset.sp] = x.dataset.n; openRow = -1; draw(); }));
        const mv = (i, j) => { const a = d.slots[i] || "", c = d.slots[j] || ""; d.slots[i] = c; d.slots[j] = a; openRow = -1; draw(); };
        b.querySelectorAll("[data-su]").forEach(x => x.addEventListener("click", () => mv(+x.dataset.su, +x.dataset.su - 1)));
        b.querySelectorAll("[data-sd]").forEach(x => x.addEventListener("click", () => mv(+x.dataset.sd, +x.dataset.sd + 1)));
        b.querySelector("[data-sprog]").addEventListener("click", () => { closeGen(); document.querySelector("[data-plmine]")?.click(); });
        b.querySelector("[data-ssave]").addEventListener("click", () => { const plan = { id: cur ? cur.id : pid(), name: d.name.trim().slice(0, 30), n: d.n, slots: d.slots.slice(0, d.n) };
          setPlans(cur ? plansOf().map(p => p.id === cur.id ? plan : p) : [...plansOf(), plan], cur ? undefined : plan.id); closeGen(); toast(L("บันทึกแผนแล้ว", "Plan saved")); });
      });
    };
    draw();
  }

  const orig = renderPlan;
  window.renderPlan = function (box) { try { applyRotation(); } catch (e) {} const r = orig.apply(this, arguments); try { week(box); } catch (e) { console.error(e); } return r; };

  /* ---- today's card → sheet (user choice 2 + 4) ----
     done: "Push A · 29 Nov", summary, every exercise as a SET · KG · REPS table (same look as the share card),
           Edit sets | ↗ Share image (+ Undo this entry)
     not started: every exercise with its target and the sets from the last time it was done, Close | ▶ Start */
  const fKg = (kg, u) => (+kg || 0) > 0 ? String(+toDisp(+kg, u) || 0) : "BW";
  const setRow = (q, u) => { const w = miniKgOk(q) ? q.miniKg.map(Number) : [], a = Math.min(...w), z = Math.max(...w); return [w.length && a !== z ? `${fKg(a, u)}–${fKg(z, u)}` : fKg(q.kg, u), esc(repTxt(q))]; };   // rest-pause: its rounds, and the weight range when they differ
  const table = (title, sub, rows, kgLab, nd) => `<div class="tw-tb"><b>${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</b>${rows.length
    ? `<table><tr class="h"><td>${L("เซ็ต", "SET")}</td><td>${kgLab}</td><td>${L("ครั้ง", "REPS")}</td></tr>${rows.map((q, i) => `<tr><td>${twPad(i + 1)}</td><td>${q[0]}</td><td>${q[1]}</td></tr>`).join("")}</table>`
    : `<small class="tw-nd">${nd || L("ยังไม่เคยเล่น", "not done yet")}</small>`}</div>`;
  const methKeep = new Map();   // sets / reps an exercise had before it was switched to Myo-Reps (this visit only)
  function openSheet(k, tab) {
    const P = PROGS[k]; if (!P) return;
    if (isCardio(P)) { planItemDone(k) ? openDoneItem(k) : openPlanItem(k); return; }
    const lg = logs.find(x => x.date === DAY && x.prog === k);
    const exN2 = id => { try { return exName(id, lg); } catch (_) { return id; } };
    const list = P.ex || [];
    if (!tab) { exOpen = null; hs = null; }
    // ---- Exercises tab (shared by "not started" and "done"): edit the program itself — never the workouts already logged ----
    const exRow = (e, i) => { const lock = (() => { try { return isLocked(k, e); } catch (_) { return false; } })(), on = exOpen === e.id, nm = esc(exN({ id: e.id, n: e.n }));
      const my = isMyo(e), mc = myoCfg(e), sr = my ? `MYO ${esc(twPad(e.r || "9-12"))}` : `${esc(twPad(e.s || 3))}×${esc(twPad(e.r || "8-12"))}`;
      const tile = (lab, val, k, a, b) => `<div class="tw-tile"><small>${lab}</small>${val}<span class="tw-pm"><button type="button" data-${k}="-1" aria-label="${a}">−</button><button type="button" data-${k}="1" aria-label="${b}">+</button></span></div>`;
      // ▶ how-to (user choice A): only for exercises that have a demo (GIF / steps / link); opens the how-to sheet, ✕ comes back here
      let how = ""; try { const lc = v => String(v || "").trim().toLowerCase(), q = (typeof EXLIB !== "undefined" && EXLIB.find(z => z.id === e.id || lc(z.n) === lc(e.n))) || e; how = howBtn({ ...q, n: exN({ id: e.id, n: e.n }) }); } catch (_) {}
      // no demo: same ▶ (rows line up) → muscles worked + a YouTube search
      if (!how) how = `<button type="button" class="how-btn" data-nohow="${i}" aria-label="${L("วิธีเล่น", "How to")} ${nm}"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg></button>`;
      return `<div class="tw-cr${on ? " open" : ""}" data-ei="${i}"><div class="tw-cl"><span class="tw-chip">${how}<button type="button" class="tw-cx" data-etog2 aria-hidden="true" tabindex="-1">${sr}</button></span><button type="button" class="tw-ct" data-etog aria-expanded="${on}"><b>${lock ? "🔒 " : ""}${nm}</b><span class="tw-cv">${on ? "⌃" : "›"}</span></button></div>
        ${on ? `<div class="myo-seg" role="group" aria-label="${L("วิธีเล่น", "Training method")}"><button type="button" data-meth="straight" aria-pressed="${!my}">Straight Sets</button><button type="button" data-meth="myo" aria-pressed="${my}">Myo-Reps</button></div>${my ? `<div class="tw-tiles myo-t1">
          <div class="tw-tile"><small>${L("เซ็ตแรก · ครั้ง", "FIRST SET")}</small><input type="text" data-er value="${esc(twPad(e.r || "9-12"))}" aria-label="${L("ครั้งของเซ็ตแรก", "Reps of the first set")}"><span class="tw-pm"><button type="button" data-sm="r" aria-label="${L("ลดครั้ง", "Fewer reps")}">−</button><button type="button" data-sp="r" aria-label="${L("เพิ่มครั้ง", "More reps")}">+</button></span></div>
          ${tile(L("แล้วพัก", "THEN REST"), `<b>${fmt(mc.first)}</b>`, "mfirst", L("พักน้อยลง", "Less rest"), L("พักเพิ่ม", "More rest"))}</div>
        <div class="tw-tiles">${tile(L("Mini · ครั้ง", "MINI REPS"), `<b>${mc.reps}</b>`, "mreps", L("ลดครั้งต่อ mini", "Fewer mini reps"), L("เพิ่มครั้งต่อ mini", "More mini reps"))}
          ${tile(L("สูงสุด · เซ็ต", "MAX MINIS"), `<b>${mc.max}</b>`, "mmax", L("ลด mini-set", "Fewer mini-sets"), L("เพิ่ม mini-set", "More mini-sets"))}
          ${tile(L("พัก mini", "MINI REST"), `<b>${fmt(mc.rest)}</b>`, "mrest", L("พัก mini น้อยลง", "Less mini rest"), L("พัก mini เพิ่ม", "More mini rest"))}</div>` : `<div class="tw-tiles">
          <div class="tw-tile"><small>${L("เซ็ต", "SETS")}</small><b data-es>${esc(twPad(e.s || 3))}</b><span class="tw-pm"><button type="button" data-sm="s" aria-label="${L("ลดเซ็ต", "Fewer sets")}">−</button><button type="button" data-sp="s" aria-label="${L("เพิ่มเซ็ต", "More sets")}">+</button></span></div>
          <div class="tw-tile"><small>${L("ครั้ง", "REPS")}</small><input type="text" data-er value="${esc(twPad(e.r || "8-12"))}" aria-label="${L("ครั้ง", "Reps")}"><span class="tw-pm"><button type="button" data-sm="r" aria-label="${L("ลดครั้ง", "Fewer reps")}">−</button><button type="button" data-sp="r" aria-label="${L("เพิ่มครั้ง", "More reps")}">+</button></span></div>
          <div class="tw-tile"><small>${L("พัก/เซ็ต", "REST")}</small><b data-rest>${(() => { try { return fmt(restFor(e)); } catch (_) { return "1:30"; } })()}</b><span class="tw-pm"><button type="button" data-rsm aria-label="${L("ลดเวลาพัก", "Less rest")}">−</button><button type="button" data-rsp aria-label="${L("เพิ่มเวลาพัก", "More rest")}">+</button></span></div></div>`}
        <div class="tw-icb">${lock ? "" : `<button type="button" data-esw><i>⇄</i>${L("เปลี่ยน", "Change")}</button>`}<button type="button" data-eup${i ? "" : " disabled"}><i>↑</i>${L("ขึ้น", "Up")}</button><button type="button" data-edn${i < list.length - 1 ? "" : " disabled"}><i>↓</i>${L("ลง", "Down")}</button>${lock ? "" : `<button type="button" data-erm><i><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></i>${L("ลบ", "Remove")}</button>`}</div>` : ""}</div>`; };
    const exHtml = () => `<div class="tw-el">${list.map(exRow).join("")}</div>
      <div class="tw-eadd"><button type="button" class="tw-eaddb" data-eadd>+ ${L("เพิ่มท่า", "Add exercise")}</button><button type="button" class="tw-efull" data-efull>${L("แก้โปรแกรมเต็ม", "Full editor")} ›</button></div>`;
    // a logged workout keeps its own exercise names, so removing / changing one here can't relabel history
    const keepNames = (id, name) => { let ch = false; logs.forEach(l => { if (l.ex && l.ex[id] && !(l.names && l.names[id])) { l.names = { ...(l.names || {}), [id]: name }; ch = true; } }); if (ch) save("gymlog", logs); };
    const bindEx = b => {
      // every change saves the program right away (like the program editor) and redraws this tab in place
      const sc = () => [document.querySelector("#gen-sheet .sheet-in"), document.getElementById("gen-body")].filter(Boolean);
      const redraw = () => { const el = sc(), y = el.map(x => x.scrollTop); saveProgs(); try { renderGym(); } catch (e) {} openSheet(k, "ex"); el.forEach((x, i) => { x.scrollTop = y[i]; }); };
      const mine = () => typeof draft !== "undefined" && draft && draft.ex && (draft.prog || (typeof cur !== "undefined" ? cur : "")) === k;   // only this program's workout in progress
      const drop = id => { if (mine() && draft.ex[id]) { delete draft.ex[id]; save("gymdraft", draft); } };   // stored too: rows that are still there count as sets to keep
      const pick = (onPick, like) => openLib({ skip: new Set(list.map(x => x.id)), like, onPick: x => { onPick(x); redraw(); } });   // like: exercise being swapped → its muscle tab preselected
      const stepR = (r, d) => { const v = String(r || "").trim(), m = v.match(/^(\d+)\s*-\s*(\d+)$/);
        if (/^\d+$/.test(v)) return String(Math.max(1, Math.min(50, +v + d)));
        if (m) { const lo = Math.max(1, +m[1] + d), hi = Math.max(lo, +m[2] + d); return `${lo}-${hi}`; } return v; };
      b.querySelectorAll("[data-ei]").forEach(r => { const i = +r.dataset.ei, e = list[i];
        r.querySelectorAll("[data-etog], [data-etog2]").forEach(x => x.addEventListener("click", () => { exOpen = exOpen === e.id ? null : e.id; const el = sc(), y = el.map(x => x.scrollTop); openSheet(k, "ex"); el.forEach((x, j) => { x.scrollTop = y[j]; }); }));
        r.querySelector("[data-nohow]")?.addEventListener("click", () => { const name = exN({ id: e.id, n: e.n }); let fig = ""; try { const [pm, sm] = musOf(e), P1 = new Set(pm), S1 = new Set(sm); fig = bodySVG(pm, sm, 170, m => P1.has(m) ? "#FFC93C" : S1.has(m) ? "#D9DADC" : null); } catch (_) {}
          openGen(esc(name), `${fig ? `<div class="tw-nhfig">${fig}</div>` : ""}<small class="note">${L("ยังไม่มีรูปวิธีเล่นของท่านี้ — ลองดูคลิปใน YouTube", "No demo for this exercise yet — try a video on YouTube")}</small>
            <a class="btn" href="https://www.youtube.com/results?search_query=${encodeURIComponent(name + " how to")}" target="_blank" rel="noopener">▶ ${L("ค้นใน YouTube", "Search YouTube")}</a><button class="btn primary sticky-b" data-gen-close>${t("เข้าใจแล้ว")}</button>`); });
        if (exOpen !== e.id) return;
        const setS = v => { v = Math.max(1, Math.min(10, v)); if (v === +e.s) return; e.s = v; drop(e.id); redraw(); };
        r.querySelector('[data-sm="s"]')?.addEventListener("click", () => setS((+e.s || 3) - 1));
        r.querySelector('[data-sp="s"]')?.addEventListener("click", () => setS((+e.s || 3) + 1));
        const setR = v => { v = String(v || "").trim().replace(/(^|[^\d.:])0+(?=\d)/g, "$1"); if (!v || v === String(e.r)) return; e.r = v; redraw(); };
        r.querySelector('[data-sm="r"]').addEventListener("click", () => setR(stepR(e.r || "8", -1)));
        r.querySelector('[data-sp="r"]').addEventListener("click", () => setR(stepR(e.r || "8", 1)));
        const ri = r.querySelector("[data-er]");
        ri.addEventListener("change", () => { if (!ri.value.trim()) { ri.value = twPad(e.r); return; } setR(ri.value); });
        ri.addEventListener("keydown", ev => { if (ev.key === "Enter") ri.blur(); });
        // rest per set: the same per-exercise setting as ⏱ in the workout (restCfg, synced), 15 s steps, 0:15–10:00
        const setRest = d => { try { restCfg[e.id] = Math.max(15, Math.min(600, restFor(e) + d)); save("restcfg", restCfg); r.querySelector("[data-rest]").textContent = fmt(restCfg[e.id]); } catch (err) { console.error(err); } };
        r.querySelector("[data-rsm]")?.addEventListener("click", () => setRest(-15));
        r.querySelector("[data-rsp]")?.addEventListener("click", () => setRest(15));
        // training method: straight sets ⇄ Myo-Reps; switching back brings the old sets / reps with it
        r.querySelectorAll("[data-meth]").forEach(x => x.addEventListener("click", () => { const on = x.dataset.meth === "myo"; if (on === isMyo(e)) return;
          if (mine() && (draft.ex[e.id] || []).some(hasWork)) { toast(L("ท่านี้มีเซ็ตที่ทำแล้ว จบเวทก่อนค่อยเปลี่ยนวิธี", "This exercise has sets done. Finish the workout, then change the method")); return; }
          if (on) { methKeep.set(e, { s: e.s, r: e.r }); e.s = 1; e.r = "9-12"; e.method = "myo_reps"; e.myo = { ...MYO_DEF }; }
          else { const o = methKeep.get(e) || { s: 3, r: "8-12" }; e.s = o.s; e.r = o.r; delete e.method; delete e.myo; } drop(e.id); redraw(); }));
        const setM = (k, step, lo, hi) => r.querySelectorAll(`[data-m${k}]`).forEach(x => x.addEventListener("click", () => { const c = myoCfg(e), v = Math.max(lo, Math.min(hi, c[k] + step * +x.dataset["m" + k])); if (v === c[k]) return; e.myo = { ...c, [k]: v }; redraw(); }));
        setM("first", 5, 10, 180); setM("reps", 1, 1, 10); setM("max", 1, 1, 8); setM("rest", 5, 5, 120);
        const mv = d => { list.splice(i + d, 0, list.splice(i, 1)[0]); redraw(); };
        r.querySelector("[data-eup]").addEventListener("click", () => mv(-1));
        r.querySelector("[data-edn]").addEventListener("click", () => mv(1));
        r.querySelector("[data-esw]")?.addEventListener("click", () => pick(x => { keepNames(e.id, e.n); const n = { ...libPick(x), ...planOf(e) }; if (e.main) n.main = 1; list[i] = n; drop(e.id); exOpen = n.id; }, e));
        r.querySelector("[data-erm]")?.addEventListener("click", async () => {
          if (list.length < 2) { toast(L("โปรแกรมต้องมีอย่างน้อย 1 ท่า", "A program needs at least 1 exercise")); return; }
          if (!await cfm(`${L("ลบท่า", "Remove")}?<br>${esc(exN({ id: e.id, n: e.n }))}`, "", L("ลบท่า", "Remove"), 1)) return;
          keepNames(e.id, e.n); list.splice(i, 1); drop(e.id); exOpen = null; redraw(); });
      });
      b.querySelector("[data-eadd]").addEventListener("click", () => pick(x => { const l = list[list.length - 1]; const m = isMyo(l); list.push({ ...libPick(x), s: (!m && l && +l.s) || 3, r: (!m && l && l.r) || "8-12" }); }));
      b.querySelector("[data-efull]").addEventListener("click", () => { closeGen(); try { pmOnly = k; pmFromList = false; pmReturn = () => openSheet(k, "ex"); renderPM(); document.getElementById("pm-modal").hidden = false; } catch (e) { console.error(e); } });
    };
    const tabsHtml = (opts, on) => `<div class="tw-tabs" role="tablist">${opts.map(([v, l]) => `<button type="button" role="tab" data-twtab="${v}" aria-selected="${on === v}">${l}</button>`).join("")}</div>`;

    if (lg) {
      // done (user request): Logged = what was done (tables, Undo, Edit sets, Share) · Exercises = edit the program for next time
      doneTab = tab === "ex" ? "ex" : "log";
      const ids = Object.keys(lg.ex || {}).filter(id => (lg.ex[id] || []).length), sets = ids.reduce((a, id) => a + lg.ex[id].length, 0);
      const date = new Date(lg.date + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short" });
      const sum = [placeOf(k), nU(sets, "เซ็ต"), `${Math.round(volOf(lg)).toLocaleString()} kg`, +lg.dur > 0 ? fmtDur(+lg.dur) : ""].filter(Boolean).join(" · ");
      const tabs = tabsHtml([["log", L("ที่เล่นแล้ว", "Logged")], ["ex", L("ท่า", "Exercises")]], doneTab);
      const body = doneTab === "log"
        ? `<div class="tw-tbs">${ids.map(id => { const u = uOf(id); return table(exN2(id), "", lg.ex[id].map(q => setRow(q, u)), (u || "kg").toUpperCase()); }).join("")}</div>
        <button type="button" class="tw-undo" data-twu>${L("ยกเลิกที่บันทึก", "Undo this entry")}</button>
        <div class="actions sheet-act"><button type="button" class="btn" data-twed>${L("แก้เซ็ต", "Edit sets")}</button><button type="button" class="btn primary" data-twsh>↗ ${L("แชร์รูป", "Share image")}</button></div>`
        : `<small class="tw-enote">${L("แก้ท่าของโปรแกรม — มีผลครั้งถัดไป, ที่เล่นไปแล้วไม่เปลี่ยน", "Edits the program for next time — what you logged stays as it is")}</small>${exHtml()}
        <div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ปิด", "Close")}</button></div>`;
      openGen(`${esc(short(P.name))} · ${esc(date)}`, `<small class="note">${esc(sum)}</small>${tabs}${body}`, b => {
        b.querySelectorAll("[data-twtab]").forEach(x => x.addEventListener("click", () => { if (x.dataset.twtab !== doneTab) openSheet(k, x.dataset.twtab); }));
        if (doneTab === "ex") { bindEx(b); return; }
        b.querySelector("[data-twsh]").addEventListener("click", () => { closeGen(); try { openShare(lg); } catch (e) { console.error(e); } });
        b.querySelector("[data-twed]").addEventListener("click", () => { closeGen(); try { openHistoryEdit(lg); } catch (e) { console.error(e); } });
        b.querySelector("[data-twu]").addEventListener("click", async () => { const day = DAY; if (!await askDelDone(k, day, lg)) return;
          closeGen(); logs = logs.filter(l => { const it = l.date === day && l.prog === k; if (it) logGone(l); return !it; }); save("gymlog", logs); renderAll(); });
      });
      return;
    }
    // not started: targets + what you did last time on each exercise
    // latest sets of this exercise from ANY program, today included (Push A today → Push B's "last" — same as the workout prefill);
    // same place first, then anywhere; also matches the same exercise saved under another id (by name)
    const exNm = id => { try { return String(exOf(id).n || "").trim().toLowerCase(); } catch (e) { return ""; } };
    const pLoc = (() => { try { return locOf(P); } catch (e) { return "*"; } })();
    const lastSets = id => { const nm = exNm(id);
      const find = sameLoc => { for (let i = logs.length - 1; i >= 0; i--) { const l = logs[i]; if (l.date > DAY) continue;
        if (sameLoc) { let ll = null; try { ll = logLoc(l); } catch (e) {} if (pLoc === "*" || ll !== pLoc) continue; }
        const ex = l.ex || {}; let s2 = ex[id];
        if (!(s2 && s2.length) && nm) { const k2 = Object.keys(ex).find(q => q !== id && exNm(q) === nm); if (k2) s2 = ex[k2]; }
        if (s2 && s2.length) return s2; } return null; };
      return find(true) || find(false); };
    /* History tab (user choice 2): a week strip like the iPhone calendar. Yellow dot = this program was logged that day,
       silver dot = another workout that day. Tap a dot day → every exercise of this program with the sets done that day
       (from this program first, else any program that had the same exercise). ‹ › / swipe = other weeks, "Nov 2026 ▾" = month view. */
    const isW = l => l && l.ex && Object.keys(l.ex).length && !(PROGS[l.prog] && isCardio(PROGS[l.prog]));
    const mine = l => l.prog === k || norm(logName(l)) === norm(P.name);
    const mineOn = ds => logs.some(l => l.date === ds && isW(l) && mine(l));
    const setsIn = (l, id) => { const ex = l.ex || {}; if (ex[id] && ex[id].length) return [id, ex[id]]; const nm = exNm(id);
      if (nm) { const q = Object.keys(ex).find(z => z !== id && exNm(z) === nm); if (q && ex[q].length) return [q, ex[q]]; } return null; };
    const rel = l => list.some(e => setsIn(l, e.id));   // another workout counts only if it has one of this program's exercises
    const anyOn = ds => logs.some(l => l.date === ds && isW(l) && rel(l));
    const dayLogs = ds => logs.filter(l => l.date === ds && isW(l)).sort((a, c) => mine(c) - mine(a));
    const mon = ds => { const d = new Date(ds + "T12:00:00"); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
    const dFmt = (ds, o) => new Date(ds + "T12:00:00").toLocaleDateString(LOC(), o);
    // opens on the latest day any of these exercises was done (today in another program counts — same as LAST before)
    if (!hs || hs.k !== k) { const sel = logs.filter(l => isW(l) && l.date <= DAY && (mine(l) || rel(l))).map(l => l.date).sort().pop() || null;
      hs = { k, sel, wk: mon(sel || DAY), cal: false, mo: (sel || DAY).slice(0, 7) }; }
    const dayBtn = (ds, lab) => { const fut = ds > DAY, m = mineOn(ds), o = !m && anyOn(ds), on = ds === hs.sel;
      return `<button type="button" class="tw-dd${m ? " t" : o ? " o" : ""}${on ? " sel" : ""}" data-hday="${ds}"${fut || !(m || o) ? " disabled" : ""} aria-pressed="${on}" aria-label="${esc(dFmt(ds, { weekday: "long", day: "numeric", month: "long" }))}">${lab}<b>${twPad(+ds.slice(8))}</b></button>`; };
    const histHtml = () => {
      const days = [...Array(7)].map((_, i) => dayAdd(hs.wk, i)), wd = ds => esc(dFmt(ds, { weekday: "narrow" }));
      const moLab = esc(dFmt(dayAdd(hs.wk, 3), { month: "short", year: "numeric" }));
      const rng = `${+days[0].slice(8)}–${esc(dFmt(days[6], { day: "numeric", month: "short" }))}`;
      let cal = "";
      if (hs.cal) { const f = hs.mo + "-01", lead = (new Date(f + "T12:00:00").getDay() + 6) % 7, n = new Date(+hs.mo.slice(0, 4), +hs.mo.slice(5, 7), 0).getDate();
        cal = `<div class="tw-cal"><div class="tw-calh"><button type="button" data-hmo="-1" aria-label="${L("เดือนก่อน", "Previous month")}">‹</button><b>${esc(dFmt(f, { month: "long", year: "numeric" }))}</b><button type="button" data-hmo="1"${hs.mo >= DAY.slice(0, 7) ? " disabled" : ""} aria-label="${L("เดือนถัดไป", "Next month")}">›</button></div>
          ${[...Array(7)].map((_, i) => `<span class="tw-cw">${wd(dayAdd(mon(DAY), i))}</span>`).join("")}${"<span></span>".repeat(lead)}${[...Array(n)].map((_, i) => dayBtn(`${hs.mo}-${String(i + 1).padStart(2, "0")}`, "")).join("")}</div>`; }
      const strip = `<div class="tw-hw"><div class="tw-hwh"><button type="button" data-hcal aria-expanded="${hs.cal}">${moLab} ${hs.cal ? "⌃" : "▾"}</button><span>${rng}</span></div>${cal}
        <div class="tw-ws" data-hws><button type="button" class="tw-wa" data-hwk="-1" aria-label="${L("สัปดาห์ก่อน", "Previous week")}">‹</button>${days.map(ds => dayBtn(ds, wd(ds))).join("")}<button type="button" class="tw-wa" data-hwk="1"${dayAdd(hs.wk, 7) > DAY ? " disabled" : ""} aria-label="${L("สัปดาห์ถัดไป", "Next week")}">›</button></div></div>`;
      if (!hs.sel) return `${strip}<small class="tw-nd">${L("ยังไม่เคยเล่นท่าในโปรแกรมนี้", "No exercise of this program logged yet")}</small>`;
      const dl = dayLogs(hs.sel), ml = dl.find(mine), ago = Math.round((new Date(DAY + "T12:00:00") - new Date(hs.sel + "T12:00:00")) / 864e5);
      const where = (() => { try { return locName(logLoc(dl[0])); } catch (e) { return ""; } })(), others = ml ? "" : [...new Set(dl.map(l => short(logName(l))).filter(Boolean))].join(", ");
      const head = `<div class="tw-hdh"><span><b>${esc(dFmt(hs.sel, { weekday: "short", day: "numeric", month: "short" }))}</b>${where ? ` · ${esc(where)}` : ""}${others ? ` · ${esc(others)}` : ""}</span><span>${ago === 0 ? L("วันนี้", "today") : ago === 1 ? L("เมื่อวาน", "yesterday") : `${ago} ${L("วันก่อน", "days ago")}`}</span></div>`;
      const seen = new Set(), nd = `— ${L("ไม่ได้เล่นวันนั้น", "not done that day")}`;
      const rows = list.map(e => { const u = uOf(e.id); let hit = null; for (const l of dl) { hit = setsIn(l, e.id); if (hit) { seen.add(hit[0]); break; } }
        return table(exN({ id: e.id, n: e.n }), isMyo(e) ? planTxt(e) : `${twPad(e.s || 3)}×${twPad(e.r || "8-12")}`, hit ? hit[1].map(q => setRow(q, u)) : [], (u || "kg").toUpperCase(), nd).replace('<div class="tw-tb">', `<div class="tw-tb" data-twbf="${esc(e.id)}" role="button" tabindex="0">`); });
      if (ml) Object.keys(ml.ex).filter(id => !seen.has(id) && ml.ex[id].length).forEach(id => { const u = uOf(id); let nm = id; try { nm = exName(id, ml); } catch (e) {}
        rows.push(table(nm, "", ml.ex[id].map(q => setRow(q, u)), (u || "kg").toUpperCase())); });   // done that day but no longer in the program
      return `${strip}${head}<div class="tw-tbs">${rows.join("")}</div>`; };
    const bindHist = b => {
      const re = () => { const sc = [document.querySelector("#gen-sheet .sheet-in"), document.getElementById("gen-body")].filter(Boolean), y = sc.map(x => x.scrollTop); openSheet(k, "hist"); sc.forEach((x, i) => { x.scrollTop = y[i]; }); };
      const wk = d => { const w = dayAdd(hs.wk, 7 * d); if (w > DAY) return; hs.wk = w; hs.mo = dayAdd(w, 3).slice(0, 7); re(); };
      b.querySelectorAll("[data-hday]").forEach(x => x.addEventListener("click", () => { hs.sel = x.dataset.hday; hs.wk = mon(hs.sel); if (hs.cal) { hs.cal = false; hs.mo = hs.sel.slice(0, 7); } re(); }));
      b.querySelectorAll("[data-hwk]").forEach(x => x.addEventListener("click", () => wk(+x.dataset.hwk)));
      b.querySelector("[data-hcal]")?.addEventListener("click", () => { hs.cal = !hs.cal; if (hs.cal) hs.mo = dayAdd(hs.wk, 3).slice(0, 7); re(); });
      b.querySelectorAll("[data-hmo]").forEach(x => x.addEventListener("click", () => { const d = new Date(hs.mo + "-15T12:00:00"); d.setMonth(d.getMonth() + +x.dataset.hmo); const m = iso(d).slice(0, 7); if (m > DAY.slice(0, 7)) return; hs.mo = m; re(); }));
      const ws = b.querySelector("[data-hws]"); let x0 = null;   // swipe the strip: right = earlier week, left = later
      ws?.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
      ws?.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 45) wk(dx > 0 ? -1 : 1); });
    };
    const rs = rotState(), last = logs.reduce((d, l) => norm(logName(l)) === norm(P.name) && l.date > d ? l.date : d, "");
    const sub = [detail(P.name), nU(P.ex.length, "ท่า"), `~${estMin(P)} ${t("นาที")}`, last ? `${L("ล่าสุด", "last done")} ${new Date(last + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short" })}` : ""].filter(Boolean).join(" · ");
    const isNext = rs.R[rs.next] && norm(rs.R[rs.next].name) === norm(P.name);
    // two tabs (user request): Exercises = edit the program right here · History = last time per exercise
    if (tab === "ex" || tab === "hist") sheetTab = tab; lsSet("tw-tab", sheetTab);
    const hist = sheetTab === "hist";
    const tabs = tabsHtml([["ex", L("ท่า", "Exercises")], ["hist", L("ประวัติ", "History")]], sheetTab);
    const body = hist ? `${histHtml()}
      <button type="button" class="tw-bfgo" data-twbf="">✎ ${L("ใส่ย้อนหลัง", "Log a missed workout")}</button>`
      : exHtml();
    openGen(`${esc(short(P.name))}${isNext ? ` · ${L("ถัดไปในคิว", "next in line")}` : ""}`, `<small class="note">${esc(sub)}</small>${tabs}${body}
      <div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ปิด", "Close")}</button><button type="button" class="btn primary" data-twgo>▶ ${L("เริ่ม", "Start")}</button></div>`, b => {
      b.querySelector("[data-twgo]").addEventListener("click", () => { closeGen(); startPlanItem(k, true); });
      b.querySelectorAll("[data-twtab]").forEach(x => x.addEventListener("click", () => { if (x.dataset.twtab !== sheetTab) openSheet(k, x.dataset.twtab); }));
      b.querySelectorAll("[data-twbf]").forEach(x => x.addEventListener("click", () => openBackfill(k, x.dataset.twbf, lastSets, x.dataset.twbf && hs && hs.sel && mineOn(hs.sel) ? { date: hs.sel, ex: {} } : null)));
      if (hist) bindHist(b); else bindEx(b);
    });
  }

  /* ---- forgot to log: enter a past workout of this program, exercise by exercise (user request).
     Numbers start from the last time; saved as a normal gymlog record of that day (Stats, LAST, prefill, rotation all see it).
     A day that already has this program logged keeps its other exercises; the ticked ones are replaced. ---- */
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dayAdd = (ds, n) => { const d = new Date(ds + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  function openBackfill(k, focusId, lastSets, keep) {
    const P = PROGS[k]; if (!P || isCardio(P)) return;
    const yday = dayAdd(TODAY, -1);
    const st = keep || { date: DAY < TODAY ? DAY : yday, ex: {} };
    const dayLg = logs.find(l => l.date === st.date && l.prog === k);   // editing a logged day: start from what was logged; exercises not done that day stay unticked
    (P.ex || []).forEach(e => { if (st.ex[e.id]) return; const u = uOf(e.id), own = dayLg && dayLg.ex && dayLg.ex[e.id] && dayLg.ex[e.id].length ? dayLg.ex[e.id] : null, ls = own || lastSets(e.id), rp = /^\d+$/.test(String(e.r || "")) ? String(e.r) : "";
      st.ex[e.id] = ls ? { on: !dayLg || !!own || e.id === focusId, rows: ls.map(q => { const r = [+q.kg > 0 ? String(toDisp(+q.kg, u)) : "", String(q.reps ?? "")]; if (own) r.push({ q, kg: r[0], reps: r[1], date: st.date }); else if (q.myo) r.push({ q: { kg: +q.kg || 0, reps: +q.reps, ...roundsPart(q) }, kg: r[0], reps: r[1], date: "" }); return r; }) }   // the 3rd item = the logged set itself, so an untouched row is saved back whole (rest-pause rounds, their weights, RIR); a Myo-Reps set copied from last time keeps its rounds too (date "" = any day)
        : { on: false, rows: Array.from({ length: +e.s || 3 }, () => ["", ""]), rp }; });   // never done: empty, target reps as the hint
    const had = () => logs.some(l => l.date === st.date && l.prog === k);
    const exBlock = e => { const x = st.ex[e.id], u = (uOf(e.id) || "kg");
      return `<div class="tw-bfe${x.on ? " on" : ""}" data-bfe="${esc(e.id)}"><button type="button" class="tw-bfck" data-bfck aria-pressed="${x.on}" aria-label="${esc(exN({ id: e.id, n: e.n }))}"></button>
        <b>${esc(exN({ id: e.id, n: e.n }))} <small>· ${esc(planTxt(e))}</small></b>
        ${x.on ? `<div class="tw-bfr">${x.rows.map((r, i) => `<span class="tw-bfn">${i + 1}</span><input type="text" inputmode="decimal" data-bfkg="${i}" value="${esc(r[0])}" placeholder="${u === "lb" ? "lb" : "kg"}" aria-label="${L("เซ็ต", "Set")} ${i + 1} ${u}"><span class="tw-bfx">×</span><input type="text" inputmode="numeric" data-bfrp="${i}" value="${esc(r[1])}" placeholder="${esc(x.rp || L("ครั้ง", "reps"))}" aria-label="${L("เซ็ต", "Set")} ${i + 1} ${L("ครั้ง", "reps")}">`).join("")}</div>
        <span class="tw-bfs"><button type="button" data-bfadd>+ ${L("เซ็ต", "Set")}</button>${x.rows.length > 1 ? `<button type="button" data-bfdel>− ${L("เซ็ต", "Set")}</button>` : ""}</span>` : ""}</div>`; };
    const dLab = ds => new Date(ds + "T12:00:00").toLocaleDateString(LOC(), { weekday: "short", day: "numeric", month: "short" });
    openGen(`${esc(short(P.name))} · ${L("ใส่ย้อนหลัง", "Log a missed workout")}`, `<small class="note">${L("ลืมจด? ใส่เซ็ตที่เล่นไปแล้ว — เลขเริ่มจากครั้งก่อน แก้ได้", "Forgot to log? Enter what you did — numbers start from last time")}</small>
      <div class="tw-bfd"><button type="button" data-bfday="${TODAY}" aria-pressed="${st.date === TODAY}">${L("วันนี้", "Today")}</button><button type="button" data-bfday="${yday}" aria-pressed="${st.date === yday}">${L("เมื่อวาน", "Yesterday")}</button>
        <label class="tw-bfdi"><input type="date" data-bfdate max="${TODAY}" value="${st.date}"><span>${esc(dLab(st.date))}</span></label></div>
      ${had() ? `<small class="tw-bfhad">${L("มีบันทึกวันนั้นแล้ว — จะอัปเดตท่าที่ติ๊ก", "Already logged that day — ticked exercises get updated")}</small>` : ""}
      <div class="tw-bfl">${(P.ex || []).map(exBlock).join("")}</div>
      <div class="actions sheet-act"><button type="button" class="btn" data-bfback>${L("ยกเลิก", "Cancel")}</button><button type="button" class="btn primary" data-bfsave>✓ ${L("บันทึก", "Save")}</button></div>`, b => {
      const again = () => { const sc = [document.querySelector("#gen-sheet .sheet-in"), document.getElementById("gen-body")].filter(Boolean), y = sc.map(x => x.scrollTop);
        openBackfill(k, null, lastSets, st); sc.forEach((x, i) => { x.scrollTop = y[i]; }); };   // re-render in place, keep the scroll
      const sync = () => b.querySelectorAll("[data-bfe]").forEach(el => { const x = st.ex[el.dataset.bfe]; if (!x) return;
        el.querySelectorAll("[data-bfkg]").forEach(i => { x.rows[+i.dataset.bfkg][0] = i.value.trim(); });
        el.querySelectorAll("[data-bfrp]").forEach(i => { x.rows[+i.dataset.bfrp][1] = i.value.trim(); }); });
      // another day: start from that day's own log again; only the exercises changed here keep their numbers
      const toDay = ds => { if (ds !== st.date) Object.keys(st.ex).forEach(id => { if (!st.ex[id].touched) delete st.ex[id]; }); st.date = ds; again(); };
      b.querySelectorAll("[data-bfday]").forEach(x => x.addEventListener("click", () => { sync(); toDay(x.dataset.bfday); }));
      b.querySelector("[data-bfdate]").addEventListener("change", e => { const v = e.target.value; if (!v || v > TODAY) return; sync(); toDay(v); });
      b.querySelectorAll("[data-bfe]").forEach(el => { const x = st.ex[el.dataset.bfe];
        const tog = () => { sync(); x.on = !x.on; x.touched = 1; again(); };
        el.querySelector("[data-bfck]").addEventListener("click", tog);
        el.querySelector(":scope > b").addEventListener("click", tog);
        el.querySelectorAll("input").forEach(i => i.addEventListener("input", () => { x.touched = 1; if (!x.on && i.value.trim()) { x.on = true; el.classList.add("on"); el.querySelector("[data-bfck]").setAttribute("aria-pressed", "true"); } }));
        el.querySelector("[data-bfadd]")?.addEventListener("click", () => { sync(); const l = x.rows[x.rows.length - 1] || ["", ""]; x.rows.push([l[0], l[1]]); x.on = true; x.touched = 1; again(); });
        el.querySelector("[data-bfdel]")?.addEventListener("click", () => { sync(); x.rows.pop(); x.touched = 1; again(); });
      });
      b.querySelector("[data-bfback]").addEventListener("click", () => st.close ? closeGen() : openSheet(k));
      b.querySelector("[data-bfsave]").addEventListener("click", () => {
        sync();
        const ex = {}, names = {};
        (P.ex || []).forEach(e => { const x = st.ex[e.id]; if (!x || !x.on) return; const u = uOf(e.id);
          const sets = x.rows.filter(r => +r[1] > 0).map(r => r[2] && r[2].kg === r[0] && r[2].reps === r[1] && (!r[2].date || r[2].date === st.date) ? r[2].q : { kg: +fromDisp(r[0] === "" ? "" : +String(r[0]).replace(",", "."), u) || 0, reps: +r[1] });
          if (sets.length) { ex[e.id] = sets; names[e.id] = e.n; } });
        if (!Object.keys(ex).length) { toast(L("ใส่จำนวนครั้งอย่างน้อย 1 เซ็ต", "Enter reps for at least one set")); return; }
        const date = st.date > TODAY ? TODAY : st.date, i = logs.findIndex(l => l.date === date && l.prog === k);
        if (i >= 0) { const o = logs[i]; logs[i] = Object.assign({}, o, { ex: Object.assign({}, o.ex, ex), names: Object.assign({}, o.names || {}, names) }); }
        else { const loc = (() => { try { const l = locOf(P); return l === "*" ? (P.lastLoc || curLoc) : l; } catch (e) { return curLoc; } })();
          const rec = { date, prog: k, ex, names, loc, back: 1 }; if (P.name) rec.pn = P.name; if (date === TODAY) rec.at = Date.now(); logs.push(rec); }
        logs.sort((a, c) => a.date.localeCompare(c.date)); save("gymlog", logs);
        // an earlier day changes what's next in line: let today's rotation pick again (only while no weights are logged today)
        if (date !== TODAY) { try { const d = dp(); if (d.rot && !logs.some(l => l.date === TODAY && PROGS[l.prog] && !isCardio(PROGS[l.prog]))) { delete d.rot; save("dayplan", dayPlan); } } catch (e) {} }
        closeGen(); toast(`${L("บันทึก", "Saved")} ${short(P.name)} · ${new Date(date + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short" })}`);
        try { renderAll(); } catch (e) { try { renderGym(); } catch (_) {} }
      });
      if (focusId) { const el = b.querySelector(`[data-bfe="${CSS.escape(focusId)}"]`); if (el) setTimeout(() => el.scrollIntoView({ block: "center" }), 60); }
    });
  }

  // from a past day on Today: Cancel closes the sheet (there is no program sheet under it); numbers start from the last log before that day
  window.wgBackfill = k => openBackfill(k, null, id => { const l = logs.filter(x => x.date < DAY && x.ex && x.ex[id] && x.ex[id].length).pop(); return l ? l.ex[id] : null; }, { date: DAY, ex: {}, close: 1 });

  function week(box) {
    box.classList.add("tw-on");
    box.querySelector(".tw")?.remove();
    const today = TODAY;
    const tKs = (() => { const ks = planList().slice(); if (picked && cur && PROGS[cur] && cur !== "free" && !ks.includes(cur) && !planItemDone(cur)) ks.unshift(cur); return ks; })();
    const wKs = tKs.filter(q => PROGS[q] && !isCardio(PROGS[q])), cKs = tKs.filter(q => PROGS[q] && isCardio(PROGS[q]));
    const resting = dayMode() === "rest", busy = tKs.find(inProg);
    const st = rotState(), R = st.R, rn = q => R.findIndex(r => PROGS[q] && r.name === PROGS[q].name);
    const nm = k => esc(short((PROGS[k] && PROGS[k].name) || k));
    const sub = k => { const P = PROGS[k]; if (!P) return ""; return isCardio(P) ? L("คาร์ดิโอ", "Cardio") : `${nU(P.ex.length, "ท่า")} · ~${estMin(P)} ${t("นาที")}`; };
    const subD = k => [detail(PROGS[k] && PROGS[k].name), sub(k)].filter(Boolean).join(" · ");
    const exList = k => { const P = PROGS[k]; if (!P || isCardio(P)) return ""; const ex = P.ex || [];   // always the whole list (no fold button, 2026-12-06)
      return `<div class="tw-ex"><p class="tw-exh"><span>${L("เซ็ต", "SET")}</span><span>${L("ครั้ง", "REPS")}</span><span>${L("พัก", "REST")}</span><span>${L("ท่า", "EXERCISE")}</span></p>${ex.map(e => `<div><span class="tw-xs">${esc(twPad(e.s || 3))}</span><span class="tw-xs">${esc(twPad(e.r || "8-12"))}</span><span class="tw-xs">${isMyo(e) ? fmt(myoCfg(e).first) : restMS(e)}</span><span>${esc(exN(e))}${isMyo(e) ? ` <i class="myo-tag">MYO</i>` : ""}</span></div>`).join("")}</div>`; };
    const ipTxt = () => { const sets = Object.values((draft && draft.ex) || {}).flat(); return `${L("กำลังเล่น", "In progress")} · ${sets.filter(x => x && x.ok).length}/${sets.length} ${t("เซ็ต")}`; };
    const when = ds => { const n = Math.round((new Date(today + "T12:00:00") - new Date(ds + "T12:00:00")) / 864e5);
      return n === 0 ? L("วันนี้", "today") : n < 7 ? dayName(ds) : new Date(ds + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short" }); };

    // the rotation: one box per program, ✓ = last done, white = today's
    // a program done at one place counts as done: its other place copy must not take over the card
    const doneNames = new Set(wKs.filter(q => planItemDone(q)).map(q => PROGS[q].name));
    const lead = wKs.find(inProg) || wKs.find(q => q === focusK && !planItemDone(q)) || wKs.find(q => !planItemDone(q) && !doneNames.has(PROGS[q].name)) || wKs.find(q => planItemDone(q)) || wKs[0];
    const curIdx = lead ? rn(lead) : -1;
    // each box says when that program was last done; a caption spells out "Last … · Next …"
    const lastOf = r => logs.reduce((d, l) => norm(logName(l)) === norm(r.name) && l.date > d ? l.date : d, "");
    const nextIdx = curIdx >= 0 && lead && planItemDone(lead) ? (curIdx + 1) % R.length : st.next;
    const boxes = R.length >= 2 || SCH() ? `<div class="tw-h"><span>${SCH() ? `${L("แผน", "Plan")} · ${esc(SCH().name)} · ${SCH().n} ${L("วัน", "days")}` : `${L("ลำดับการเล่น", "Rotation")} · ${R.length}`}</span><span class="tw-hb">${SCH() && allOpen && R.length > 3 ? `<button type="button" class="tw-man tw-less" data-tw="all" aria-expanded="true">− ${L("ย่อ", "less")}</button>` : ""}<button type="button" class="tw-man" data-tw="manage">${SCH() ? L("แผน", "Plans") : L("สร้างแผน", "Create a plan")} ›</button></span></div>
      <div class="tw-q">${chipsOf(R, (r, i) => { const ld = lastOf(r); return `<button type="button" class="${i === curIdx ? "nx" : ""}${i === st.last ? " last" : ""}${i === nextIdx && i !== curIdx ? " up" : ""}" data-twpick="${i}"${busy ? " disabled" : ""}>${r.day ? `<span class="tw-dn">${L("วัน", "Day")} ${r.day}</span>` : ""}<b>${esc(short(r.name))}</b><small>${i === curIdx && ld !== today ? L("วันนี้", "today") : ld ? "✓ " + when(ld) : L("ยังไม่เคย", "not yet")}</small></button>`; }, curIdx).join("")}</div>
      <p class="tw-cap">${st.last >= 0 ? `${L("ล่าสุด", "Last")} <b>${esc(short(R[st.last].name))}</b> · ${when(st.lastDate)}` : L("ยังไม่เคยเล่น", "Nothing logged yet")}${R[nextIdx] ? ` &nbsp;→&nbsp; ${L("ต่อไป", "Next")} <b>${esc(short(R[nextIdx].name))}</b>` : ""}${SCH() ? `<br>${L("คิวค้างที่เดิมจนทำเสร็จ ไม่ข้ามตามปฏิทิน", "The queue waits until you finish — never skipped by the calendar")}` : ""}</p>` : "";

    const card = () => {
      if (resting) return `<div class="tw-card"><div class="tw-ch"><b>${L("พักวันนี้", "Rest day")}</b></div>
        <small class="tw-s">${L("ให้กล้ามได้ฟื้น — คิวรอที่เดิม", "Let your muscles recover — the rotation waits for you")}</small>
        <div class="tw-act"><span></span><button type="button" class="tw-go" data-tw="unrest">${L("ออกกำลังแทน", "Train instead")} ›</button></div></div>`;
      if (!lead) return `<div class="tw-card"><div class="tw-ch"><b>${L("ยังไม่มีเวทวันนี้", "No weights today")}</b></div>
        <div class="tw-act"><button type="button" class="tw-lnk" data-tw="rest">${L("พักวันนี้", "Rest today")}</button><button type="button" class="tw-go" data-tw="add">+ ${L("เพิ่มเข้าวันนี้", "Add to today")}</button></div></div>`;
      const k = busy || (wKs.includes(pickK) ? pickK : lead), P = PROGS[k], v = planItemDone(k), ip = inProg(k);
      const copies = wKs.filter(q => PROGS[q].name === P.name);
      const tabs = copies.length > 1 && !busy ? `<span class="tw-tabs">${copies.map(q => `<button type="button" data-twk="${esc(q)}" aria-pressed="${q === k}">${esc(placeOf(q))}${planItemDone(q) ? " ✓" : ""}</button>`).join("")}</span>` : "";
      const go = v ? `<button type="button" class="tw-go" data-tw="done" data-k="${esc(k)}">✓ ${L("เสร็จแล้ว", "Done")} ›</button>`
        : ip ? `<button type="button" class="tw-go" data-tw="resume">▶ ${L("กลับไปเล่น", "Resume")}</button>`
        : `<button type="button" class="tw-go" data-tw="start" data-k="${esc(k)}">▶ ${L("เริ่ม", "Start")}</button>`;
      const lastTxt = st.last >= 0 && st.last !== curIdx ? `${L("ล่าสุด", "Last")} ${esc(short(R[st.last].name))} · ${when(st.lastDate)}` : "";
      return `<div class="tw-card" data-twcard="${esc(k)}"><span class="tw-tag">${L("วันนี้", "Today")}${R[rn(k)] && R[rn(k)].day ? ` · ${L("วัน", "Day")} ${R[rn(k)].day}/${SCH().n}` : ""} · ${v ? L("เล่นแล้ว", "done") : rn(k) >= 0 && rn(k) === st.next ? L("ถัดไปในคิว", "next in line") : L("เลือกเอง", "your pick")}</span>
        <div class="tw-ch"><b data-tw="sheet" data-k="${esc(k)}">${nm(k)}</b>${placeOf(k) ? `<span class="tw-pl" data-layout-ignore>· ${esc(placeOf(k))}</span>` : ""}</div>${tabs}
        <small class="tw-s">${v ? esc(planSummary(k, v)) : ip ? ipTxt() : esc(subD(k))}</small>${lastTxt && !v && !ip ? `<small class="tw-s">${lastTxt}</small>` : ""}<div class="tw-act"><span class="tw-l2">${ip
          ? `<button type="button" class="tw-lnk" data-tw="discard" data-k="${esc(k)}">${L("ยกเลิกทั้งหมด", "Discard workout")}</button>`
          : `<button type="button" class="tw-lnk" data-tw="rest">${L("พักวันนี้", "Rest today")}</button><button type="button" class="tw-lnk" data-tw="add">${L("เลือกอย่างอื่น", "Pick another")}</button>`}</span>${go}</div>${v ? "" : exList(k)}</div>`;
    };
    // cardio (and anything else) planned today, one row each
    const cardName = lead && PROGS[busy || (wKs.includes(pickK) ? pickK : lead)].name;
    const others = [...wKs.filter(q => PROGS[q].name !== cardName).filter((q, i, a) => a.findIndex(x => PROGS[x].name === PROGS[q].name) === i), ...cKs];
    const also = others.length && !resting ? `<div class="tw-h"><span>${L("วันนี้ยังมี", "Also today")}</span></div>${others.map(k => { const v = planItemDone(k);
      return `<div class="tw-row tw-also"><div class="tw-line"><span class="tw-t"><b>${nm(k)}</b><small>${esc([placeOf(k), sub(k)].filter(Boolean).join(" · "))}</small></span></div><span class="tw-aa">${v ? `<button type="button" class="tw-log" data-tw="done" data-k="${esc(k)}">✓</button>` : `<button type="button" class="tw-log" data-tw="start" data-k="${esc(k)}">▶ ${isCardio(PROGS[k]) ? L("บันทึก", "Log") : L("เริ่ม", "Start")}</button><button type="button" class="tw-x" data-tw="drop" data-k="${esc(k)}" aria-label="${L("เอาออกจากวันนี้", "Remove from today")}">✕</button>`}</span></div>`; }).join("")}` : "";

    const sec = document.createElement("section"); sec.className = "tw";
    sec.innerHTML = `${boxes}${card()}${also}${R.length >= 2 ? "" : `<div class="tw-h tw-allh"><span></span><button type="button" class="tw-man" data-tw="manage">${L("จัดการโปรแกรม", "Manage programs")} ›</button></div>`}`;
    const anchor = box.querySelector(".pl-h") || box.querySelector(".pl-allh"); (anchor || box.lastElementChild).before(sec);
    box.classList.remove("tw-allopen");

    const again = () => { try { renderGym(); } catch (e) { week(box); } };
    sec.querySelectorAll("[data-twk]").forEach(b => b.addEventListener("click", () => { pickK = b.dataset.twk; week(box); }));
    // tap a box: that program becomes today's weights (any place copies)
    sec.querySelectorAll("[data-twpick]").forEach(b => b.addEventListener("click", () => { if (busy) return; const r = R[+b.dataset.twpick]; if (!r) return;
      if (resting) setDayMode(null);
      wKs.filter(q => !planItemDone(q)).forEach(q => planDel(q)); r.keys.forEach(q => planAdd(q)); pickK = null; focusK = null; again(); }));
    // tap anywhere on today's card (not on its buttons) → the workout sheet
    sec.querySelector("[data-twcard]")?.addEventListener("click", e => { if (e.target.closest("button")) return; openSheet(e.currentTarget.dataset.twcard); });
    sec.querySelectorAll("[data-tw]").forEach(b => b.addEventListener("click", e => { const a = b.dataset.tw, k = b.dataset.k;
      if (a === "start") startPlanItem(k, true);
      else if (a === "resume") { setDayMode("train"); renderGym(); setTimeout(() => document.getElementById("step3")?.scrollIntoView({ block: "start" }), 50); }
      else if (a === "discard") cfm(`${t("ยกเลิกทั้งหมด")}?<br>${nm(k)}`, t("เซ็ตที่ทำไว้จะหายทั้งหมด"), t("ยกเลิกทั้งหมด"), 1).then(ok => { if (ok) { cancelProg(); toast(t("ทิ้งแล้ว")); } });
      else if (a === "drop") { const n = PROGS[k].name; tKs.filter(q => PROGS[q] && PROGS[q].name === n && !planItemDone(q)).forEach(q => planDel(q)); again(); }
      else if (a === "done") openDoneItem(k);
      else if (a === "sheet") openSheet(k);
      else if (a === "rest") { setDayMode("rest"); renderGym(); }
      else if (a === "unrest") { setDayMode(null); renderGym(); }
      else if (a === "add") { window._sheetFrom = e.currentTarget; paTab = "gym"; openPlanAdd(); }
      else if (a === "manage") { if (!SCH() && R.length < 2) box.querySelector("[data-plmine]")?.click(); else if (SCH()) openPlans(); else openSchedule(null); }
      else if (a === "all") { allOpen = !allOpen; week(box); }
    }));
  }
})();
