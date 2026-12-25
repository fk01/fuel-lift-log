/* eat-next.js — Eat tab, option B (user choice): the next meal is one glass card with its full food list and
   "✓ Ate it"; every other meal is one line (tap ⌄ to see its foods and tick it). 0-kcal vitamins fold into the
   meal before them and are ticked with it. Loads after food.js and replaces renderNourish(). */
(() => {
  if (typeof renderNourish !== "function") return;
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const hm = s => { const [h, m] = String(s || "").split(":").map(Number); return (h || 0) + (m || 0) / 60; };
  const open = new Set();

  window.renderNourish = function () {
    const box = document.getElementById("meals"); if (!box) return;
    let v = document.getElementById("nourish"); if (!v) { v = document.createElement("section"); v.id = "nourish"; box.before(v); }
    try { macroTiles(); } catch (e) {}
    const view = document.getElementById("v-food"); view?.classList.add("eat-b");
    const fa = document.getElementById("food-add"); if (fa) view.append(fa);          // park it: innerHTML below would destroy it

    // meals by time, vitamins folded into the meal before them
    const groups = []; mealList().slice().sort((a, b) => hm(a.time) - hm(b.time)).forEach(m => {
      const g = groups[groups.length - 1]; if (m.vit && g) g.vit.push(m); else groups.push({ m, vit: [] });
    });
    const isDone = g => mealDone(g.m.id);
    const next = groups.find(g => !isDone(g) && !g.m.vit) || null;
    const mac = (m, noK) => teen() ? "" : [+m.k > 0 && !noK ? `${m.k} kcal` : "", +m.p > 0 ? `P ${m.p}` : "", +m.c > 0 ? `C ${m.c}` : "", +m.f > 0 ? `F ${m.f}` : ""].filter(Boolean).join(" · ");
    const items = g => [...(g.m.items || []), ...g.vit.flatMap(x => x.items && x.items.length ? x.items : [x.name])].filter(Boolean);
    const ids = g => [g.m.id, ...g.vit.map(x => x.id)].join(",");
    const list = g => { const its = items(g); return its.length ? `${(g.m.items || []).length ? "" : ideas(g.m)}<ul class="en-items">${its.map(x => `<li>${esc(t(x))}</li>`).join("")}</ul>` : ideas(g.m); };
    // a meal with no foods yet (a new plan only sets kcal / protein): what a plate of about that size looks like
    const ideas = m => +m.k > 0 && !m.vit ? `<div class="en-idea"><small>${L("ตัวอย่างจานที่ใกล้เคียง", "Dishes about this size")}</small>${mealIdeas(m, 3).map(x => `<span><b>${esc(x.n)}</b>${teen() ? "" : `<i>~${x.k} kcal · P ${x.p}</i>`}</span>`).join("")}</div>` : "";

    const hero = next ? `<div class="en-hero"><span class="en-tag">${L("ถัดไป", "Next")} · ${esc(next.m.time || "")}</span>
${next.m.swapped ? `<span class="en-sw">${L("เปลี่ยนแล้ว · วันนี้", "Swapped · today")}</span>` : ""}
        <b class="en-nm">${esc(t(next.m.name))}</b><small class="en-mac">${[mac(next.m), next.vit.length ? `+ ${L("วิตามิน", "vitamins")}` : ""].filter(Boolean).join(" · ")}</small>${list(next)}
        <div class="en-act">${DAY === TODAY ? `<button type="button" class="en-chg" data-en-plan>${L("เปลี่ยนเมนู", "Change")} ›</button>` : ""}<button type="button" class="en-ok" data-en-tick="${esc(ids(next))}">✓ ${L("กินแล้ว", "Ate it")}</button></div></div>`
      : `<div class="en-hero en-all"><b class="en-nm">${L("ครบทุกมื้อแล้ว", "All meals done")}</b><small class="en-mac">${!teen() && kOver(dayKcal(DAY), DAY) ? L("จดครบทุกมื้อ", "Every meal logged") : L("เก่งมาก", "Nice work")}</small></div>`;
    const rest = groups.filter(g => g !== next);
    const row = g => { const on = isDone(g), op = open.has(g.m.id);
      return `<div class="en-row${on ? " done" : ""}${op ? " open" : ""}"><button type="button" class="en-line" data-en-open="${esc(g.m.id)}" aria-expanded="${op}">
        <span class="en-t"><b>${on ? "✓ " : ""}${esc(t(g.m.name))} · ${esc(g.m.time || "")}</b><small>${[teen() ? "" : g.m.logged ? loggedTxt(g.m, DAY) : +g.m.k > 0 ? `${g.m.k} kcal` : "", g.vit.length ? `+ ${L("วิตามิน", "vitamins")}` : ""].filter(Boolean).join(" · ")}</small></span><span class="en-chev">⌄</span></button>
        ${op ? `<div class="en-more">${mac(g.m, true) ? `<small class="en-mac">${mac(g.m, true)}</small>` : ""}${list(g)}<button type="button" class="en-ok sm" data-en-tick="${esc(ids(g))}">${on ? L("ยังไม่ได้กิน", "Not eaten") : "✓ " + L("กินแล้ว", "Ate it")}</button></div>` : ""}</div>`; };
    const done = groups.filter(isDone).length;
    v.innerHTML = `${hero}<div class="en-h dm-h"><span>${L("มื้อที่เหลือวันนี้", "Rest of today")} · ${done}/${groups.length}</span><span class="dm-slot"></span></div>${rest.map(row).join("")}`;
    if (fa) v.querySelector(".dm-slot").append(fa);
    const pr = document.querySelector("#v-food .mp-open-row"); if (pr && v.nextElementSibling !== pr) v.after(pr);   // plan line goes under the list

    v.querySelectorAll("[data-en-tick]").forEach(b => b.addEventListener("click", e => { e.stopPropagation();
      const list = b.dataset.enTick.split(","), on = !mealDone(list[0]);
      list.forEach(id => { if (mealDone(id) !== on) mealTick(id); });                 // the hidden checkbox list does the saving + re-render
    }));
    v.querySelectorAll("[data-en-open]").forEach(b => b.addEventListener("click", () => { const id = b.dataset.enOpen; open.has(id) ? open.delete(id) : open.add(id); renderNourish(); }));
    v.querySelector("[data-en-plan]")?.addEventListener("click", () => window.openSwap(next.m.id));
  };
  // "Change" = swap THIS meal for today only (review round 3, U5, user choice); the meal plan itself never changes.
  // Pick another meal of the plan, or type one; stored as food[DAY].swap[id] (food.js swapMeal/dayMeals use it everywhere).
  function openSwap(id) {
    const d = fs(), orig = MEALS.find(m => m.id === id); if (!orig) return;
    const cur = d.swap && d.swap[id], opts = MEALS.filter(m => !m.vit && m.id !== id && (m.items || []).length), ideas = mealIdeas(orig, 5);   // a meal without foods is only a target: nothing to swap to
    const dish = cur && typeof cur === "object" ? ideas.findIndex(x => x.key === cur.name && x.k === cur.k) : -1;   // an example dish picked before stays selected
    let pick = typeof cur === "string" ? cur : dish >= 0 ? "i" + dish : cur ? "own" : null;
    const own = cur && typeof cur === "object" && dish < 0 ? { ...cur } : { name: "", k: "", p: "" };   // a copy: Cancel must leave the saved swap alone
    const mc = m => teen() ? "" : [+m.k > 0 ? `${m.k} kcal` : "", +m.p > 0 ? `P ${m.p}` : ""].filter(Boolean).join(" · ");
    const draw = () => openGen(`${L("เปลี่ยน", "Swap")} ${esc(t(orig.name))} · ${L("วันนี้", "today")}`, `<div class="msw">
      <p class="msw-note">${L("เปลี่ยนแค่วันนี้ พรุ่งนี้กลับเป็นเมนูในแผนเอง", "Today only — tomorrow it's back to your plan")}</p>
      <div class="msw-l">${opts.map(m => `<button type="button" class="msw-o${pick === m.id ? " on" : ""}" data-sw="${esc(m.id)}" aria-pressed="${pick === m.id}"><b>${esc(dishName(m))}</b><small>${L("เมนูมื้อ", "From")} ${[esc(t(m.name)), mc(m)].filter(Boolean).join(" · ")}</small></button>`).join("")}${ideas.length ? `<p class="msw-h">${L("ตัวอย่างอาหารไทย (ค่าประมาณ)", "Thai dishes (approximate)")}</p>` : ""}${ideas.map((x, i) => `<button type="button" class="msw-o${pick === "i" + i ? " on" : ""}" data-sw="i${i}" aria-pressed="${pick === "i" + i}"><b>${esc(x.n)}</b>${teen() ? "" : `<small>~${x.k} kcal · P ${x.p}</small>`}</button>`).join("")}
        <button type="button" class="msw-o${pick === "own" ? " on" : ""}" data-sw="own" aria-pressed="${pick === "own"}"><b>✎ ${L("พิมพ์เมนูเอง", "Type my own")}</b><small>${teen() ? L("แค่ชื่อพอ", "just the name") : L("ชื่อ + kcal + โปรตีน", "name + kcal + protein")}</small></button></div>
      ${pick === "own" ? `<div class="msw-own"><input class="le-in" id="sw-n" maxlength="80" placeholder="${L("กินอะไร เช่น ข้าวมันไก่", "What, e.g. chicken rice")}" value="${esc(own.name || "")}"><div class="le-row"${teen() ? " hidden" : ""}><label class="fl-num"><span>kcal</span><input class="le-in" id="sw-k" type="number" inputmode="numeric" min="0" value="${esc(String(own.k ?? ""))}"></label><label class="fl-num"><span>${L("โปรตีน g", "Protein g")}</span><input class="le-in" id="sw-p" type="number" inputmode="numeric" min="0" value="${esc(String(own.p ?? ""))}"></label></div></div>` : ""}
      ${cur ? `<button type="button" class="msw-back" data-sw-back>↺ ${L("กลับเป็นเมนูเดิม", "Back to the plan's meal")}</button>` : ""}
      <div class="actions sheet-act"><button type="button" class="btn" data-gen-close>${L("ยกเลิก", "Cancel")}</button><button type="button" class="btn primary" data-sw-save${pick ? "" : " disabled"}>✓ ${L("ใช้เมนูนี้วันนี้", "Use it today")}</button></div></div>`, b => {
      const keep = () => { const n = b.querySelector("#sw-n"); if (n) { own.name = n.value.trim(); own.k = b.querySelector("#sw-k").value; own.p = b.querySelector("#sw-p").value; } };
      b.querySelectorAll("[data-sw]").forEach(x => x.addEventListener("click", () => { keep(); pick = x.dataset.sw; draw(); if (pick === "own") setTimeout(() => document.getElementById("sw-n")?.focus(), 50); }));
      const put = v => { d.swap = d.swap || {}; if (v == null) delete d.swap[id]; else d.swap[id] = v; save("mealcheck", food); closeGen(); try { renderFood(); } catch (e) { renderNourish(); } };
      b.querySelector("[data-sw-back]")?.addEventListener("click", () => { put(null); toast(L("กลับเป็นเมนูในแผนแล้ว", "Back to the plan's meal")); });
      b.querySelector("[data-sw-save]").addEventListener("click", () => { keep();
        if (pick === "own") { if (!own.name) { toast(L("ใส่ชื่อเมนูก่อน", "Name it first")); b.querySelector("#sw-n")?.focus(); return; } if (teen()) { own.k = orig.k; own.p = orig.p; }   // no numbers asked under 18: the meal keeps the plan's own
          put({ name: own.name, k: Math.max(0, Math.round(+own.k || 0)), p: Math.max(0, Math.round(+own.p || 0)), items: [own.name] }); }
        else if (/^i\d$/.test(pick)) { const x = ideas[+pick.slice(1)]; put({ name: x.key, k: x.k, p: x.p, items: [x.key] }); }
        else put(pick);
        toast("✓ " + L("เปลี่ยนเมนูวันนี้แล้ว", "Swapped for today")); });
    });
    draw();
  }
  window.openSwap = openSwap;
  try { if (document.getElementById("nourish")) renderNourish(); } catch (e) {}
})();
