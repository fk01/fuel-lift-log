// ux-round6.js — the Stats tab is gone (mock tab 54). Its useful parts live in More ("ข้อมูลของฉัน"):
// workout history (view/edit), body weight, 1RM calculator, badges. #v-stats stays in the DOM and is
// only reached from More (or the post-save "history" jumps), shown filtered via body[data-sv].
(() => {
  const B = document.body, more = document.getElementById("v-more"), stats = document.getElementById("v-stats");
  if (!more || !stats || typeof show !== "function") return;
  const ico = p => '<span class="mi"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg></span>";
  const row = (attr, p, key, sub) => '<button class="menu-row" ' + attr + ">" + ico(p) + '<span class="mt"><b data-i="' + key + '">' + key + "</b>" + (sub ? '<small data-i="' + sub + '">' + sub + "</small>" : "") + '</span><span class="mc">›</span></button>';
  const grp = document.createElement("div"); grp.className = "grp-h"; grp.setAttribute("data-i", "ข้อมูลของฉัน"); grp.textContent = "ข้อมูลของฉัน";
  const menu = document.createElement("section"); menu.className = "menu"; menu.id = "sv-menu";
  const tools = [...stats.querySelectorAll(".stats-tools .menu-row")].map(r => '<button class="menu-row" data-act="' + r.dataset.act + '">' + r.innerHTML + "</button>").join("");
  menu.innerHTML = row('data-sv-go="hist"', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', "ประวัติการฝึก", "ดูและแก้ย้อนหลัง")
    + row('data-sv-go="body"', '<path d="M12 3v18M5 8h14M7 21l5-5 5 5"/>', "น้ำหนักตัว", "น้ำหนัก ไขมัน") + tools;
  const anchor = [...more.querySelectorAll(".grp-h")].find(g => (g.dataset.i || g.textContent.trim()) === "การกิน");
  (anchor ? anchor : more.lastElementChild).before(grp, menu);
  const back = document.createElement("div"); back.className = "sv-back";
  back.innerHTML = '<button type="button" id="sv-back" aria-label="กลับ">‹ <span data-i="เพิ่มเติม">เพิ่มเติม</span></button><b id="sv-title"></b>';
  stats.prepend(back);
  const title = k => document.getElementById("sv-title").textContent = t(k === "hist" ? "ประวัติการฝึก" : "น้ำหนักตัว");
  Object.assign(EN, { "ข้อมูลของฉัน": "My data", "ประวัติการฝึก": "Workout history", "ดูและแก้ย้อนหลัง": "View and edit past sessions", "น้ำหนัก ไขมัน": "Weight, body fat", "กลับ": "Back" });
  document.getElementById("sv-back").setAttribute("aria-label", t("กลับ"));
  applyStatic();   // rows above were added after the first translation pass: translate them now (renderAll re-applies on language switch)
  const _show = show;
  show = function (v) {
    if (v === "body") B.dataset.sv = "body"; else if (v === "stats") { if (!B.dataset.sv) B.dataset.sv = "hist"; } else delete B.dataset.sv;
    if (B.dataset.sv === "hist" && typeof histMode !== "undefined") histMode = "list";   // chart mode is gone: never land on a hidden list
    const r = _show.apply(this, arguments);
    if (B.dataset.sv) { title(B.dataset.sv); const h = document.getElementById("h1"); if (h) h.textContent = t("เพิ่มเติม"); const m = document.getElementById("tab-more"); if (m) document.querySelectorAll(".tabbar .tab").forEach(b => b.setAttribute("aria-selected", b === m ? "true" : "false")); }
    return r;
  };
  menu.addEventListener("click", e => {
    const b = e.target.closest("[data-sv-go]"); if (!b) return;
    const k = b.dataset.svGo; B.dataset.sv = k; location.hash = "stats"; show(k === "body" ? "body" : "stats");
    if (k === "hist") { const c = document.querySelector('#hist-mode [data-m="list"]'); if (c) c.click(); }
  });
  document.getElementById("sv-back").addEventListener("click", () => { location.hash = "more"; show("more"); });
  // reload / deep link on #stats or #body: app.js already rendered it before this wrapper existed
  if (typeof curView !== "undefined" && curView === "stats") show(location.hash === "#body" ? "body" : "stats");
})();
