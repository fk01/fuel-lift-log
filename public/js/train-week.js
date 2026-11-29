/* train-week.js — Train tab, option G + D (user choices): a rotation strip, then the whole week as rows (Mon → Sun).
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
  let open = null, pickK = null, allOpen = false;
  const full = new Set();   // programs whose whole exercise list is unfolded ("+n more")
  const short = n => String(n || "").replace(/\s*\(.*\)\s*$/, "") || String(n || "");      // "Push A (Chest, …)" → "Push A"
  const detail = n => (String(n || "").match(/\(([^)]*)\)\s*$/) || [])[1] || "";

  /* ---- option D: rotation. The weights programs form a queue in weekday order (Push A → Pull A → Push B → Pull B);
     today's weights = the one after the last one done, whatever day it is, so a break never makes you repeat one.
     Gym / Condo copies of a program share a name and count as one step. ---- */
  function rotation() {
    const ks = Object.keys(PROGS).filter(k => k !== "free" && PROGS[k] && !isCardio(PROGS[k]) && (PROGS[k].ex || []).length);
    const sched = ks.filter(k => daysOf(k).length), use = sched.length ? sched : ks;
    const ord = k => { const d = daysOf(k).map(x => (x + 6) % 7); return d.length ? Math.min(...d) : 9; };
    const m = new Map(); use.slice().sort((a, b) => ord(a) - ord(b)).forEach(k => { const n = PROGS[k].name; if (!m.has(n)) m.set(n, []); m.get(n).push(k); });
    return [...m.entries()].map(([name, keys]) => ({ name, keys }));
  }
  function rotState() {
    const R = rotation(); let last = -1, lastDate = "";
    logs.forEach(l => { const n = (PROGS[l.prog] && PROGS[l.prog].name) || l.pn, j = R.findIndex(r => r.name === n); if (j >= 0 && l.date >= lastDate) { last = j; lastDate = l.date; } });
    return { R, last, lastDate, next: R.length ? (last + 1) % R.length : -1 };
  }
  const copiesAt = (r, locs) => { const at = r.keys.filter(k => locs.has(locOf(PROGS[k]))); return at.length ? at : [r.keys.find(k => locOf(PROGS[k]) === curLoc) || r.keys[0]]; };
  // once a day: swap today's scheduled weights for the next one in line (Change today / Skip still win afterwards)
  function applyRotation() {
    if (typeof DAY === "undefined" || DAY !== TODAY) return;
    const d = dp(); if (d.rot) return;
    const done = () => { const x = dp(); x.rot = 1; save("dayplan", dayPlan); };
    const st = rotState(); if (st.R.length < 2) return done();
    if (logs.some(l => l.date === TODAY && PROGS[l.prog] && !isCardio(PROGS[l.prog]))) return done();
    const sched = planKeys(TODAY).filter(k => PROGS[k] && !isCardio(PROGS[k])); if (!sched.length) return done();
    const nx = st.R[st.next];
    if (nx && !sched.some(k => PROGS[k].name === nx.name)) { sched.forEach(k => planDel(k)); copiesAt(nx, new Set(sched.map(k => locOf(PROGS[k])))).forEach(k => planAdd(k)); }
    done();
  }
  window.applyRotation = applyRotation;
  try { applyRotation(); } catch (e) {}
  document.addEventListener("DOMContentLoaded", () => { if (typeof renderHome !== "function") return; const o = renderHome; window.renderHome = function () { try { applyRotation(); } catch (e) {} return o.apply(this, arguments); }; });

  const orig = renderPlan;
  window.renderPlan = function (box) { try { applyRotation(); } catch (e) {} const r = orig.apply(this, arguments); try { week(box); } catch (e) { console.error(e); } return r; };

  function week(box) {
    box.classList.add("tw-on");
    box.querySelector(".tw")?.remove();
    const today = TODAY, base = new Date(today + "T12:00:00"), off = (base.getDay() + 6) % 7;
    const days = [...Array(7)].map((_, i) => { const d = new Date(base); d.setDate(base.getDate() - off + i); return dkey(d); });
    const tKs = (() => { const ks = planList().slice(); if (picked && cur && PROGS[cur] && cur !== "free" && !ks.includes(cur) && !planItemDone(cur)) ks.unshift(cur); return ks; })();
    const resting = dayMode() === "rest";
    const doneOn = ds => [...new Set(logs.filter(l => l.date === ds).map(l => l.prog))].filter(Boolean);
    // future days: weekdays with weights get the following steps of the queue, in order
    const st = rotState(), R = st.R, rn = q => R.findIndex(r => PROGS[q] && r.name === PROGS[q].name);
    const todayRot = tKs.map(rn).filter(i => i >= 0);
    let qi = todayRot.length ? todayRot[0] + 1 : st.next; const future = {};
    if (R.length >= 2) days.filter(ds => ds > today).forEach(ds => { const ks = planKeys(ds), w = ks.filter(k => !isCardio(PROGS[k]));
      if (!w.length) return; const r = R[((qi % R.length) + R.length) % R.length]; qi++;
      future[ds] = [...copiesAt(r, new Set(w.map(k => locOf(PROGS[k])))), ...ks.filter(k => isCardio(PROGS[k]))]; });
    const progsOn = ds => ds === today ? tKs : future[ds] || planKeys(ds);
    const nm = k => esc(short((PROGS[k] && PROGS[k].name) || k));
    const names = ks => [...new Set(ks.map(nm))].join(" · ");
    const sub = k => { const P = PROGS[k]; if (!P) return ""; return isCardio(P) ? L("คาร์ดิโอ", "Cardio") : `${nU(P.ex.length, "ท่า")} · ~${P.ex.length * 6} ${t("นาที")}`; };
    const subD = k => [detail(PROGS[k] && PROGS[k].name), sub(k)].filter(Boolean).join(" · ");
    const exList = (k, max) => { const P = PROGS[k]; if (!P || isCardio(P)) return ""; const ex = P.ex || [], all = full.has(k), n = all ? ex.length : max;
      return `<div class="tw-ex">${ex.slice(0, n).map(e => `<div><span>${esc(exN(e))}</span><span>${e.s || 3}×${esc(String(e.r || "8-12"))}</span></div>`).join("")}${ex.length > max ? `<button type="button" class="tw-more" data-twmore="${esc(k)}" aria-expanded="${all}">${all ? L("ย่อ", "Show less") + " ⌃" : `+${ex.length - max} ${L("ท่า", "more")} ⌄`}</button>` : ""}</div>`; };
    const doneCnt = days.filter(ds => ds <= today && (doneOn(ds).length || cxAny(ds))).length;
    const plannedCnt = days.filter(ds => progsOn(ds).length).length;

    // in progress: "n / m sets" so it reads as a workout that is still open
    const ipTxt = () => { const sets = Object.values((draft && draft.ex) || {}).flat(); return `${L("กำลังเล่น", "In progress")} · ${sets.filter(x => x && x.ok).length}/${sets.length} ${t("เซ็ต")}`; };
    const skipTo = (k, v) => { const i = rn(k); return !v && i >= 0 && R.length >= 2 ? R[(i + 1) % R.length] : null; };
    const todayCard = () => {
      if (resting) return `<div class="tw-card"><div class="tw-ch"><span class="tw-d">${dayName(today)}</span><b>${L("พักวันนี้", "Rest day")}</b></div>
        <small class="tw-s">${L("ให้กล้ามได้ฟื้น — พรุ่งนี้กลับมาใหม่", "Let your muscles recover — back tomorrow")}</small>
        <div class="tw-act"><span></span><button type="button" class="tw-go" data-tw="unrest">${L("ออกกำลังแทน", "Train instead")} ›</button></div></div>`;
      if (!tKs.length) return `<div class="tw-card"><div class="tw-ch"><span class="tw-d">${dayName(today)}</span><b>${L("ยังไม่มีแผน", "Nothing planned")}</b></div>
        <div class="tw-act"><button type="button" class="tw-lnk" data-tw="rest">${L("พักวันนี้", "Rest today")}</button><button type="button" class="tw-go" data-tw="add">+ ${L("เพิ่มเข้าวันนี้", "Add to today")}</button></div></div>`;
      const lead = tKs.find(inProg) || tKs.find(q => !planItemDone(q) && !isCardio(PROGS[q])) || tKs.find(q => !planItemDone(q)) || tKs[0];
      const busy = tKs.find(inProg), k = busy || (tKs.includes(pickK) ? pickK : lead), P = PROGS[k], v = planItemDone(k), ip = inProg(k);   // a workout in progress locks the card to it
      const sameName = tKs.filter(q => PROGS[q] && PROGS[q].name === P.name);
      const tabs = tKs.length > 1 && !busy ? `<span class="tw-tabs">${tKs.map(q => `<button type="button" data-twk="${esc(q)}" aria-pressed="${q === k}">${sameName.length > 1 && PROGS[q].name === P.name ? esc(placeOf(q)) : nm(q)}${planItemDone(q) ? " ✓" : ""}</button>`).join("")}</span>` : "";
      const go = v ? `<button type="button" class="tw-go" data-tw="done" data-k="${esc(k)}">✓ ${L("เสร็จแล้ว", "Done")} ›</button>`
        : ip ? `<button type="button" class="tw-go" data-tw="resume">▶ ${L("กลับไปเล่น", "Resume")}</button>`
        : `<button type="button" class="tw-go" data-tw="start" data-k="${esc(k)}">▶ ${isCardio(P) ? L("บันทึก", "Log") : L("เริ่ม", "Start")}</button>`;
      return `<div class="tw-card"><div class="tw-ch"><span class="tw-d">${dayName(today)}</span><b data-tw="prev" data-k="${esc(k)}">${nm(k)}</b>${placeOf(k) ? `<span class="tw-pl">· ${esc(placeOf(k))}</span>` : ""}</div>${tabs}
        <small class="tw-s">${v ? esc(planSummary(k, v)) : ip ? ipTxt() : esc(subD(k))}</small>${v ? "" : exList(k, 5)}
        <div class="tw-act"><span class="tw-l2">${ip
          ? `<button type="button" class="tw-lnk" data-tw="discard" data-k="${esc(k)}">${L("ยกเลิกทั้งหมด", "Discard workout")}</button>`
          : `<button type="button" class="tw-lnk" data-tw="rest">${L("พักวันนี้", "Rest today")}</button>${skipTo(k, v) ? `<button type="button" class="tw-lnk" data-tw="skip" data-k="${esc(k)}">${L("ข้ามไป", "Skip to")} ${esc(short(skipTo(k, v).name))}</button>` : `<button type="button" class="tw-lnk" data-tw="add">${L("เปลี่ยนวันนี้", "Change today")}</button>`}`}</span>${go}</div></div>`;
    };
    const row = ds => {
      if (ds === today) return todayCard();
      const past = ds < today, done = doneOn(ds), cx = cxAny(ds), ks = progsOn(ds), op = open === ds;
      let title, s, mark;
      if (past) {
        if (done.length || cx) { title = names(done) || L("คาร์ดิโอ", "Cardio"); s = "✓ " + L("เสร็จแล้ว", "done"); mark = `<span class="tw-ok">✓</span>`; }
        else { title = ks.length ? names(ks) : L("พัก", "Rest"); s = ks.length ? L("ไม่ได้เล่น", "missed") : ""; mark = ""; }
      } else { title = ks.length ? names(ks) : L("พัก", "Rest"); s = future[ds] ? [[...new Set(ks.map(placeOf).filter(Boolean))].join(" · "), L("คิวถัดไป", "next in line")].filter(Boolean).join(" · ") : ks.length === 1 ? [placeOf(ks[0]), sub(ks[0])].filter(Boolean).join(" · ") : ks.length ? [...new Set(ks.map(placeOf).filter(Boolean))].join(" · ") : ""; mark = `<button type="button" class="tw-sw" data-twsw="${ds}" aria-label="${L("เปลี่ยนโปรแกรมวัน", "Change programs on")} ${dayName(ds)}">${ks.length ? "⇄" : "+"}</button>`; }
      const body = op && !past && ks.length ? `<div class="tw-open">${ks.map(k => `<div class="tw-ob"><b>${nm(k)}</b> <small>${esc(placeOf(k))}</small>${exList(k, 8)}</div>`).join("")}</div>` : "";
      return `<div class="tw-row${past ? " past" : ""}${op ? " open" : ""}${!ks.length && !done.length && !cx ? " tw-rest" : ""}"><button type="button" class="tw-line" data-twopen="${ds}"><span class="tw-d">${dayName(ds)}</span><span class="tw-t"><b>${title}</b>${s ? `<small>${esc(s)}</small>` : ""}</span></button>${mark}${body}</div>`;
    };
    const all = Object.keys(PROGS).filter(k => k !== "free" && PROGS[k] && (PROGS[k].ex || isCardio(PROGS[k])));
    const byPlace = {}; all.forEach(k => { const p = isCardio(PROGS[k]) && locOf(PROGS[k]) === "*" ? L("ทุกที่", "Anywhere") : placeOf(k) || "?"; byPlace[p] = (byPlace[p] || 0) + 1; });

    // past days with nothing logged fold into one "Rest" line (with the rotation, a skipped weekday is not "missed")
    const rows = []; let gap = [];
    const flush = () => { if (!gap.length) return; const a = dayName(gap[0]), b = dayName(gap[gap.length - 1]);
      rows.push(`<div class="tw-row past tw-rest"><div class="tw-line"><span class="tw-d">${gap.length > 1 ? `${a}–${b}` : a}</span><span class="tw-t"><b>${L("พัก", "Rest")}</b>${gap.length > 1 ? `<small>${gap.length} ${L("วัน", "days")}</small>` : ""}</span></div></div>`); gap = []; };
    days.forEach(ds => { if (ds < today && !doneOn(ds).length && !cxAny(ds)) { gap.push(ds); return; } flush(); rows.push(row(ds)); }); flush();
    const rot = R.length >= 2 ? `<div class="tw-h"><span>${L("ลำดับการเล่น", "Rotation")}</span></div><div class="tw-rot">${R.map((r, i) => `<span class="${i === st.last ? "last" : ""}${i === st.next ? " nx" : ""}">${esc(short(r.name))}${i === st.last ? " ✓" : ""}</span>`).join(`<i aria-hidden="true">→</i>`)}</div>` : "";
    const sec = document.createElement("section"); sec.className = "tw";
    sec.innerHTML = `${rot}<div class="tw-h"><span>${L("สัปดาห์นี้", "This week")} · ${doneCnt}/${plannedCnt}</span></div>${rows.join("")}
      <div class="tw-h tw-allh"><span>${L("โปรแกรมทั้งหมด", "All programs")} · ${all.length}</span><button type="button" class="tw-man" data-tw="manage">${L("จัดการ", "Manage")} ›</button></div>
      <button type="button" class="tw-line tw-all" data-tw="all" aria-expanded="${allOpen}"><span class="tw-t"><small>${Object.entries(byPlace).map(([p, n]) => `${esc(p)} ${n}`).join(" · ")}</small></span><span class="tw-chev">⌄</span></button>`;
    const anchor = box.querySelector(".pl-h") || box.querySelector(".pl-allh"); (anchor || box.lastElementChild).before(sec);
    box.classList.toggle("tw-allopen", allOpen);
    const pl = box.querySelector(".pl-all"); if (pl) sec.after(pl);        // the original program list shows only when unfolded

    const again = () => { try { renderGym(); } catch (e) { week(box); } };
    sec.querySelectorAll("[data-twmore]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); const k = b.dataset.twmore; full.has(k) ? full.delete(k) : full.add(k); week(box); }));
    sec.querySelectorAll("[data-twk]").forEach(b => b.addEventListener("click", () => { pickK = b.dataset.twk; week(box); }));
    sec.querySelectorAll("[data-twopen]").forEach(b => b.addEventListener("click", () => { const ds = b.dataset.twopen; if (ds === today) return; open = open === ds ? null : ds; week(box); }));
    sec.querySelectorAll("[data-twsw]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); editDay(b.dataset.twsw); }));
    sec.querySelectorAll("[data-tw]").forEach(b => b.addEventListener("click", e => { const a = b.dataset.tw, k = b.dataset.k;
      if (a === "start") startPlanItem(k, true);
      else if (a === "resume") { setDayMode("train"); renderGym(); setTimeout(() => document.getElementById("step3")?.scrollIntoView({ block: "start" }), 50); }
      else if (a === "discard") cfm(`${t("ยกเลิกทั้งหมด")}?<br>${nm(k)}`, t("เซ็ตที่ทำไว้จะหายทั้งหมด"), t("ยกเลิกทั้งหมด"), 1).then(ok => { if (ok) { cancelProg(); toast(t("ทิ้งแล้ว")); } });
      else if (a === "skip") { const to = skipTo(k); tKs.filter(q => PROGS[q] && PROGS[q].name === PROGS[k].name).forEach(q => planDel(q)); copiesAt(to, new Set([locOf(PROGS[k])])).forEach(q => planAdd(q)); pickK = null; again(); }
      else if (a === "done") openDoneItem(k);
      else if (a === "prev") openPlanItem(k);
      else if (a === "rest") { setDayMode("rest"); renderGym(); }
      else if (a === "unrest") { setDayMode(null); renderGym(); }
      else if (a === "add") { window._sheetFrom = e.currentTarget; openPlanAdd(); }
      else if (a === "manage") box.querySelector("[data-plmine]")?.click();
      else if (a === "all") { allOpen = !allOpen; week(box); }
    }));

    // ⇄ on a weekday: which programs are on it (writes each program's days = the weekly schedule)
    function editDay(ds) {
      const wd = new Date(ds + "T12:00:00").getDay(), on = new Set(all.filter(k => daysOf(k).includes(wd)));
      openGen(`${L("ตาราง", "Schedule")} · ${dayName(ds)}`, `<div class="tw-ed">${all.map(k => `<button type="button" class="tw-edr" data-twe="${esc(k)}" aria-pressed="${on.has(k)}"><span class="tw-t"><b>${nm(k)}</b><small>${esc([placeOf(k), sub(k)].filter(Boolean).join(" · "))}</small></span><span class="tw-ck"></span></button>`).join("")}
        <small class="tw-note">${L("ใช้ทุกสัปดาห์ — เหมือนเลือกวันใน Edit program", "Repeats every week — same as the days in Edit program")}</small>
        <div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ยกเลิก", "Cancel")}</button><button type="button" class="btn primary" data-twsave>✓ ${L("บันทึก", "Save")}</button></div></div>`, g => {
        g.querySelectorAll("[data-twe]").forEach(r => r.addEventListener("click", () => { const k = r.dataset.twe; on.has(k) ? on.delete(k) : on.add(k); r.setAttribute("aria-pressed", String(on.has(k))); }));
        g.querySelector("[data-twsave]").addEventListener("click", () => {
          all.forEach(k => { const d = new Set(daysOf(k)), had = d.has(wd); if (on.has(k) === had) return; on.has(k) ? d.add(wd) : d.delete(wd); PROGS[k].days = [...d].sort(); });
          saveProgs(); closeGen(); again(); toast("✓ " + L("บันทึกตารางแล้ว", "Schedule saved"));
        });
      });
    }
  }
})();
