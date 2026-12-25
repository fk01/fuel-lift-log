// admin.js — the owner's page: where new people stop, their data (see and correct), feature switches.
// Stands alone: shares nothing with the app's scripts, so it also opens when the app itself is broken.
// Everything people typed goes in as text (h() never takes HTML). The server checks who is asking on every call (src/routes/admin.js).
(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s), view = $("#view");
const PATH = { next: "m9 5 7 7-7 7", x: "M6 6l12 12M18 6 6 18", undo: "M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-3" };
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "cls") e.className = v; else if (k === "value") e.value = v; else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c);
  return e;
}
function icon(name) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", PATH[name]); s.append(p); return s; }
const r2 = (v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v);   // shown short (a weight typed in lb is 58.0598… kg); the stored value stays exact until it is changed
const num = (n) => h("span", { cls: "num" }, (+n || 0).toLocaleString("en-US"));
const day = (ms) => new Date(ms).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" });
const dayOf = (s) => day(Date.parse(s + "T12:00:00+07:00"));
let toastT; function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }

/* ---- server ---- */
const SAY = { network: "ต่อเน็ตไม่ได้ เช็กเน็ตแล้วลองใหม่", 401: "ออกจากระบบไปแล้ว กลับแอปแล้วเข้าใหม่", 403: "หน้านี้เปิดได้เฉพาะเจ้าของแอป", 409: "ข้อมูลนี้เพิ่งเปลี่ยนไป โหลดค่าล่าสุดให้แล้ว ลองแก้ใหม่", 429: "กดถี่ไป รอ 1 นาทีแล้วลองใหม่" };
async function api(path, body) {
  let r; try { r = await fetch("/api/admin/" + path, body === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }
  catch (e) { throw Object.assign(new Error(SAY.network), { code: 0 }); }
  if (!r.ok) throw Object.assign(new Error(SAY[r.status] || "ทำไม่สำเร็จ ลองใหม่อีกครั้ง"), { code: r.status });
  return r.json();
}

/* ---- where new people stop ---- */
const STEPS = ["สมัคร", "ตั้งแผนเสร็จ", "กดเริ่มเล่น", "บันทึกเซ็ตแรก", "เล่นจบครั้งแรก"];
const NOTYET = ["ยังไม่ตั้งแผน", "ยังไม่กดเริ่มเล่น", "ยังไม่บันทึกเซ็ต", "ยังไม่เล่นจบ"];
const STOP = ["สมัครแล้วยังไม่ตั้งแผน", "ตั้งแผนแล้วยังไม่กดเริ่มเล่น", "กดเริ่มเล่นแล้วยังไม่บันทึกเซ็ต", "บันทึกเซ็ตแล้วยังไม่เล่นจบ"];
const DAY = 864e5, FRESH = 3 * DAY;
let D = null, days = 0, stopAt = null, q = "", P = null, open = null;
const isNew = (p) => p.login && !p.owner, fresh = (p) => D.now - p.created < FRESH;
const pool = () => D.people.filter((p) => isNew(p) && (!days || D.now - p.created < days * DAY));
const stopped = (list, i) => list.filter((p) => p.step === i && !fresh(p));
function overview() {
  const list = pool(), stops = NOTYET.map((_, i) => stopped(list, i).length), max = Math.max(...stops), most = max ? stops.lastIndexOf(max) : -1;
  const seg = h("div", { cls: "seg", role: "group", "aria-label": "ช่วงเวลา" }, [[0, "ทั้งหมด"], [30, "สมัครใน 30 วัน"]].map(([d, l]) => h("button", { type: "button", cls: "chip", "aria-pressed": String(days === d), onclick: () => { days = d; draw(); } }, l)));
  if (!list.length) return h("section", { cls: "stack" }, h("h2", null, "คนใหม่หยุดตรงไหน"), seg, h("p", { cls: "mut" }, days ? "ไม่มีคนสมัครใน 30 วันนี้ กด ทั้งหมด เพื่อดูคนก่อนหน้า" : "ยังไม่มีคนสมัคร พอมีคนสมัคร จะเห็นที่นี่ว่าไปถึงขั้นไหน"));
  const back = list.filter((p) => p.back !== null), came = back.filter((p) => p.back).length, young = list.filter(fresh).length;
  return h("section", { cls: "stack" },
    h("div", { cls: "g8" }, h("h2", null, most < 0 ? "คนใหม่ไม่ได้หยุดที่ขั้นไหน" : `${max} คน${STOP[most]}`),
      h("p", { cls: "mut sm" }, (most < 0 ? "" : "จุดที่คนใหม่หยุดมากที่สุด ") + "ไม่นับบัญชีของคุณ คนที่กดเริ่มแล้วยกเลิกทันที แอปไม่ได้จดไว้ เลยนับเป็นยังไม่กดเริ่ม")), seg,
    h("ol", { cls: "fun" }, STEPS.map((name, i) => {
      const n = list.filter((p) => p.step >= i).length, st = stops[i] || 0, bar = h("i"); bar.style.width = Math.round(n / list.length * 100) + "%";
      const kids = [h("b", null, name), h("span", { cls: "num", "data-layout-ignore": true }, String(n), h("small", null, " คน")), h("span", { cls: "bar" }, bar), st ? h("span", { cls: "st" }, `${NOTYET[i]} ${st} คน`, icon("next")) : null];
      return h("li", null, st ? h("button", { type: "button", cls: "step" + (i === most ? " most" : ""), onclick: () => { stopAt = i; q = ""; location.hash = "people"; } }, kids) : h("div", { cls: "step" }, kids));
    })),
    h("div", { cls: "g8" }, h("h3", null, "กลับมาอีกหลังวันที่ 3"), h("p", null, back.length ? `${came} จาก ${back.length} คน` : "ยังบอกไม่ได้ ทุกคนเพิ่งสมัครไม่ถึง 3 วัน"),
      young ? h("p", { cls: "mut sm" }, `อีก ${young} คนเพิ่งสมัครไม่ถึง 3 วัน ยังไม่นับว่าหยุด`) : null));
}

/* ---- people ---- */
const where = (p) => !p.login ? "บัญชีนี้ไม่มีทางเข้าสู่ระบบ" : p.step >= 4 ? "เล่นจบแล้ว" : NOTYET[p.step];
function people() {
  const list = h("div", { cls: "list" }), box = h("div", { cls: "g8" }), fill = () => {
    const s = q.trim().toLowerCase(), L = (stopAt === null ? D.people : stopped(pool(), stopAt)).filter((p) => !s || (p.name + " " + p.email).toLowerCase().includes(s));
    list.replaceChildren(...L.map((p) => h("a", { cls: "row", href: "#p-" + p.id }, h("span", null, h("b", null, p.name || p.email || "ไม่มีชื่อ", p.owner ? h("span", { cls: "tag" }, "คุณ") : null), h("small", null, p.email), h("small", null, `${where(p)} · เห็นล่าสุด ${day(p.seen)}`)), icon("next"))));
    box.replaceChildren(h("p", { cls: "mut sm", role: "status" }, `${L.length} คน`), L.length ? list : h("p", { cls: "mut" }, "ไม่พบคนที่ค้นหา ลองพิมพ์สั้นลง หรือค้นด้วยอีเมล"));
  };
  fill();
  return h("section", { cls: "stack" }, h("h2", null, stopAt === null ? "ทุกคนในแอป" : `คนที่${STOP[stopAt]}`),
    stopAt === null ? null : h("div", { cls: "seg" }, h("button", { type: "button", cls: "chip", onclick: () => { stopAt = null; draw(); } }, "ดูทุกคน", icon("x"))),
    h("div", null, h("label", { for: "q" }, "ค้นหาชื่อหรืออีเมล"), h("input", { id: "q", type: "search", autocomplete: "off", value: q, oninput: (e) => { q = e.target.value; fill(); } })), box);
}

/* ---- one person ---- */
// a field: what it changes (doc + path), the value it had when loaded, and what it may be
let fid = 0;
const F = (label, at, val, o = {}) => ({ label, at, val, min: 0, max: 1000, ...o });
function input(f, small) {
  const id = "f" + (++fid), shown = f.val == null ? "" : String(r2(f.val)), i = h("input", { id, type: "text", autocomplete: "off", inputmode: f.text ? null : "decimal", value: shown, maxlength: f.text ? 60 : 7, "aria-label": small ? f.label : null });
  if (f.text) i.removeAttribute("inputmode");
  f.get = () => { const s = i.value.trim(), v = s.replace(",", "."); if (f.text) return s ? { v: s } : { bad: "ใส่ชื่อก่อน" }; if (s && s === shown) return { v: f.val }; if (!/^\d+(\.\d+)?$/.test(v) || +v < f.min || +v > f.max || (f.int && +v % 1)) return { bad: `${f.label} ใส่ตัวเลข ${f.min.toLocaleString("en-US")} ถึง ${f.max.toLocaleString("en-US")}${f.int ? " ไม่มีจุดทศนิยม" : ""}` }; return { v: +v }; };
  f.el = i; return small ? i : h("div", null, h("label", { for: id }, f.label), i);
}
function editor(what, fields, body, note) {
  const err = h("p", { cls: "err", role: "alert", hidden: true }), go = h("button", { type: "submit", cls: "btn pri", disabled: true }, "บันทึก");
  const diff = () => fields.map((f) => ({ f, r: f.get() })).filter(({ f, r }) => r.bad ? f.el.value.trim() !== String(f.val ?? "") : r.v !== f.val);
  const form = h("form", { cls: "ed", novalidate: true, oninput: () => { go.disabled = !diff().length; err.hidden = true; fields.forEach((f) => f.el.removeAttribute("aria-invalid")); }, onsubmit: async (e) => {
    e.preventDefault(); const D2 = diff(), bad = D2.find((x) => x.r.bad); if (!D2.length) return;
    if (bad) { err.textContent = bad.r.bad; err.hidden = false; bad.f.el.setAttribute("aria-invalid", "true"); bad.f.el.focus(); return; }
    go.disabled = true; go.textContent = "กำลังบันทึก"; const id = P.id;   // somebody else may be on screen by the time the answer comes
    const again = async () => { if (at() === "p-" + id) { open = null; await person(id); } };
    try { await api("edit", { uid: P.id, what, doc: fields[0].at.doc, changes: D2.map(({ f, r }) => ({ path: f.at.path, from: f.val ?? null, to: r.v })) }); await again().catch((x) => fail(x, reload)); toast("บันทึกแล้ว เครื่องของเขาจะได้ค่าใหม่ตอนเปิดแอปครั้งหน้า"); }
    catch (x) { if (x.code === 409) { await again().catch(() => {}); toast(x.message); return; } if (!form.isConnected) { toast(`ยังไม่ได้บันทึก: ${x.message}`); return; } err.textContent = x.message; err.hidden = false; go.disabled = false; go.textContent = "บันทึก"; }
  } }, body, note ? h("p", { cls: "mut sm" }, note) : null, err, h("div", { cls: "act" }, go));
  return form;
}
function fold(key, title, sub, make) {
  const on = open === key, b = h("button", { type: "button", cls: "row", "aria-expanded": String(on), onclick: () => { open = on ? null : key; draw(); const n = document.querySelector(`[data-k="${CSS.escape(key)}"]`); if (n) n.focus({ preventScroll: true }); }, "data-k": key }, h("span", null, h("b", null, title), h("small", null, sub)), icon("next"));
  return [b, on ? make() : null];
}
const group = (title, rows, none, more) => h("section", { cls: "g8" }, h("h3", null, title), rows.length ? h("div", { cls: "list" }, rows) : h("p", { cls: "mut" }, none), more ? h("p", { cls: "mut sm" }, `แสดง ${rows.length} รายการล่าสุด`) : null);
const doc = (d, ...path) => ({ doc: d, path });
function personView() {
  const p = P, info = D.people.find((x) => x.id === p.id) || p;
  const about = [fold("name", p.name || "ไม่มีชื่อ", "ชื่อที่แสดงในแอป", () => { const f = F("ชื่อ", doc("name", "name"), p.name, { text: 1 }); return editor("ชื่อ", [f], input(f)); })];
  if (p.targets) about.push(fold("tg", `${(+p.targets.k || 0).toLocaleString("en-US")} kcal · โปรตีน ${r2(p.targets.p)} g`, "เป้าต่อวัน", () => { const a = F("พลังงาน kcal", doc("settings", "mealplan", "k"), p.targets.k, { min: p.targets.min || 0, max: 10000, int: 1 }), b = F("โปรตีน g", doc("settings", "mealplan", "p"), p.targets.p, { max: 1000, int: 1 }); return editor("เป้าต่อวัน", [a, b], h("div", { cls: "two" }, input(a), input(b)), "เปลี่ยนเฉพาะเป้ารวม ตัวเลขของแต่ละมื้อเท่าเดิม"); }));
  const wo = p.workouts.map((w) => fold(w.id, dayOf(w.date), `${w.name} · ${w.ex.reduce((a, e) => a + e.sets.length, 0)} เซ็ต`, () => {
    const fs = [], body = w.ex.map((e) => h("div", { cls: "g8" }, h("h3", null, e.n), h("div", { cls: "sets" }, h("span", { cls: "n" }, "เซ็ต"), h("span", { cls: "lab" }, "kg"), h("span", { cls: "lab" }, "ครั้ง"),
      e.sets.map((s, i) => { const a = F(`${e.n} เซ็ต ${i + 1} kg`, doc(w.id, "ex", e.id, i, "kg"), s.kg, { max: 1000 }), b = F(`${e.n} เซ็ต ${i + 1} ครั้ง`, doc(w.id, "ex", e.id, i, "reps"), s.reps, { max: 999, int: 1 }); fs.push(a, b); return [h("span", { cls: "n num" }, String(i + 1)), input(a, 1), input(b, 1)]; }))));
    return editor(`Workout ${dayOf(w.date)}`, fs, body); }));
  const body = p.body.map((b) => fold("b-" + b.d, `${r2(b.kg)} kg`, dayOf(b.d), () => { const f = F("น้ำหนักตัว kg", doc("body", "list", b.d, "kg"), b.kg, { min: 20, max: 400 }); return editor(`น้ำหนักตัว ${dayOf(b.d)}`, [f], input(f)); }));
  const food = p.food.map((d) => fold(d.id, dayOf(d.date), `ติ๊กแล้ว ${d.meals.filter((m) => m.done).length} มื้อ · จดเพิ่ม ${d.log.length} รายการ`, () => {
    const fs = [], ticks = d.meals.map((m) => { const f = { label: m.name, at: doc(d.id, "done", m.id), val: m.done }; let v = m.done; const b = h("button", { type: "button", cls: "ck", role: "switch", "aria-checked": String(v), onclick: () => { v = !v; b.setAttribute("aria-checked", String(v)); b.dispatchEvent(new Event("input", { bubbles: true })); } }, `${m.name} กินแล้ว`, h("span", { cls: "sw" })); f.get = () => ({ v }); f.el = b; fs.push(f); return b; });
    const logs = d.log.map((x) => { const a = F("kcal", doc(d.id, "log", x.id, "k"), x.k, { max: 10000 }), b = F("โปรตีน g", doc(d.id, "log", x.id, "p"), x.p, { max: 1000 }); fs.push(a, b); return h("div", { cls: "g8" }, h("h3", null, x.n), h("div", { cls: "two" }, input(a), input(b))); });
    return editor(`อาหาร ${dayOf(d.date)}`, fs, [h("div", null, ticks), logs]); }));
  const show = (v) => v === true ? "กินแล้ว" : v === false ? "ยังไม่กิน" : v == null || v === "" ? "ว่าง" : String(r2(v));
  const edits = p.edits.map((e) => h("div", { cls: "row" }, h("span", null, h("b", null, e.what), h("small", null, e.changes.map((c) => `${show(c.from)} เป็น ${show(c.to)}`).join(", ")), h("small", null, `${day(e.at)} · ${e.undone ? "ย้อนกลับแล้ว" : e.live ? "ยังใช้ค่านี้อยู่" : "เขาแก้เองหลังจากนั้น"}`)),
    e.live && !e.undone ? h("button", { type: "button", cls: "btn sm", "data-undo": e.id, onclick: async (ev) => { const b = ev.currentTarget; b.disabled = true; try { await api("undo", { id: e.id }); await person(p.id); toast("ย้อนกลับเป็นค่าเดิมแล้ว"); } catch (x) { if (x.code === 409) await person(p.id).catch(() => {}); else b.disabled = false; toast(x.message); } } }, "ย้อนกลับ") : null));
  return h("section", { cls: "stack" }, h("div", null, h("a", { cls: "back", href: "#people" }, (() => { const s = icon("next"); s.style.transform = "scaleX(-1)"; return s; })(), "คน"), h("h2", null, p.name || p.email || "ไม่มีชื่อ"), h("p", { cls: "mut" }, p.email), h("p", { cls: "mut sm" }, `สมัคร ${day(info.created)} · เห็นล่าสุด ${day(info.seen)}`), h("p", { cls: "sm" }, where(info))),
    group("ข้อมูลหลัก", about, ""), group("Workout ที่เล่นจบ", wo, "ยังไม่มี", p.more.workouts), group("น้ำหนักตัว", body, "ยังไม่ได้จด", p.more.body), group("อาหาร", food, "ยังไม่ได้จด", p.more.food),
    edits.length ? group("ที่คุณแก้ไป", edits, "") : null);
}
async function person(id) { const p = await api("person", { uid: id }); if (at() !== "p-" + id) return; P = p; const x = D.people.find((q) => q.id === id); if (x) x.name = p.name; draw(); }   // an answer that comes after somebody else was opened is dropped

/* ---- switches ---- */
let asking = null;
function switches() {
  const set = async (s, on) => { asking = null; try { D.switches = (await api("switch", { key: s.key, on })).switches; toast(on ? "เปิดแล้ว" : "ปิดแล้ว มีผลกับทุกคนภายใน 5 นาที"); } catch (x) { toast(x.message); } draw(); focus(s.key); };
  const focus = (k) => { const b = $(`[data-sw="${k}"]`); if (b) b.focus({ preventScroll: true }); };
  return h("section", { cls: "stack" }, h("div", { cls: "g8" }, h("h2", null, "เปิดปิดฟีเจอร์"), h("p", { cls: "mut sm" }, "มีผลกับทุกคนในแอป ฟีเจอร์ใหม่จะมาอยู่ที่นี่ และเริ่มจากปิดไว้ก่อน")),
    h("div", { cls: "list" }, D.switches.map((s) => { const { name: n, about: sub, off } = s;
      return [h("button", { type: "button", role: "switch", "aria-checked": String(s.on), cls: "row" + (s.on ? "" : " off"), "data-sw": s.key, onclick: () => { if (s.on) { asking = asking === s.key ? null : s.key; draw(); focus(s.key); } else set(s, true); } }, h("span", null, h("b", null, n, " "), h("small", null, sub, s.at ? ` · เปลี่ยนล่าสุด ${day(s.at)}` : "")), h("span", { cls: "sw" })),
        asking === s.key ? h("div", { cls: "ask", role: "group", "aria-label": "ยืนยันปิด" }, h("p", null, off), h("div", { cls: "act" }, h("button", { type: "button", cls: "btn", onclick: () => { asking = null; draw(); focus(s.key); } }, "ยังไม่ปิด"), h("button", { type: "button", cls: "btn pri", "data-off": s.key, onclick: () => set(s, false) }, "ปิดเลย"))) : null]; })));
}

/* ---- pages ---- */
const at = () => location.hash.slice(1) || "overview";
function fail(e, again) { $(".tabs").hidden = e.code === 401 || e.code === 403; view.replaceChildren(h("section", { cls: "stack" }, h("h2", null, e.message), e.code === 401 || e.code === 403 ? h("a", { cls: "btn pri", href: "/" }, "กลับแอป") : h("button", { type: "button", cls: "btn pri", onclick: again }, "ลองใหม่"))); }
function draw() {
  const v = at(), tab = v.startsWith("p-") ? "people" : v;
  document.querySelectorAll(".tabs a").forEach((a) => { if (a.getAttribute("href") === "#" + tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (!D) return;
  const y = scrollY; view.replaceChildren(v.startsWith("p-") ? (P && P.id === v.slice(2) ? personView() : h("p", { cls: "mut", role: "status" }, "กำลังโหลด")) : v === "people" ? people() : v === "switches" ? switches() : overview()); scrollTo(0, y);
}
let stripOn = false; const strip = (on) => { if (on && !stripOn) { stripOn = true; document.head.append(h("script", { src: "/js/test-strip.js?v=1" })); } };
try { strip(localStorage.getItem("testSite") === "1"); } catch (e) {}   // the app remembers it, so the strip is there also when the server cannot be reached
async function go(first) {
  const v = at(); asking = null;
  if (!first) scrollTo(0, 0);
  try { if (!D) { D = await api("overview"); strip(D.testSite); }
    if (v.startsWith("p-")) { P = null; open = null; draw(); await person(v.slice(2)); return; }
    draw(); } catch (e) { if (at() === v || (!location.hash && v === "overview")) fail(e, () => go()); }
}
function reload() { go(); }
addEventListener("hashchange", () => { if (at() === "overview") stopAt = null; go(); });
// the tab "คน" always means everybody; the list of one step is reached from the overview
document.querySelector('.tabs a[href="#people"]').addEventListener("click", () => { stopAt = null; if (at() === "people") draw(); });
go(true);
})();
