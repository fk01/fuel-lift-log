/* workout-list.js — active workout shows every exercise on one page (option A):
   the current exercise (woIdx, .pg-on) is a full card, every other one collapses to a single row.
   Also: "⇄ Replace" swaps an exercise for today only (draft.swap; the program is untouched).
   Classic script: loads after workout.js + workout-pager-fix.js and shares their globals. */
(() => {
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const box = () => document.getElementById("exs");
  const SWAP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg>';
  const done = e => { const r = (draft.ex || {})[e.id] || []; return r.length > 0 && r.every(x => x.ok); };
  const ticked = e => ((draft.ex || {})[e.id] || []).some(hasWork);
  const hist = () => !!(draft.fromHist && draft.historyExercises);
  const canReplace = () => !editing && (hist() || !draft.fromHist && PROGS[cur]);
  const origOf = e => { const m = swapMap(); return Object.keys(m).find(k => m[k] && m[k].id === e.id) || null; };
  const wasName = e => hist() ? (draft.histSwap || {})[e.id] || null : (() => { const o = origOf(e); return o ? (PROGS[cur].ex.find(x => x.id === o) || {}).n || exName(o) : null; })();

  function summary(e) {
    const r = ((draft.ex || {})[e.id] || []).filter(x => x.ok);
    if (!r.length) return "";
    const tx = r.map(x => setTxt(x, e.u));   // rest-pause rounds as 8+4+3+2, not their total
    return tx.every(x => x === tx[0]) ? `${tx[0]} ×${r.length}` : tx.join(" · ");
  }

  // top bar: plain text labels "‹ Back" / "Finish" instead of icon buttons
  function topLabels() {
    const bk = document.getElementById("wo-back"), fin = document.querySelector("#wo-top .wt-fin");
    if (bk && bk.dataset.lbl !== lang) { bk.dataset.lbl = lang; bk.textContent = L("กลับ", "Back"); bk.setAttribute("aria-label", L("กลับหน้าวันนี้", "Back to Today")); }
    if (fin && fin.dataset.lbl !== lang) { fin.dataset.lbl = lang; fin.textContent = L("จบ", "Finish"); fin.setAttribute("aria-label", t("จบและบันทึก")); }   // again after a language switch
  }

  function listify() {
    try { topLabels(); progress(); } catch (_) {}
    const b = box(); if (!b) return;
    const cards = [...b.querySelectorAll(":scope>.ex")];
    const on = picked && !editing && cards.length > 1;
    b.classList.toggle("wo-list", on);
    b.querySelectorAll(":scope>.wl-head").forEach(x => x.remove());
    b.querySelectorAll(".ls-next:not(.wl-row)").forEach(x => x.remove());
    cards.forEach(c => { c.classList.remove("wl-mini"); c.querySelector(":scope>.wl-row")?.remove(); });
    if (!on) return;
    const ex = sessEx(), nDone = ex.filter(done).length;
    b.insertAdjacentHTML("afterbegin", `<div class="wl-head"><span><b>${esc(PROGS[cur]?.name || "")}</b> <small>· ${nDone}/${ex.length}</small></span><button type="button" class="wl-add">+ ${L("เพิ่มท่า", "Add exercise")}</button><i style="--p:${ex.length ? nDone / ex.length * 100 : 0}%"></i></div>`);
    b.querySelector(".wl-add").addEventListener("click", () => document.getElementById("wo-add")?.click());
    const curIdx = cards.findIndex(c => c.classList.contains("pg-on"));
    cards.forEach((c, i) => {
      const e = ex[i]; if (!e) return;
      if (i === curIdx) { headerExtras(c, e); steppers(c, e); return; }
      c.classList.add("wl-mini");
      const d = done(e), row = document.createElement("div");
      row.className = "wl-row" + (d ? " wl-done" : "") + (i === curIdx + 1 ? " wl-next" : "");
      row.setAttribute("role", "button"); row.tabIndex = 0;
      // left: name, then one quiet line (sets, or what was done, and what it stands in for); right: Change, always in the same place
      const was = wasName(e), sw = !d && canReplace() && (hist() || !ticked(e)), sum = d ? summary(e) : isMyo(e) ? "MYO" : `${e.s} ${L("เซ็ต", "sets")}`;
      row.innerHTML = `<span class="wl-m"><span class="wl-n">${d ? "✓ " : ""}${esc(e.n)}</span><span class="wl-s">${esc(sum)}${was ? ` · <b>${L("แทน", "Replaces")} ${esc(was)}</b>` : ""}</span></span>` +
        (sw ? `<button type="button" class="wl-sw" aria-label="${L("เปลี่ยนท่า", "Change")} ${esc(e.n)}">${SWAP}<span>${L("เปลี่ยน", "Change")}</span></button>` : "") + `<i class="wl-go" aria-hidden="true">›</i>`;
      row.addEventListener("click", ev => { if (ev.target.closest(".wl-sw")) { ev.stopPropagation(); openReplace(e); return; } goEx(i); });
      row.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); goEx(i); } });
      c.prepend(row);
    });
  }

  // the counter + bar follow every tick (the last set of the last exercise re-renders nothing), and once all sets are done
  // a big "Finish workout" button closes the list, so nobody has to look for the small one at the top
  function progress() {
    const b = box(); if (!b) return;
    const ex = picked && !editing ? sessEx() : [], n = ex.filter(done).length, all = ex.length > 0 && n === ex.length;
    const h = b.querySelector(":scope>.wl-head");
    if (h) { const s = h.querySelector("small"), tx = `· ${n}/${ex.length}`; if (s && s.textContent !== tx) s.textContent = tx; h.querySelector("i")?.style.setProperty("--p", `${ex.length ? n / ex.length * 100 : 0}%`); }
    const pos = document.getElementById("wt-pos"); if (pos && ex.length && pos.textContent !== woPosTxt(ex.length)) pos.textContent = woPosTxt(ex.length);
    let f = document.getElementById("wl-fin");
    if (!all) { f?.remove(); return; }
    const key = lang + (hist() ? "h" : "");
    if (f && f.previousElementSibling === b && f.dataset.k === key) return;
    f?.remove(); f = document.createElement("div"); f.id = "wl-fin"; f.className = "wl-fin"; f.dataset.k = key;
    f.innerHTML = `<b>${L("ครบทุกเซ็ตแล้ว", "All sets done")}</b><button type="button" class="btn primary">${hist() ? L("บันทึก", "Save") : L("จบ workout", "Finish workout")}</button>`;
    f.querySelector("button").addEventListener("click", () => document.getElementById("save-w").click());
    b.after(f);
  }

  function headerExtras(card, e) {
    const hd = card.querySelector(".mk-h"); if (!hd) return;
    hd.querySelector(".wl-rep")?.remove(); card.querySelector(".wl-was")?.remove();
    hd.querySelector(".mk-more")?.setAttribute("data-layout-ignore", "");   // the corner button sits off the left edge on purpose
    if (canReplace()) {
      const bt = document.createElement("button");
      bt.type = "button"; bt.className = "wl-rep"; bt.innerHTML = `${SWAP}<span>${L("เปลี่ยนท่า", "Change exercise")}</span>`;
      bt.addEventListener("click", () => openReplace(e));
      hd.querySelector(".mk-more")?.before(bt);
    }
    const was = wasName(e);
    if (was) hd.querySelector(".mk-t b")?.insertAdjacentHTML("afterend", `<small class="wl-was">${SWAP}<span>${L("แทน", "Replaces")} ${esc(was)} · ${hist() ? L("เฉพาะ workout นี้", "this workout") : L("เฉพาะวันนี้", "today")}</span></small>`);
  }

  /* ---- option D: − / + right in each kg / reps pill, plain set number on the left, tick on the right ---- */
  function steppers(card, e) {
    const sets = card.querySelector(".sets.ls"); if (!sets) return;
    sets.classList.add("st-d");
    sets.querySelectorAll(".mk-pill").forEach(pill => {
      const inp = pill.querySelector("input[data-pad]"); if (!inp || pill.dataset.st) return; pill.dataset.st = 1;
      const kind = inp.dataset.pad, step = kind === "kg" ? 2.5 : 1;
      const btn = (sign, txt) => { const b = document.createElement("button"); b.type = "button"; b.className = "st-pm"; b.textContent = txt;
        b.setAttribute("aria-label", `${sign < 0 ? "−" : "+"}${step} ${inp.getAttribute("aria-label") || kind}`);
        b.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); bump(inp, sign * step, kind); }); return b; };
      if (!/\d/.test(inp.placeholder || "")) inp.placeholder = "–";   // no suggestion: a dash, not "kg kg"
      pill.prepend(btn(-1, "−")); pill.append(btn(1, "+"));
      if (kind === "kg") { const row = inp.id.split("-").pop(); const n = document.createElement("span"); n.className = "st-num"; n.textContent = (+row + 1); pill.before(n); }
    });
  }
  // blank box: first tap fills the suggestion (kg = last weight; reps = top of range for +, bottom for −); then ± step
  function bump(inp, d, kind) {
    const nums = (String(inp.placeholder || "").match(/\d+(?:\.\d+)?/g) || []).map(Number);
    let v;
    if (inp.value === "" || !isFinite(+inp.value)) {
      if (kind === "kg") v = nums[0] > 0 ? nums[0] : Math.max(0, d);
      else v = nums.length ? (d > 0 ? nums[nums.length - 1] : nums[0]) : Math.max(0, d);
    } else v = +inp.value + d;
    v = Math.max(0, Math.round(v * 100) / 100);
    inp.value = String(v);
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /* ---- Replace sheet ---- */
  function openReplace(e) {
    const prim = (() => { try { return new Set(musOf(EXLIB.find(q => q.id === e.id) || e)[0]); } catch (x) { return new Set(); } })();
    const eq = new Set(eqOf(EXLIB.find(q => q.id === e.id) || e));
    const inSess = new Set(sessEx().map(x => x.id));
    let mode = "mus", q = "", retry = 0;
    // searching covers the whole catalog (like the add-exercise picker), not just the user's own library
    const cat = () => { if (!q || typeof CAT === "undefined") return []; if (!CAT) { try { loadCat(); } catch (_) {} return []; }
      const id = new Set(EXLIB.map(x => x.id)), nm = new Set(EXLIB.map(x => (x.n || "").trim().toLowerCase()));
      return CAT.filter(c => !c.as && !id.has(c.id) && !nm.has((c.n || "").trim().toLowerCase())); };
    const pool = () => EXLIB.concat(cat()).filter(x => !inSess.has(x.id) && (() => { try { return canDo(x); } catch (_) { return true; } })());
    const byId = id => EXLIB.find(x => x.id === id) || (typeof CAT !== "undefined" && CAT || []).find(x => x.id === id);
    const match = x => {
      if (q) return exHit(x, q);   // same word-start search as the library
      if (mode === "mus") { try { return musOf(x)[0].some(m => prim.has(m)); } catch (_) { return false; } }
      if (mode === "eq") return eqOf(x).some(z => eq.has(z));
      return true;
    };
    const meta = x => {
      let ms = ""; try { ms = musOf(x)[0].slice(0, 2).map(m => t(MUS_NAME[m])).join(", "); } catch (_) {}
      const l = lastFor(x.id), u = unitOf(x);
      return [ms, l && l.sets && l.sets[0] ? `${L("ล่าสุด", "Last")} ${toDisp(l.sets[0].kg, u)} ${u} × ${repTxt(l.sets[0])}` : ""].filter(Boolean).join(" · ");
    };
    const draw = b => {
      const P = pool(), sug = q || mode !== "mus" || typeof exSuggest !== "function" ? [] : exSuggest(EXLIB.find(z => z.id === e.id) || e, EXLIB.concat(typeof CAT !== "undefined" && CAT ? CAT.filter(c => !c.as && !EXLIB.some(z => z.id === c.id || lc(z.n) === lc(c.n))).map(c => ({ ...c, cat: 1 })) : []).filter(z => !inSess.has(z.id) && canDo(z)));
      const inSug = new Set(sug.map(z => z.id)), list = P.filter(z => !inSug.has(z.id)).filter(match).slice(0, 40);
      const opt = x => `<button type="button" class="rp-opt" data-rp="${esc(x.id)}"><span><b>${esc(t(x.n))}</b><small>${esc(meta(x))}</small></span><i>›</i></button>`;
      b.querySelectorAll("[data-rm]").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.rm === mode && !q)));
      b.querySelector(".rp-list").innerHTML = list.length || sug.length
        ? (sug.length ? `<p class="rp-h">${L("แนะนำแทนท่านี้", "Best matches")}</p>${sug.map(opt).join("")}${list.length ? `<p class="rp-h">${L("ท่าอื่นที่ใช้กล้ามเดียวกัน", "Same muscle, from your library")}</p>` : ""}` : "") + list.map(opt).join("")
        : `<small class="note">${L("ไม่พบท่าที่ทำได้ในสถานที่นี้", "No matching exercise for this place")}</small>`;
      b.querySelectorAll("[data-rp]").forEach(o => o.addEventListener("click", () => { const x = byId(o.dataset.rp); pick(e, x && x.id && !EXLIB.some(y => y.id === x.id) ? adoptCat(x) : x); }));
      if (q && typeof CAT !== "undefined" && !CAT) {   // catalog still loading: redraw this same sheet once more, only while it is open
        const ls = b.querySelector(".rp-list"); clearTimeout(retry);
        retry = setTimeout(() => { const gs = document.getElementById("gen-sheet"); if (q && ls.isConnected && !(gs && gs.hidden)) draw(b); }, 400);
      }
    };
    const pic = (typeof gifOf === "function" && gifOf(EXLIB.find(z => z.id === e.id) || e)) || "";
    openGen(L("เปลี่ยนท่า", "Change exercise"),
      `<div class="rp-now">${pic ? `<img src="${esc(pic)}" alt="">` : ""}<span><b>${esc(e.n)}</b><small class="rp-sub">${hist() ? L("แก้เฉพาะ workout นี้ เซ็ตที่บันทึกย้ายไปท่าใหม่", "This workout only. Its logged sets move to the new exercise") : L("เปลี่ยนเฉพาะวันนี้ โปรแกรมยังเป็นท่าเดิม", "Today only. Your program keeps the original")}</small></span></div>
       <input class="le-in rp-q" type="search" placeholder="${L("ค้นหาท่า", "Search exercises")}" aria-label="${L("ค้นหาท่า", "Search exercises")}">
       <div class="chips rp-chips"><button type="button" class="chip" data-rm="mus">${L("กล้ามเดียวกัน", "Same muscle")}</button><button type="button" class="chip" data-rm="eq">${L("อุปกรณ์เดียวกัน", "Same equipment")}</button><button type="button" class="chip" data-rm="all">${L("ทั้งหมด", "All")}</button></div>
       <div class="rp-list"></div>
       <div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ยกเลิก", "Cancel")}</button></div>`,
      b => {
        b.querySelector(".rp-q").addEventListener("input", ev => { q = ev.target.value.trim().toLowerCase(); draw(b); });
        b.querySelectorAll("[data-rm]").forEach(c => c.addEventListener("click", () => { mode = c.dataset.rm; q = ""; b.querySelector(".rp-q").value = ""; draw(b); }));
        draw(b);
      });
  }

  function pick(e, x) {
    if (!x) return;
    const prevRaw = JSON.stringify(draft);
    const orig = origOf(e) || e.id;
    if (hist()) {   // editing a past workout: fix the exercise in this log; its sets move to the new exercise
      const nx = { ...libPick(x), ...planOf(e) };
      const list = draft.historyExercises.some(p => p.id === e.id) ? draft.historyExercises : (draft.extra || []);
      const i = list.findIndex(p => p.id === e.id); if (i < 0) return;
      list[i] = nx;
      draft.ex = draft.ex || {};
      draft.ex[x.id] = (draft.ex[e.id] || []).map(({ kg, reps, ok, rir, live, ...x }) => ({ kg, reps, ok, ...(rir != null ? { rir } : {}), ...roundsPart(x), ...(live ? { live } : {}) }));   // live: a Myo-Reps set left half way moves too
      delete draft.ex[e.id];
      if (draft.memo && draft.memo[e.id] != null) { draft.memo[x.id] = draft.memo[e.id]; delete draft.memo[e.id]; }
      draft.histSwap = draft.histSwap || {};
      const first = draft.histSwap[e.id] || e.n; delete draft.histSwap[e.id];
      if (first !== x.n) draft.histSwap[x.id] = first;
    } else if (!(PROGS[cur].ex || []).some(p => p.id === orig)) {   // an added (extra) exercise: replace it in place
      const i = (draft.extra || []).findIndex(p => p.id === e.id);
      if (i >= 0) draft.extra[i] = { ...libPick(x), ...planOf(e) };
    } else {
      if (!draft.swap || draft.swap.prog !== cur) draft.swap = { prog: cur, map: {} };
      if (x.id === orig) delete draft.swap.map[orig];           // swapped back to the program's own exercise
      else draft.swap.map[orig] = { ...libPick(x), ...planOf(e), ...(e.main ? { main: 1 } : {}) };
    }
    if (!hist() && draft.ex && !ticked(e)) delete draft.ex[e.id];
    closeGen();
    save("gymdraft", draft);
    // Undo bar: hand the pre-replace draft to undo.js directly (its auto-capture skips edits made while a sheet is open)
    try { if (typeof undoShow === "function") { undoGrp = new Map([["gymdraft", prevRaw]]); undoGrp.loud = true; undoMsg = "⇄ " + t(x.n); setTimeout(() => { undoShow(); const bar = document.getElementById("undo-bar"); if (bar) { bar.classList.add("with-undo"); clearTimeout(bar._t); bar._t = setTimeout(() => { bar.hidden = true; bar.classList.remove("with-undo"); undoLast = null; }, 5000); bar.querySelector("[data-undo]")?.addEventListener("click", () => bar.classList.remove("with-undo"), { once: true }); } }, 0); } } catch (_) {}
    renderEx(); try { updWoBar(); } catch (_) {}
  }

  /* run after every render / page change (pager-fix re-runs on timers, so follow it) */
  if (typeof updWoBar === "function") { const u = updWoBar; updWoBar = function () { const r = u.apply(this, arguments); try { progress(); } catch (err) { console.error(err); } return r; }; }
  const after = fn => function () { const r = fn.apply(this, arguments); try { listify(); } catch (err) { console.error(err); } return r; };
  if (typeof renderEx === "function") renderEx = after(renderEx);
  if (typeof applyPager === "function") { const f = after(window.applyPager); f.__wgFixed = true; window.applyPager = f; }
  if (typeof renderGym === "function") { const g = window.renderGym; window.renderGym = function () { const r = g.apply(this, arguments); setTimeout(listify, 0); setTimeout(listify, 60); return r; }; window.renderGym.__wgFixed = g.__wgFixed; }
  [0, 80, 300, 900, 2100].forEach(ms => setTimeout(listify, ms));
  window.addEventListener("hashchange", () => setTimeout(listify, 80));
  window.woListify = listify;
})();
