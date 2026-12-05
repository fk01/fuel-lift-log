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
  let open = null, pickK = null, allOpen = false;
  // numbers always 2 digits (02×08-12) so sets columns line up
// rest per set as mm.ss (01.30) for the today card's REST column
const restMS = e => { let v = 90; try { v = restFor(e); } catch (_) {} v = Math.max(0, Math.round(+v || 0)); return `${String(Math.floor(v / 60)).padStart(2, "0")}.${String(v % 60).padStart(2, "0")}`; };
const twPad = v => String(v).replace(/\d+/g, d => d.padStart(2, "0"));
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  let exOpen = null, doneTab = "log", hs = null;   // hs = History tab state {k, sel, wk, cal, mo}   // the exercise row opened in the sheet's Exercises tab
  let sheetTab = (() => { try { return localStorage.getItem("tw-tab") === "hist" ? "hist" : "ex"; } catch (e) { return "ex"; } })();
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
  const norm = n => short(n).trim().toLowerCase();
  const logName = l => (PROGS[l.prog] && PROGS[l.prog].name) || l.pn || (typeof progName === "function" ? progName(l.prog) : "") || "";
  function rotState() {
    const R = rotation(); let last = -1, lastDate = "";
    logs.forEach(l => { const n = norm(logName(l)), j = R.findIndex(r => norm(r.name) === n); if (j >= 0 && l.date >= lastDate) { last = j; lastDate = l.date; } });
    return { R, last, lastDate, next: R.length ? (last + 1) % R.length : -1 };
  }
  const copiesAt = (r, locs) => { const at = r.keys.filter(k => locs.has(locOf(PROGS[k]))); return at.length ? at : [r.keys.find(k => locOf(PROGS[k]) === curLoc) || r.keys[0]]; };
  // once a day: swap today's scheduled weights for the next one in line (Change today / Skip still win afterwards)
  function applyRotation() {
    if (typeof DAY === "undefined" || DAY !== TODAY) return;
    const d = dp(); if (d.rot) return;
    const done = () => { const x = dp(); x.rot = 1; save("dayplan", dayPlan); };
    const st = rotState(); if (st.R.length < 2) return;   // no rotation yet (e.g. before setup): try again later today
    if (logs.some(l => l.date === TODAY && PROGS[l.prog] && !isCardio(PROGS[l.prog]))) return done();
    const nx = st.R[st.next], sched = planKeys(TODAY).filter(k => PROGS[k] && !isCardio(PROGS[k]));
    if (nx && !sched.some(k => PROGS[k].name === nx.name)) { sched.forEach(k => planDel(k)); nx.keys.forEach(k => planAdd(k)); }
    done();
  }
  window.applyRotation = applyRotation;
  try { applyRotation(); } catch (e) {}
  document.addEventListener("DOMContentLoaded", () => { if (typeof renderHome !== "function") return; const o = renderHome; window.renderHome = function () { try { applyRotation(); } catch (e) {} return o.apply(this, arguments); }; });

  const orig = renderPlan;
  window.renderPlan = function (box) { try { applyRotation(); } catch (e) {} const r = orig.apply(this, arguments); try { week(box); } catch (e) { console.error(e); } return r; };

  /* ---- today's card → sheet (user choice 2 + 4) ----
     done: "Push A · 29 Nov", summary, every exercise as a SET · KG · REPS table (same look as the share card),
           Edit sets | ↗ Share image (+ Undo this entry)
     not started: every exercise with its target and the sets from the last time it was done, Close | ▶ Start */
  const fKg = (kg, u) => (+kg || 0) > 0 ? (+toDisp(+kg, u) || 0).toFixed(1).padStart(4, "0") : "BW";
  const fRp = r => /^\d+$/.test(String(r ?? "")) ? String(r).padStart(2, "0") : String(r ?? "");
  const table = (title, sub, rows, kgLab, nd) => `<div class="tw-tb"><b>${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</b>${rows.length
    ? `<table><tr class="h"><td>${L("เซ็ต", "SET")}</td><td>${kgLab}</td><td>${L("ครั้ง", "REPS")}</td></tr>${rows.map((q, i) => `<tr><td>${twPad(i + 1)}</td><td>${q[0]}</td><td>${q[1]}</td></tr>`).join("")}</table>`
    : `<small class="tw-nd">${nd || L("ยังไม่เคยเล่น", "not done yet")}</small>`}</div>`;
  function openSheet(k, tab) {
    const P = PROGS[k]; if (!P) return;
    if (isCardio(P)) { planItemDone(k) ? openDoneItem(k) : openPlanItem(k); return; }
    const lg = logs.find(x => x.date === DAY && x.prog === k);
    const exN2 = id => { try { return exName(id, lg); } catch (_) { return id; } };
    const list = P.ex || [];
    if (!tab) { exOpen = null; hs = null; }
    // ---- Exercises tab (shared by "not started" and "done"): edit the program itself — never the workouts already logged ----
    const exRow = (e, i) => { const lock = (() => { try { return isLocked(k, e); } catch (_) { return false; } })(), on = exOpen === e.id, nm = esc(exN({ id: e.id, n: e.n }));
      // chip numbers always 2 digits (02×05-08) so every row lines up (user choice C)
      const sr = `${esc(twPad(e.s || 3))}×${esc(twPad(e.r || "8-12"))}`;
      // ▶ how-to (user choice A): only for exercises that have a demo (GIF / steps / link); opens the how-to sheet, ✕ comes back here
      let how = ""; try { const lc = v => String(v || "").trim().toLowerCase(), q = (typeof EXLIB !== "undefined" && EXLIB.find(z => z.id === e.id || lc(z.n) === lc(e.n))) || e; how = howBtn({ ...q, n: exN({ id: e.id, n: e.n }) }); } catch (_) {}
      // no demo: same ▶ (rows line up) → muscles worked + a YouTube search
      if (!how) how = `<button type="button" class="how-btn" data-nohow="${i}" aria-label="${L("วิธีเล่น", "How to")} ${nm}"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg></button>`;
      return `<div class="tw-cr${on ? " open" : ""}" data-ei="${i}"><div class="tw-cl"><span class="tw-chip">${how}<button type="button" class="tw-cx" data-etog2 aria-hidden="true" tabindex="-1">${sr}</button></span><button type="button" class="tw-ct" data-etog aria-expanded="${on}"><b>${lock ? "🔒 " : ""}${nm}</b><span class="tw-cv">${on ? "⌃" : "›"}</span></button></div>
        ${on ? `<div class="tw-tiles">
          <div class="tw-tile"><small>${L("เซ็ต", "SETS")}</small><b data-es>${esc(twPad(e.s || 3))}</b><span class="tw-pm"><button type="button" data-sm="s" aria-label="${L("ลดเซ็ต", "Fewer sets")}">−</button><button type="button" data-sp="s" aria-label="${L("เพิ่มเซ็ต", "More sets")}">+</button></span></div>
          <div class="tw-tile"><small>${L("ครั้ง", "REPS")}</small><input type="text" data-er value="${esc(twPad(e.r || "8-12"))}" aria-label="${L("ครั้ง", "Reps")}"><span class="tw-pm"><button type="button" data-sm="r" aria-label="${L("ลดครั้ง", "Fewer reps")}">−</button><button type="button" data-sp="r" aria-label="${L("เพิ่มครั้ง", "More reps")}">+</button></span></div>
          <div class="tw-tile"><small>${L("พัก/เซ็ต", "REST")}</small><b data-rest>${(() => { try { return fmt(restFor(e)); } catch (_) { return "1:30"; } })()}</b><span class="tw-pm"><button type="button" data-rsm aria-label="${L("ลดเวลาพัก", "Less rest")}">−</button><button type="button" data-rsp aria-label="${L("เพิ่มเวลาพัก", "More rest")}">+</button></span></div></div>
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
      const drop = id => { if (mine()) delete draft.ex[id]; };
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
        r.querySelector('[data-sm="s"]').addEventListener("click", () => setS((+e.s || 3) - 1));
        r.querySelector('[data-sp="s"]').addEventListener("click", () => setS((+e.s || 3) + 1));
        const setR = v => { v = String(v || "").trim().replace(/\b0+(\d)/g, "$1"); if (!v || v === String(e.r)) return; e.r = v; redraw(); };
        r.querySelector('[data-sm="r"]').addEventListener("click", () => setR(stepR(e.r || "8", -1)));
        r.querySelector('[data-sp="r"]').addEventListener("click", () => setR(stepR(e.r || "8", 1)));
        const ri = r.querySelector("[data-er]");
        ri.addEventListener("change", () => { if (!ri.value.trim()) { ri.value = twPad(e.r); return; } setR(ri.value); });
        ri.addEventListener("keydown", ev => { if (ev.key === "Enter") ri.blur(); });
        // rest per set: the same per-exercise setting as ⏱ in the workout (restCfg, synced), 15 s steps, 0:15–10:00
        const setRest = d => { try { restCfg[e.id] = Math.max(15, Math.min(600, restFor(e) + d)); save("restcfg", restCfg); r.querySelector("[data-rest]").textContent = fmt(restCfg[e.id]); } catch (err) { console.error(err); } };
        r.querySelector("[data-rsm]").addEventListener("click", () => setRest(-15));
        r.querySelector("[data-rsp]").addEventListener("click", () => setRest(15));
        const mv = d => { list.splice(i + d, 0, list.splice(i, 1)[0]); redraw(); };
        r.querySelector("[data-eup]").addEventListener("click", () => mv(-1));
        r.querySelector("[data-edn]").addEventListener("click", () => mv(1));
        r.querySelector("[data-esw]")?.addEventListener("click", () => pick(x => { keepNames(e.id, e.n); const n = { ...libPick(x), s: e.s, r: e.r }; if (e.main) n.main = 1; list[i] = n; drop(e.id); exOpen = n.id; }, e));
        r.querySelector("[data-erm]")?.addEventListener("click", async () => {
          if (list.length < 2) { toast(L("โปรแกรมต้องมีอย่างน้อย 1 ท่า", "A program needs at least 1 exercise")); return; }
          if (!await cfm(`${L("ลบท่า", "Remove")}?<br>${esc(exN({ id: e.id, n: e.n }))}`, "", L("ลบท่า", "Remove"), 1)) return;
          keepNames(e.id, e.n); list.splice(i, 1); drop(e.id); exOpen = null; redraw(); });
      });
      b.querySelector("[data-eadd]").addEventListener("click", () => pick(x => { const l = list[list.length - 1]; list.push({ ...libPick(x), s: (l && +l.s) || 3, r: (l && l.r) || "8-12" }); }));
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
        ? `<div class="tw-tbs">${ids.map(id => { const u = uOf(id); return table(exN2(id), "", lg.ex[id].map(q => [fKg(q.kg, u), fRp(q.reps)]), (u || "kg").toUpperCase()); }).join("")}</div>
        <button type="button" class="tw-undo" data-twu>${L("ยกเลิกที่บันทึก", "Undo this entry")}</button>
        <div class="actions sheet-act"><button type="button" class="btn" data-twed>${L("แก้เซ็ต", "Edit sets")}</button><button type="button" class="btn primary" data-twsh>↗ ${L("แชร์รูป", "Share image")}</button></div>`
        : `<small class="tw-enote">${L("แก้ท่าของโปรแกรม — มีผลครั้งถัดไป, ที่เล่นไปแล้วไม่เปลี่ยน", "Edits the program for next time — what you logged stays as it is")}</small>${exHtml()}
        <div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ปิด", "Close")}</button></div>`;
      openGen(`${esc(short(P.name))} · ${esc(date)}`, `<small class="note">${esc(sum)}</small>${tabs}${body}`, b => {
        b.querySelectorAll("[data-twtab]").forEach(x => x.addEventListener("click", () => { if (x.dataset.twtab !== doneTab) openSheet(k, x.dataset.twtab); }));
        if (doneTab === "ex") { bindEx(b); return; }
        b.querySelector("[data-twsh]").addEventListener("click", () => { closeGen(); try { openShare(lg); } catch (e) { console.error(e); } });
        b.querySelector("[data-twed]").addEventListener("click", () => { closeGen(); try { openHistoryEdit(lg); } catch (e) { console.error(e); } });
        b.querySelector("[data-twu]").addEventListener("click", async () => { if (!await cfm(`${L("ยกเลิกที่บันทึก", "Undo this entry")}?<br>${esc(short(P.name))}`, L("กลับเป็นยังไม่ได้ทำ", "Back to not done"), L("ยกเลิก", "Undo"), 1)) return;
          closeGen(); logs = logs.filter(l => !(l.date === DAY && l.prog === k)); save("gymlog", logs); renderAll(); });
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
          ${[...Array(7)].map((_, i) => `<span class="tw-cw">${wd(dayAdd(mon(DAY), i))}</span>`).join("")}${"<span></span>".repeat(lead)}${[...Array(n)].map((_, i) => dayBtn(`${hs.mo}-${twPad(i + 1)}`, "")).join("")}</div>`; }
      const strip = `<div class="tw-hw"><div class="tw-hwh"><button type="button" data-hcal aria-expanded="${hs.cal}">${moLab} ${hs.cal ? "⌃" : "▾"}</button><span>${rng}</span></div>${cal}
        <div class="tw-ws" data-hws><button type="button" class="tw-wa" data-hwk="-1" aria-label="${L("สัปดาห์ก่อน", "Previous week")}">‹</button>${days.map(ds => dayBtn(ds, wd(ds))).join("")}<button type="button" class="tw-wa" data-hwk="1"${dayAdd(hs.wk, 7) > DAY ? " disabled" : ""} aria-label="${L("สัปดาห์ถัดไป", "Next week")}">›</button></div></div>`;
      if (!hs.sel) return `${strip}<small class="tw-nd">${L("ยังไม่เคยเล่นท่าในโปรแกรมนี้", "No exercise of this program logged yet")}</small>`;
      const dl = dayLogs(hs.sel), ml = dl.find(mine), ago = Math.round((new Date(DAY + "T12:00:00") - new Date(hs.sel + "T12:00:00")) / 864e5);
      const where = (() => { try { return locName(logLoc(dl[0])); } catch (e) { return ""; } })(), others = ml ? "" : [...new Set(dl.map(l => short(logName(l))).filter(Boolean))].join(", ");
      const head = `<div class="tw-hdh"><span><b>${esc(dFmt(hs.sel, { weekday: "short", day: "numeric", month: "short" }))}</b>${where ? ` · ${esc(where)}` : ""}${others ? ` · ${esc(others)}` : ""}</span><span>${ago === 0 ? L("วันนี้", "today") : ago === 1 ? L("เมื่อวาน", "yesterday") : `${ago} ${L("วันก่อน", "days ago")}`}</span></div>`;
      const seen = new Set(), nd = `— ${L("ไม่ได้เล่นวันนั้น", "not done that day")}`;
      const rows = list.map(e => { const u = uOf(e.id); let hit = null; for (const l of dl) { hit = setsIn(l, e.id); if (hit) { seen.add(hit[0]); break; } }
        return table(exN({ id: e.id, n: e.n }), `${twPad(e.s || 3)}×${twPad(e.r || "8-12")}`, hit ? hit[1].map(q => [fKg(q.kg, u), fRp(q.reps)]) : [], (u || "kg").toUpperCase(), nd).replace('<div class="tw-tb">', `<div class="tw-tb" data-twbf="${esc(e.id)}" role="button" tabindex="0">`); });
      if (ml) Object.keys(ml.ex).filter(id => !seen.has(id) && ml.ex[id].length).forEach(id => { const u = uOf(id); let nm = id; try { nm = exName(id, ml); } catch (e) {}
        rows.push(table(nm, "", ml.ex[id].map(q => [fKg(q.kg, u), fRp(q.reps)]), (u || "kg").toUpperCase())); });   // done that day but no longer in the program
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
    const dayLg = logs.find(l => l.date === st.date && l.prog === k);   // editing a logged day: start from what was logged
    (P.ex || []).forEach(e => { if (st.ex[e.id]) return; const u = uOf(e.id), ls = (dayLg && dayLg.ex && dayLg.ex[e.id] && dayLg.ex[e.id].length ? dayLg.ex[e.id] : null) || lastSets(e.id), rp = /^\d+$/.test(String(e.r || "")) ? String(e.r) : "";
      st.ex[e.id] = ls ? { on: true, rows: ls.map(q => [+q.kg > 0 ? String(toDisp(+q.kg, u)) : "", String(q.reps ?? "")]) }
        : { on: false, rows: Array.from({ length: +e.s || 3 }, () => ["", ""]), rp }; });   // never done: empty, target reps as the hint
    const had = () => logs.some(l => l.date === st.date && l.prog === k);
    const exBlock = e => { const x = st.ex[e.id], u = (uOf(e.id) || "kg");
      return `<div class="tw-bfe${x.on ? " on" : ""}" data-bfe="${esc(e.id)}"><button type="button" class="tw-bfck" data-bfck aria-pressed="${x.on}" aria-label="${esc(exN({ id: e.id, n: e.n }))}"></button>
        <b>${esc(exN({ id: e.id, n: e.n }))} <small>· ${esc(`${e.s || 3}×${e.r || "8-12"}`)}</small></b>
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
      b.querySelectorAll("[data-bfday]").forEach(x => x.addEventListener("click", () => { sync(); st.date = x.dataset.bfday; again(); }));
      b.querySelector("[data-bfdate]").addEventListener("change", e => { const v = e.target.value; if (!v || v > TODAY) return; sync(); st.date = v; again(); });
      b.querySelectorAll("[data-bfe]").forEach(el => { const x = st.ex[el.dataset.bfe];
        const tog = () => { sync(); x.on = !x.on; again(); };
        el.querySelector("[data-bfck]").addEventListener("click", tog);
        el.querySelector(":scope > b").addEventListener("click", tog);
        el.querySelectorAll("input").forEach(i => i.addEventListener("input", () => { if (!x.on && i.value.trim()) { x.on = true; el.classList.add("on"); el.querySelector("[data-bfck]").setAttribute("aria-pressed", "true"); } }));
        el.querySelector("[data-bfadd]")?.addEventListener("click", () => { sync(); const l = x.rows[x.rows.length - 1] || ["", ""]; x.rows.push([l[0], l[1]]); x.on = true; again(); });
        el.querySelector("[data-bfdel]")?.addEventListener("click", () => { sync(); x.rows.pop(); again(); });
      });
      b.querySelector("[data-bfback]").addEventListener("click", () => openSheet(k));
      b.querySelector("[data-bfsave]").addEventListener("click", () => {
        sync();
        const ex = {}, names = {};
        (P.ex || []).forEach(e => { const x = st.ex[e.id]; if (!x || !x.on) return; const u = uOf(e.id);
          const sets = x.rows.filter(r => +r[1] > 0).map(r => ({ kg: +fromDisp(r[0] === "" ? "" : +String(r[0]).replace(",", "."), u) || 0, reps: +r[1] }));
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

  function week(box) {
    box.classList.add("tw-on");
    box.querySelector(".tw")?.remove();
    const today = TODAY, base = new Date(today + "T12:00:00"), off = (base.getDay() + 6) % 7;
    const days = [...Array(7)].map((_, i) => { const d = new Date(base); d.setDate(base.getDate() - off + i); return dkey(d); });
    const tKs = (() => { const ks = planList().slice(); if (picked && cur && PROGS[cur] && cur !== "free" && !ks.includes(cur) && !planItemDone(cur)) ks.unshift(cur); return ks; })();
    const wKs = tKs.filter(q => PROGS[q] && !isCardio(PROGS[q])), cKs = tKs.filter(q => PROGS[q] && isCardio(PROGS[q]));
    const resting = dayMode() === "rest", busy = tKs.find(inProg);
    const st = rotState(), R = st.R, rn = q => R.findIndex(r => PROGS[q] && r.name === PROGS[q].name);
    const nm = k => esc(short((PROGS[k] && PROGS[k].name) || k));
    const sub = k => { const P = PROGS[k]; if (!P) return ""; return isCardio(P) ? L("คาร์ดิโอ", "Cardio") : `${nU(P.ex.length, "ท่า")} · ~${estMin(P)} ${t("นาที")}`; };
    const subD = k => [detail(PROGS[k] && PROGS[k].name), sub(k)].filter(Boolean).join(" · ");
    const exList = (k, max) => { const P = PROGS[k]; if (!P || isCardio(P)) return ""; const ex = P.ex || [], all = full.has(k), n = all ? ex.length : max;
      return `<div class="tw-ex"><p class="tw-exh"><span>${L("เซ็ต", "SET")}</span><span>${L("ครั้ง", "REPS")}</span><span>${L("พัก", "REST")}</span><span>${L("ท่า", "EXERCISE")}</span></p>${ex.slice(0, n).map(e => `<div><span class="tw-xs">${esc(twPad(e.s || 3))}</span><span class="tw-xs">${esc(twPad(e.r || "8-12"))}</span><span class="tw-xs">${restMS(e)}</span><span>${esc(exN(e))}</span></div>`).join("")}${ex.length > max ? `<button type="button" class="tw-more" data-twmore="${esc(k)}" aria-expanded="${all}">${all ? L("ย่อ", "Show less") + " ⌃" : `+${ex.length - max} ${L("ท่า", "more")} ⌄`}</button>` : ""}</div>`; };
    const ipTxt = () => { const sets = Object.values((draft && draft.ex) || {}).flat(); return `${L("กำลังเล่น", "In progress")} · ${sets.filter(x => x && x.ok).length}/${sets.length} ${t("เซ็ต")}`; };
    const when = ds => { const n = Math.round((new Date(today + "T12:00:00") - new Date(ds + "T12:00:00")) / 864e5);
      return n === 0 ? L("วันนี้", "today") : n < 7 ? dayName(ds) : new Date(ds + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short" }); };

    // the rotation: one box per program, ✓ = last done, white = today's
    // a program done at one place counts as done: its other place copy must not take over the card
    const doneNames = new Set(wKs.filter(q => planItemDone(q)).map(q => PROGS[q].name));
    const lead = wKs.find(inProg) || wKs.find(q => !planItemDone(q) && !doneNames.has(PROGS[q].name)) || wKs.find(q => planItemDone(q)) || wKs[0];
    const curIdx = lead ? rn(lead) : -1;
    // each box says when that program was last done; a caption spells out "Last … · Next …"
    const lastOf = r => logs.reduce((d, l) => norm(logName(l)) === norm(r.name) && l.date > d ? l.date : d, "");
    const nextIdx = curIdx >= 0 && lead && planItemDone(lead) ? (curIdx + 1) % R.length : st.next;
    const boxes = R.length >= 2 ? `<div class="tw-h"><span>${L("ลำดับการเล่น", "Rotation")} · ${R.length}</span><button type="button" class="tw-man" data-tw="manage">${L("จัดการ", "Manage")} ›</button></div>
      <div class="tw-q">${R.map((r, i) => { const ld = lastOf(r); return `<button type="button" class="${i === curIdx ? "nx" : ""}${i === st.last ? " last" : ""}${i === nextIdx && i !== curIdx ? " up" : ""}" data-twpick="${i}"${busy ? " disabled" : ""}><b>${esc(short(r.name))}</b><small>${ld ? "✓ " + when(ld) : L("ยังไม่เคย", "not yet")}</small></button>`; }).join("")}</div>
      <p class="tw-cap">${st.last >= 0 ? `${L("ล่าสุด", "Last")} <b>${esc(short(R[st.last].name))}</b> · ${when(st.lastDate)}` : L("ยังไม่เคยเล่น", "Nothing logged yet")}${R[nextIdx] ? ` &nbsp;→&nbsp; ${L("ต่อไป", "Next")} <b>${esc(short(R[nextIdx].name))}</b>` : ""}</p>` : "";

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
      return `<div class="tw-card" data-twcard="${esc(k)}"><span class="tw-tag">${L("วันนี้", "Today")} · ${rn(k) >= 0 && rn(k) === st.next ? L("ถัดไปในคิว", "next in line") : L("เลือกเอง", "your pick")}</span>
        <div class="tw-ch"><b data-tw="sheet" data-k="${esc(k)}">${nm(k)}</b>${placeOf(k) ? `<span class="tw-pl">· ${esc(placeOf(k))}</span>` : ""}</div>${tabs}
        <small class="tw-s">${v ? esc(planSummary(k, v)) : ip ? ipTxt() : esc(subD(k))}</small>${lastTxt && !v && !ip ? `<small class="tw-s">${lastTxt}</small>` : ""}${v ? "" : exList(k, 5)}
        <div class="tw-act"><span class="tw-l2">${ip
          ? `<button type="button" class="tw-lnk" data-tw="discard" data-k="${esc(k)}">${L("ยกเลิกทั้งหมด", "Discard workout")}</button>`
          : `<button type="button" class="tw-lnk" data-tw="rest">${L("พักวันนี้", "Rest today")}</button><button type="button" class="tw-lnk" data-tw="add">${L("เลือกอย่างอื่น", "Pick another")}</button>`}</span>${go}</div></div>`;
    };
    // cardio (and anything else) planned today, one row each
    const cardName = lead && PROGS[busy || (wKs.includes(pickK) ? pickK : lead)].name;
    const others = [...wKs.filter(q => PROGS[q].name !== cardName).filter((q, i, a) => a.findIndex(x => PROGS[x].name === PROGS[q].name) === i), ...cKs];
    const also = others.length && !resting ? `<div class="tw-h"><span>${L("วันนี้ยังมี", "Also today")}</span></div>${others.map(k => { const v = planItemDone(k);
      return `<div class="tw-row tw-also"><div class="tw-line"><span class="tw-t"><b>${nm(k)}</b><small>${esc([placeOf(k), sub(k)].filter(Boolean).join(" · "))}</small></span></div><span class="tw-aa">${v ? `<button type="button" class="tw-log" data-tw="done" data-k="${esc(k)}">✓</button>` : `<button type="button" class="tw-log" data-tw="start" data-k="${esc(k)}">▶ ${isCardio(PROGS[k]) ? L("บันทึก", "Log") : L("เริ่ม", "Start")}</button><button type="button" class="tw-x" data-tw="drop" data-k="${esc(k)}" aria-label="${L("เอาออกจากวันนี้", "Remove from today")}">✕</button>`}</span></div>`; }).join("")}` : "";
    // weekly goal: training days this week vs. the days you set
    const goal = Math.max(1, new Set(Object.keys(PROGS).filter(k => k !== "free" && PROGS[k]).flatMap(k => daysOf(k))).size || 4);
    const doneDays = days.filter(ds => ds <= today && (logs.some(l => l.date === ds) || cxAny(ds))).length;
    const goalBar = `<div class="tw-h"><span>${L("เป้า", "Goal")} · ${goal} ${L("วัน/สัปดาห์", "days / week")}</span></div>
      <div class="tw-goal"><span>${L("สัปดาห์นี้", "This week")}</span><span class="tw-gb"><i style="width:${Math.min(100, doneDays / goal * 100).toFixed(0)}%"></i></span><span>${doneDays}/${goal}</span></div>`;

    const sec = document.createElement("section"); sec.className = "tw";
    sec.innerHTML = `${boxes}${card()}${also}${goalBar}${R.length >= 2 ? "" : `<div class="tw-h tw-allh"><span></span><button type="button" class="tw-man" data-tw="manage">${L("จัดการโปรแกรม", "Manage programs")} ›</button></div>`}`;
    const anchor = box.querySelector(".pl-h") || box.querySelector(".pl-allh"); (anchor || box.lastElementChild).before(sec);
    box.classList.remove("tw-allopen");

    const again = () => { try { renderGym(); } catch (e) { week(box); } };
    sec.querySelectorAll("[data-twmore]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); const k = b.dataset.twmore; full.has(k) ? full.delete(k) : full.add(k); week(box); }));
    sec.querySelectorAll("[data-twk]").forEach(b => b.addEventListener("click", () => { pickK = b.dataset.twk; week(box); }));
    // tap a box: that program becomes today's weights (any place copies)
    sec.querySelectorAll("[data-twpick]").forEach(b => b.addEventListener("click", () => { if (busy) return; const r = R[+b.dataset.twpick]; if (!r) return;
      if (resting) setDayMode(null);
      wKs.filter(q => !planItemDone(q)).forEach(q => planDel(q)); r.keys.forEach(q => planAdd(q)); pickK = null; again(); }));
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
      else if (a === "add") { window._sheetFrom = e.currentTarget; openPlanAdd(); }
      else if (a === "manage") box.querySelector("[data-plmine]")?.click();
      else if (a === "all") { allOpen = !allOpen; week(box); }
    }));
  }
})();
