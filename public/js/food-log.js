/* food-log.js — "Log food" without typing a number: same as yesterday, foods eaten before, Thai dishes, or just a plate size.
   Pick one or more, set how many, save. "Change" on a planned meal opens the same sheet. Loads after eat-next.js. Editing an entry and typing kcal by hand keep the form in food.js.
   Switch "food" (limits.js): closed = the old form and the old "Change" sheet. Under 18 no number is shown or asked for. */
(() => {
  if (typeof openFoodLog !== "function") return;
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en), form = openFoodLog, oldSwap = window.openSwap;
  const slotName = s => t((SLOTS.find(x => x[0] === s) || SLOTS[4])[1]);
  const slotAt = time => { const [a, b] = String(time || "").split(":").map(Number), h = a + (b || 0) / 60; return !isFinite(h) ? "snack" : h < 10.5 ? "m1" : h < 14 ? "m2" : h < 17 ? "m3" : h < 21 ? "m4" : "snack"; };
  const qt = q => (q % 1 === 0.5 ? (q > 1 ? Math.floor(q) : "") + "½" : String(q));
  const num = n => Math.round(n).toLocaleString();
  const mac = (k, p, about) => (teen() ? "" : `${about ? "~" : ""}${num(k)} kcal · P ${num(p)}`);
  // what makes two rows the same pick: the plan meal itself, or the same name with the same numbers. A name alone is not enough (two sizes of one dish)
  const keyOf = x => x.key || (x.pid ? "p:" + x.pid : `${x.n}|${+x.k || 0}|${+x.p || 0}`);
  // what was eaten the day before at this meal: logged foods, and a plan meal that was swapped and ticked
  function dayBefore(slot) { const ds = dkey(addDays(DAY, -1)), d = food[ds]; if (!d) return [];
    const sw = dayMeals(ds).filter(m => m.swapped && !m.logged && (d.done || {})[m.id] && slotAt(m.time) === slot).map(m => ({ n: (d.swap[m.id] || {}).name || dishName(m), k: +m.k || 0, p: +m.p || 0, q: 1 }));
    const by = new Map(); [...sw, ...logOf(ds).filter(x => x.slot === slot)].forEach(x => { const key = keyOf(x), o = by.get(key); if (o) o.q = Math.min(10, o.q + (+x.q || 1)); else by.set(key, { n: x.n, k: +x.k || 0, p: +x.p || 0, q: +x.q || 1 }); });
    return [...by.values()]; }
  const label = x => x.n + (+x.q !== 1 ? " ×" + qt(+x.q || 1) : ""), sum = (xs, f) => xs.reduce((a, x) => a + (+x[f] || 0) * (+x.q || 1), 0);
  const asMeal = xs => ({ name: xs.map(label).join(" + "), k: Math.round(sum(xs, "k")), p: Math.round(sum(xs, "p")), items: xs.map(label) });

  /* One meal eaten is counted once. Food logged for lunch and the plan's lunch ticked as well would both count, so the app asks which it was.
     Only what was logged: the entries stay as they are and the plan meal stands ticked at 0 kcal that day, as swap[id] = {name, k:0, p:0, items, logged:<slot>}.
     Both: tags["both-"+id], and that meal is not asked about again that day. */
  const MAIN = { m1: 8, m2: 12.5, m3: 15.5, m4: 19 }, hm = s => { const [a, b] = String(s || "").split(":").map(Number); return a + (b || 0) / 60; };
  // the one plan meal a logged slot means: the closest to its usual hour in the plan as written (a 10:30 snack is not lunch, "late" moves no meal to another slot)
  const mealFor = slot => { const day = mealList(), kc = m => +m.k > 0 || (d => d && (+d.k > 0 || d.logged))(day.find(x => x.id === m.id)), at = m => (slot in MAIN ? Math.abs(hm(m.time) - MAIN[slot]) : hm(m.time));
    return MEALS.filter(m => !m.vit && isFinite(hm(m.time)) && slotAt(m.time) === slot && kc(m)).sort((a, b) => at(a) - at(b))[0]; };
  const inSlot = slot => slotLogs(DAY, slot);
  const clash = (id, ticked) => { if (!feat("food") || teen() || mealDone(id) !== ticked || (fs().tags || {})["both-" + id]) return null; const own = MEALS.find(x => x.id === id), m = own && mealList().find(x => x.id === id), slot = own && slotAt(own.time);
    if (!m || !(+m.k > 0) || (mealFor(slot) || {}).id !== id) return null; const xs = inSlot(slot); return sum(xs, "k") > 0 ? { m, slot, xs, day: DAY } : null; };
  const clashes = () => MEALS.map(m => clash(m.id, true)).filter(Boolean);
  const same = (a, b) => a && b && a.day === b.day && a.m.k === b.m.k && JSON.stringify(a.xs) === JSON.stringify(b.xs);
  const redraw = () => { renderFood(); if (curView === "home") renderHome(); };
  // what the person read is what is saved: food changed since (another phone, Undo) = asked again, or nothing left to ask
  function settle(c, both, more) { const now = clash(c.m.id, mealDone(c.m.id)); if (!same(c, now)) { redraw(); if (now) ask(now, more); return; }
    const d = fs(); d.done = d.done || {}; [c.m.id, ...(more || [])].forEach(id => { d.done[id] = true; });
    if (both) d.tags = { ...(d.tags || {}), ["both-" + c.m.id]: true };
    else d.swap = { ...(d.swap || {}), [c.m.id]: { name: c.xs.map(label).join(" + "), k: 0, p: 0, items: c.xs.map(label), logged: c.slot } };
    save("mealcheck", food); redraw(); toast("✓ " + (both ? L("นับทั้งสองอย่าง", "Both counted") : L("นับเฉพาะที่จดไว้", "Only what you logged is counted"))); }
  const choices = c => { const k = logKcal(c.xs);
    return `<div class="fp-two"><button type="button" data-two="log"><b>${L("กินที่จดไว้อย่างเดียว", "Only what I logged")}</b><small>${c.xs.map(x => esc(foodName(label(x)))).join(", ")} · ${num(k)} kcal</small></button><button type="button" data-two="both"><b>${L("กินทั้งสองอย่าง", "I ate both")}</b><small>${L("รวมมื้อในแผน", "With the plan's meal")} ${num(c.m.k)} · ${L("เป็น", "total")} ${num(k + +c.m.k)} kcal</small></button></div>`; };
  const wire = (el, c, more, after) => el.querySelectorAll("[data-two]").forEach(b => b.addEventListener("click", () => { after && after(); settle(c, b.dataset.two === "both", more); }));
  let waiting = null;   // vitamins ticked with the meal wait for the same answer
  function ask(c, more) { waiting = more || [];
    openGen(`${esc(t(c.m.name))} · ${L("นับแบบไหน", "what counts?")}`, `<div class="fp-ask"><p class="fp-note">${L("มื้อนี้จดอาหารไว้แล้ว เลือกแบบที่กินจริง จะได้ไม่นับซ้ำ", "You already logged food for this meal. Pick what you ate, so nothing counts twice")}</p>${choices(c)}<div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ยกเลิก", "Cancel")}</button></div></div>`,
      b => wire(b, c, waiting, closeGen)); }
  // Home saves its ticks itself: it asks here first. true = the question is open and does the saving
  window.mealAsk = ids => { const c = ids.map(id => clash(id, false)).find(Boolean); if (c) ask(c, ids.filter(id => id !== c.m.id && !mealDone(id))); return !!c; };
  const tick = mealTick;
  mealTick = function (id) { const m = MEALS.find(x => x.id === id), open = document.querySelector("#gen-body .fp-ask");
    if (waiting && open && !document.getElementById("gen-sheet").hidden && m && m.vit) { waiting.push(id); return; }
    if (!window.mealAsk([id])) tick(id); };
  // the logged food a ticked meal stood for was deleted or moved to another meal: that meal is not eaten any more
  function unlink() { const d = fs(), gone = Object.keys(d.swap || {}).filter(id => d.swap[id] && d.swap[id].logged && !slotLogs(DAY, d.swap[id].logged).length); if (!gone.length) return;
    gone.forEach(id => { delete d.swap[id]; delete (d.done || {})[id]; }); save("mealcheck", food); }
  const rf = renderFood; renderFood = function () { try { unlink(); } catch (e) {} return rf.apply(this, arguments); };   // before anything is drawn: the hidden checkboxes do the ticking

  const PORTION = new Map(FOOD_LIST.map(x => [x[0], x[4]]));

  // sw = the planned meal being changed for today; without it the sheet logs food
  function pick(sw) {
    let slot = sw ? slotAt(sw.time) : slotNow(), q = "", all = false; const got = new Map(), rows = new Map(), mine = recentFoods(1e6);   // both by keyOf; got also holds how many (q)
    const cur = sw && fs().swap && fs().swap[sw.id], plan = sw ? MEALS.filter(m => !m.vit && m.id !== sw.id && (m.items || []).length).map(m => ({ n: dishName(m), k: +m.k || 0, p: +m.p || 0, pid: m.id, u: "" })) : [];
    const row = x => { const key = keyOf(x), g = got.get(key), u = x.u || PORTION.get(x.n);
      rows.set(key, { ...x, key }); return `<div class="fp-r${g ? " on" : ""}" data-key="${esc(key)}" data-n="${esc(x.n)}"><button type="button" class="fp-m" data-pick aria-pressed="${!!g}"><b>${esc(foodName(x.n))}</b><small>${[mac(+x.k || 0, +x.p || 0, 1), u ? esc(L(/^\d/.test(u) ? u : "1 " + u, "1 serving").replace(/ /g, "\u00a0")) : ""].filter(Boolean).join(" · ")}</small></button>
        <span class="fp-q">${g ? `<button type="button" data-less aria-label="${L("ลด", "Less")} ${esc(foodName(x.n))}">−</button><b>${qt(g.q)}</b><button type="button" data-more aria-label="${L("เพิ่ม", "More")} ${esc(foodName(x.n))}">+</button>` : `<button type="button" class="fp-add" data-pick tabindex="-1" aria-hidden="true">+</button>`}</span></div>`; };
    const sec = (h, xs, side) => (xs.length ? `<div class="fp-h"><b>${h}</b>${side || ""}</div>${xs.map(row).join("")}` : "");
    // under 18: the name is enough (a swapped meal keeps the plan's own numbers, a logged food gets none)
    const sizes = (name, some) => teen() ? `<div class="fp-size"><b>${some ? L("ไม่ใช่จานข้างบน ใช้ชื่อที่พิมพ์ได้", "Not one of these? Use the name you typed") : L("ไม่มีในรายการ ใช้ชื่อที่พิมพ์ได้", "Not in the list. Use the name you typed")}</b><div class="fp-sz fp-one"><button type="button" data-size="${sw ? +sw.k || 0 : 0}" data-sp="${sw ? +sw.p || 0 : 0}" aria-pressed="${got.has("z:" + name)}"><b>${esc(name)}</b></button></div></div>` : `<div class="fp-size"><b>${some ? L(`ไม่ใช่จานข้างบน กะขนาดของ “${esc(name)}” ได้`, `Not one of these? Pick a size for “${esc(name)}”`) : L(`ไม่มี “${esc(name)}” ในรายการ กะขนาดได้เลย`, `“${esc(name)}” is not in the list. Pick a size`)}</b><div class="fp-sz">${FOOD_SIZE[slot === "snack" ? "snack" : "meal"].map(([a, b, k, p]) => `<button type="button" data-size="${k}" data-sp="${p}" aria-pressed="${(got.get("z:" + name) || {}).k === k}"><b>${L(a, b)}</b><small>~${k} kcal</small></button>`).join("")}</div></div>`;
    openGen(sw ? `${L("เปลี่ยน", "Swap")} ${esc(t(sw.name))} · ${L("วันนี้", "today")}` : L("บันทึกอาหาร", "Log food"), `<div class="fp"><div class="fp-top">${sw ? `<p class="fp-note">${L("เปลี่ยนแค่วันนี้ พรุ่งนี้กลับเป็นเมนูในแผนเอง", "Today only — tomorrow it's back to your plan")}</p>` : ""}<div class="fp-slots"${sw ? " hidden" : ""} role="group" aria-label="${L("มื้อ", "Meal")}">${SLOTS.map(([k, n]) => `<button type="button" data-s="${k}">${t(n)}</button>`).join("")}</div>
      <div class="fp-find"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg><input id="fp-in" type="search" enterkeyhint="search" autocomplete="off" maxlength="80" aria-label="${L("ค้นหาอาหาร", "Search food")}" placeholder="${L("พิมพ์ชื่ออาหาร เช่น กะเพรา", "Type a food, e.g. fried rice")}"></div></div>
      <div class="fp-l"></div>
      <div class="fp-sum" aria-live="polite"></div>
      <div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ยกเลิก", "Cancel")}</button><button type="button" class="btn primary" id="fp-save"></button></div></div>`, b => {
      const done = msg => { save("mealcheck", food); closeGen(); renderFood(); toast(msg); };
      const list = b.querySelector(".fp-l"), inp = b.querySelector("#fp-in"), save1 = b.querySelector("#fp-save");
      const foot = () => { const xs = [...got.values()], k = xs.reduce((a, x) => a + Math.round(x.k * x.q), 0), p = xs.reduce((a, x) => a + Math.round(x.p * x.q), 0);
        b.querySelector(".fp-sum").innerHTML = xs.length ? `<span>${xs.map(x => esc(foodName(x.n)) + (x.q !== 1 ? " ×" + qt(x.q) : "")).join(", ")}</span><b>${mac(k, p, 1)}</b>` : `<span>${L("ยังไม่ได้เลือก", "Nothing picked yet")}</span>`;
        save1.disabled = !xs.length; save1.textContent = "✓ " + (sw ? L("ใช้เมนูนี้วันนี้", "Use it today") : L("บันทึก", "Save")) + (sw ? "" : xs.length > 1 ? ` ${xs.length} ${L("อย่าง", "items")}` : ""); };
      const draw = () => {
        b.querySelectorAll("[data-s]").forEach(c => c.setAttribute("aria-pressed", c.dataset.s === slot));
        rows.clear();
        if (q.trim()) { const xs = findFood(q, mine).slice(0, 12); list.innerHTML = (xs.length ? xs.map(row).join("") : "") + sizes(q.trim(), xs.length) + (sw || teen() ? "" : `<button type="button" class="fp-own" data-own>${L("รู้ kcal แล้ว ใส่เอง", "I know the kcal")} ›</button>`); }
        else { const y = dayBefore(slot), used = new Set([...plan, ...y].map(x => x.n)), r = mine.filter(x => !used.has(x.n)).slice(0, 3).map(x => ({ n: x.n, k: x.k, p: x.p })); r.forEach(x => used.add(x.n));
          const kind = slot === "m1" ? ["am"] : slot === "snack" || slot === "m3" ? ["snack", "fruit", "drink"] : ["meal"], th = FOOD_LIST.map(([n, , k, p, u, g]) => ({ n, k, p, u, g })), fit = th.filter(x => kind.includes(x.g) && !used.has(x.n)).slice(0, 6);
          const names = { am: L("มื้อเช้า", "Breakfast"), meal: L("จานเดียว", "One plate"), side: L("กับข้าว (ไม่รวมข้าว)", "Dishes (no rice)"), add: L("เพิ่มในจาน", "Extras"), snack: L("ของว่าง", "Snacks"), fruit: L("ผลไม้", "Fruit"), drink: L("เครื่องดื่ม", "Drinks") };
          const shown = new Set([...plan, ...y, ...r, ...(all ? th.filter(x => !used.has(x.n)) : fit)].map(keyOf)), kept = [...got.values()].filter(x => !shown.has(x.key));
          list.innerHTML = (cur ? `<button type="button" class="fp-own fp-back" data-back>↺ ${L("กลับเป็นเมนูในแผน", "Back to the plan's meal")}</button>` : "") + sec(L("เลือกไว้", "Picked"), kept) + sec(L("มื้ออื่นในแผน", "From your plan"), plan) + sec(`${DAY === TODAY ? L("เมื่อวาน", "Yesterday") : L("วันก่อนหน้า", "Day before")} · ${slotName(slot)}`, y, y.length ? `<button type="button" data-y>${L("กินเหมือนเดิม", "Same again")}</button>` : "") + sec(L("ที่เคยกิน", "Eaten before"), r)
            + (all ? Object.keys(names).map(g => sec(names[g], th.filter(x => x.g === g && !used.has(x.n)))).join("") : sec(teen() ? L("อาหารไทย", "Thai dishes") : L("อาหารไทย (ค่าประมาณ)", "Thai dishes (approximate)"), fit) + `<button type="button" class="fp-own" data-all>${L(`ดูทั้งหมด ${FOOD_LIST.length} อย่าง`, `See all ${FOOD_LIST.length}`)} ›</button>`); }
        foot(); };
      // only the pressed row is redrawn, so nothing moves under the finger
      const put = (key, n) => { const x = rows.get(key); if (!x) return; if (n <= 0) got.delete(key); else got.set(key, { n: x.n, k: +x.k || 0, p: +x.p || 0, pid: x.pid, own: x.own, key, q: n });
        list.querySelectorAll(".fp-r").forEach(r => { if (r.dataset.key === key) { const o = document.createElement("div"); o.innerHTML = row(x); r.replaceWith(o.firstChild); } }); foot(); };
      list.addEventListener("click", ev => { const el = ev.target.closest("button"); if (!el) return; const r = el.closest(".fp-r"), key = r && r.dataset.key, g = got.get(key);
        if (el.dataset.pick != null) put(key, g ? 0 : +(rows.get(key) || {}).q || 1); else if (el.dataset.less != null) put(key, g.q - 0.5); else if (el.dataset.more != null) put(key, Math.min(10, g.q + 0.5));
        else if (el.dataset.y != null) { dayBefore(slot).forEach(x => { const key = keyOf(x); if (!got.has(key)) got.set(key, { ...x, key }); }); draw(); }
        else if (el.dataset.back != null) { delete (fs().swap || {})[sw.id]; done(L("กลับเป็นเมนูในแผนแล้ว", "Back to the plan's meal")); }
        else if (el.dataset.all != null) { all = true; draw(); }
        else if (el.dataset.size) { const n = q.trim(), key = "z:" + n, on = (got.get(key) || {}).k === +el.dataset.size; if (on) got.delete(key); else got.set(key, { n, k: +el.dataset.size, p: +el.dataset.sp, q: 1, own: 1, key }); list.querySelectorAll("[data-size]").forEach(z => z.setAttribute("aria-pressed", !on && z === el)); foot(); }
        else if (el.dataset.own != null) { const pre = { n: q.trim(), slot, more: [...got.values()].filter(x => x.key !== "z:" + q.trim()) }; closeGen(); form(null, pre); setTimeout(() => document.querySelector("#fl-k")?.focus(), 80); } });
      inp.addEventListener("input", () => { q = inp.value; draw(); });
      b.querySelectorAll("[data-s]").forEach(c => c.addEventListener("click", () => { slot = c.dataset.s; draw(); }));
      save1.addEventListener("click", () => { const xs = [...got.values()]; if (!xs.length || save1.disabled) return; save1.disabled = true; const d = fs();
        if (sw) { const meal = asMeal(xs), asPlan = teen() && xs.some(x => x.own);   // under 18 a typed name stands for the whole meal: the plan's numbers, once
          d.swap = d.swap || {};
          d.swap[sw.id] = xs.length === 1 && xs[0].q === 1 && xs[0].pid ? xs[0].pid : asPlan ? { ...meal, k: +sw.k || 0, p: +sw.p || 0 } : meal; done("✓ " + L("เปลี่ยนเมนูวันนี้แล้ว", "Swapped for today")); return; }
        d.log = d.log || [];
        xs.forEach((x, i) => d.log.push({ id: "l" + Date.now().toString(36) + i, n: x.n, k: x.k, p: x.p, q: x.q, slot }));
        done("✓ " + L("จดแล้ว", "Logged") + " " + (xs.length > 1 ? `${xs.length} ${L("อย่าง", "items")}` : foodName(xs[0].n))); const c = clashes().find(x => x.slot === slot); if (c) ask(c); });
      draw();
    });
  }
  openFoodLog = function (id) { return id || !feat("food") ? form(id) : pick(); };

  // Eat page: what was logged today is a list to see, change or delete (before, it only moved the total)
  const rn = window.renderNourish;
  window.renderNourish = function () { foodWords(); rn.apply(this, arguments); const v = document.getElementById("nourish"), h = v && v.querySelector(".en-h"), xs = feat("food") ? logOf(DAY) : []; if (!h || !xs.length) return;
    const s = document.createElement("div"); s.className = "fp-day"; s.innerHTML = `<div class="en-h fp-dh"><span>${L("จดเพิ่ม", "Also logged")}${teen() ? "" : ` · ${num(logSum(DAY).k)} kcal`}</span></div>` + xs.map(x => { const q = +x.q || 1; return `<button type="button" class="en-row fp-d" data-log="${esc(x.id || "")}"><span class="en-t"><b>${esc(foodName(x.n))}${q !== 1 ? " ×" + qt(q) : ""}</b><small>${[esc(slotName(x.slot)), mac(x.k * q, x.p * q)].filter(Boolean).join(" · ")}</small></span><span class="en-chev" aria-hidden="true">›</span></button>`; }).join("");
    clashes().forEach(c => { const a = document.createElement("div"); a.className = "fp-ask in"; a.innerHTML = `<b>${esc(t(c.m.name))} · ${L("ตอนนี้นับซ้ำอยู่", "counted twice now")}</b><small>${L("ติ๊กมื้อในแผนแล้ว และจดอาหารไว้ด้วย กินจริงแบบไหน", "The plan meal is ticked and food is logged too. What did you eat?")}</small>${choices(c)}`; wire(a, c); s.prepend(a); });
    h.before(s); s.querySelectorAll("[data-log]").forEach(b => b.addEventListener("click", () => form(b.dataset.log))); };

  // "Change" on a planned meal: the same sheet, so no kcal to type there either
  window.openSwap = id => { if (!feat("food")) return oldSwap(id); const m = MEALS.find(x => x.id === id); if (m) pick(m); };
  try { if (document.getElementById("nourish")) window.renderNourish(); } catch (e) {}
})();
