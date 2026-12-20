/* share-ui.js — share sheet + run card, option A (user choice):
   a plain dark background (or the chosen photo), big distance bottom-left, pace · time under it,
   white WEIGHTGRAM wordmark. Formats as labels: Story 9:16 · Square · Transparent. Bar: Close | ↓ Save image.
   Loads after run.js and share-card.js; replaces drawRun() and drawCard() (workout card, mock tab 82 design 4 receipt) and wraps shareRun2()/openShare(). */
(() => {
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const sans = '"IBM Plex Sans Thai",system-ui,sans-serif', mono = '"IBM Plex Mono",ui-monospace,monospace';
  // no character art on the cards (user, review round 3: "เอาภาพออกเลย") — plain dark background

  // fmt: "story" 1080×1920 · "square" 1080×1080 · "clear" (transparent PNG, 1080×1920)
  window.drawRun = async function (d, clear, fmt) {
    try { await document.fonts.ready; } catch (e) {}
    fmt = clear ? "clear" : (fmt || "story");
    const W = 1080, H = fmt === "square" ? 1080 : 1920, P = 84;
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    if (fmt !== "clear") {
      x.fillStyle = "#121418"; x.fillRect(0, 0, W, H);
      if (runPhoto) {                                   // the user's own photo, greyscaled like before
        const im = runPhoto, sc = Math.max(W / im.width, H / im.height), w = im.width * sc, hh = im.height * sc;
        x.drawImage(im, (W - w) / 2, (H - hh) / 2, w, hh);
        const px = x.getImageData(0, 0, W, H), q = px.data;
        for (let i = 0; i < q.length; i += 4) { let v = q[i] * .3 + q[i + 1] * .59 + q[i + 2] * .11; v = Math.max(0, Math.min(255, (v - 128) * 1.1 + 128)) * .8; q[i] = q[i + 1] = q[i + 2] = v; }
        x.putImageData(px, 0, 0);
      }
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.38, "rgba(0,0,0,.05)"); g.addColorStop(1, "rgba(0,0,0,.86)");
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    }
    x.textAlign = "left"; x.fillStyle = "#fff"; x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = fmt === "clear" ? 16 : 0;
    const k = typeof runProgK === "function" ? runProgK() : null, name = (k && PROGS[k] && PROGS[k].name) || L("วิ่ง", "Run");
    const date = new Date(DAY + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short", year: "numeric" });
    let y = H - P - 40;                                   // build bottom-up
    x.font = `800 italic 40px ${sans}`; x.fillText("WEIGHTGRAM", P, y);
    y -= 92;
    const col = (lab, val, cx) => { x.fillStyle = "rgba(255,255,255,.65)"; x.font = `500 28px ${sans}`; x.fillText(lab.toUpperCase(), cx, y - 52); x.fillStyle = "#fff"; x.font = `700 52px ${mono}`; x.fillText(val, cx, y); };
    col(L("เพซ", "Pace"), `${fmtPace(d.sec / d.km)}/km`, P);
    col(L("เวลา", "Time"), fmtDur(d.sec), P + 380);
    y -= 120;
    x.fillStyle = "#fff"; x.font = `700 170px ${mono}`; const km = (+d.km).toFixed(2); x.fillText(km, P, y);
    const kw = x.measureText(km).width; x.font = `600 56px ${mono}`; x.fillText("km", P + kw + 18, y);
    y -= 190;
    x.fillStyle = "rgba(255,255,255,.7)"; x.font = `500 32px ${sans}`; x.fillText(`${name.toUpperCase()} · ${date.toUpperCase()}`, P, y);
    const jpg = runPhoto && fmt !== "clear";
    return new Promise((r, no) => c.toBlob(b => b ? r(b) : no(new Error("toBlob")), jpg ? "image/jpeg" : "image/png", .9));
  };

  /* ---- workout card (user choice: mock tab 82 design 4 "receipt"; replaced design 5 bars): the session printed as a till receipt —
     cream paper with a torn bottom edge on the dark card; WEIGHTGRAM, program, date · time; per exercise its name + volume and
     one line per set "  1  14 kg × 9" with the rest-pause rounds right-aligned ("RP 5+3+1"; rounds at their own weights
     "RP 10×5+12×5+14×5", on their own line(s) when they do not fit); then SETS · EXERCISES · TOTAL, a barcode and a thank-you.
     Fonts only in weights we ship (Plex Mono 400/500, Plex Sans 400/500/700): a missing weight is faked by iOS and smears.
     Paper is centred inside the Story safe area; the list shrinks to 58%, then "+n more". ---- */
  window.drawCard = async function (l) {
    const rm = `"IBM Plex Mono","IBM Plex Sans Thai",ui-monospace,monospace`;   // Thai words (program, date, labels) fall back to Plex Sans Thai, not a system font
    try { await Promise.all([`700 44px ${sans}`, `500 28px ${rm}`, `400 28px ${rm}`, `500 28px ${sans}`, `400 28px ${sans}`].map(f => document.fonts.load(f, "Aก1"))); await document.fonts.ready; } catch (e) {}   // load the faces the card uses even if the screen never showed them
    const W = 1080, H = 1920, TOP = 210, BOT = H - 210, PW = 960, PX = (W - PW) / 2, IN = 56, TW = PW - IN * 2;
    const INK = "#1b1b1b", DIM = "#6b665c", RP = "#8a5f00", PAPER = "#f3efe6";
    const ids = Object.keys(l.ex || {}).filter(id => (l.ex[id] || []).length);
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    x.fillStyle = "#0b0c0e"; x.fillRect(0, 0, W, H);
    const sets = Object.values(l.ex || {}).flat().length, vol = Math.round(volOf(l)), dur = +l.dur > 0 ? fmtDur(+l.dur) : null;
    const num = (v, u) => (+v || 0) > 0 ? String(+(+toDisp(+v, u) || 0).toFixed(1)) : "BW", unit = u => (u === "lb" ? "lb" : "kg");
    const row = (q, i, u) => {   // { n: set number, left: "14 kg × 9", rp: "RP 5+3+1" or "" }
      const kg = v => { const n = num(v, u); return n === "BW" ? "BW" : `${n} ${unit(u)}`; };
      let left = `${kg(q.kg)} × ${q.reps ?? ""}`, rp = "";
      if (miniKgOk(q)) { const w = q.miniKg.map(Number), lo = Math.min(...w), hi = Math.max(...w);
        if (lo === hi) rp = q.mini.join("+"); else { left = `${num(lo, u)}–${num(hi, u)} ${unit(u)} × ${q.reps}`; rp = q.mini.map((r, k) => num(w[k], u) + "×" + r).join("+"); } }   // weights change → range in the line, every round on the right
      else if (Array.isArray(q.mini) && q.mini.length > 1 && q.mini.reduce((p, v) => p + (+v || 0), 0) === +q.reps) rp = q.mini.join("+");   // rounds only when they add up to the total
      return { n: String(i + 1), left, rp: rp ? "RP " + rp : "" };
    };
    const items = ids.map(id => { const u = uOf(id), s = l.ex[id]; return { n: exName(id, l), v: s.reduce((a, q) => a + setVol(q), 0), rows: s.map((q, i) => row(q, i, u)) }; });
    // a long session: identical sets in a row share one line "1–3  80 kg × 5", like a receipt's quantity, so every exercise still fits
    const grouped = items.map(it => ({ ...it, rows: it.rows.reduce((o, r) => { const p = o[o.length - 1]; if (p && p.left === r.left && p.rp === r.rp) { p.n = p.n.split("–")[0] + "–" + r.n; return o; } o.push({ ...r }); return o; }, []) }));
    let wide = false; const useList = ls => { wide = ls === grouped && grouped.some(it => it.rows.some(r => r.n.includes("–"))); return ls; };
    const lh = s => Math.round(40 * s), nameH = s => Math.round(50 * s), gap = s => Math.round(18 * s), numW = s => Math.round((wide ? 140 : 90) * s);   // grouped labels "  10–12" need a wider number column
    const rowFont = s => { x.font = `500 ${Math.round(28 * s)}px ${rm}`; }, rpFont = s => { x.font = `500 ${Math.round(24 * s)}px ${rm}`; };
    // rounds sit beside the set when they fit; else on their own line(s) under it, broken after a "+"
    const rpLines = (r, s) => { if (!r.rp) return []; rowFont(s); const lw = numW(s) + x.measureText(r.left).width; rpFont(s);
      if (lw + 24 + x.measureText(r.rp).width <= TW) return [];
      const max = TW - numW(s), out = [""]; for (const part of r.rp.split("+").map((q, i, a) => (i < a.length - 1 ? q + "+" : q))) { const cur = out[out.length - 1]; if (cur && x.measureText(cur + part).width > max) out.push(part); else out[out.length - 1] = cur + part; } return out; };
    const rowsH = (it, s) => it.rows.reduce((a, r) => a + lh(s) + rpLines(r, s).length * Math.round(lh(s) * .85), 0);
    const HEAD = 260, FOOT = 430, listH = (ls, s, n) => ls.slice(0, n).reduce((a, it) => a + nameH(s) + rowsH(it, s) + gap(s), 0) + (n < ls.length ? Math.round(44 * s) : 0);
    const room = BOT - TOP - HEAD - FOOT - 60; let pick = null;
    for (const [ls, sc] of [[items, [1.2, 1.1, 1, .9, .8, .72]], [grouped, [1.2, 1.1, 1, .9, .8, .72, .64, .58]]]) {
      useList(ls); for (const s of sc) if (listH(ls, s, ls.length) <= room) { pick = { ls, s, n: ls.length }; break; }
      if (pick) break; }
    if (!pick) { useList(grouped); const s = .58; let n = grouped.length; while (n > 1 && listH(grouped, s, n) > room) n--; pick = { ls: grouped, s, n }; }
    useList(pick.ls); const { ls: list, s, n } = pick, PH = HEAD + listH(list, s, n) + FOOT, PY = TOP + Math.max(0, Math.round((BOT - TOP - PH) / 2));
    // paper with a torn bottom edge
    x.fillStyle = PAPER; x.beginPath(); x.moveTo(PX, PY); x.lineTo(PX + PW, PY); x.lineTo(PX + PW, PY + PH);
    for (let i = PW; i >= 0; i -= 40) x.lineTo(PX + i, PY + PH + ((i / 40) % 2 ? 18 : 0));
    x.closePath(); x.fill();
    const dash = y => { x.fillStyle = DIM; x.font = `400 28px ${rm}`; x.textAlign = "left"; x.fillText("- ".repeat(Math.floor((TW + x.measureText(" ").width) / x.measureText("- ").width)).trimEnd(), PX + IN, y); };
    const date = new Date(l.date + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short", year: "numeric" });
    let y = PY + 90; x.textAlign = "center"; x.fillStyle = INK; x.font = `700 italic 52px ${sans}`; x.fillText("WEIGHTGRAM", W / 2, y);
    y += 56; x.font = `500 28px ${rm}`; x.fillStyle = DIM; x.fillText(String(progName(l.prog) || l.prog || "").toUpperCase(), W / 2, y, TW);
    y += 42; x.fillText(date.toUpperCase() + (dur ? "  ·  " + dur : ""), W / 2, y, TW);
    y += 48; dash(y); y += 10;
    for (const it of list.slice(0, n)) {
      y += nameH(s) - 6; const vt = Math.round(it.v).toLocaleString() + " kg";
      x.textAlign = "right"; x.fillStyle = DIM; x.font = `500 ${Math.round(26 * s)}px ${rm}`; const vw = x.measureText(vt).width; x.fillText(vt, PX + PW - IN, y);
      x.textAlign = "left"; x.fillStyle = INK; x.font = `700 ${Math.round(32 * s)}px ${sans}`;
      const room2 = TW - vw - Math.round(24 * s); let nm = it.n.toUpperCase();
      if (x.measureText(nm).width > room2) {   // cut whole graphemes so a Thai vowel/tone mark never loses its consonant
        const g = typeof Intl !== "undefined" && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(nm)].map(q => q.segment) : Array.from(nm);
        while (g.length > 1 && x.measureText(g.join("") + "…").width > room2) g.pop(); nm = g.join("").trimEnd() + "…"; }
      x.fillText(nm, PX + IN, y); y += 6;
      for (const r of it.rows) {
        const own = rpLines(r, s); y += lh(s); rowFont(s); x.textAlign = "left";
        x.fillStyle = DIM; x.fillText(`  ${r.n}`, PX + IN, y); x.fillStyle = INK; x.fillText(r.left, PX + IN + numW(s), y, TW - numW(s));
        if (r.rp) { rpFont(s); x.textAlign = "right"; x.fillStyle = RP;
          if (!own.length) x.fillText(r.rp, PX + PW - IN, y, TW - numW(s)); else for (const t of own) { y += Math.round(lh(s) * .85); x.fillText(t, PX + PW - IN, y, TW - numW(s)); }
          x.textAlign = "left"; }
      }
      y += gap(s);
    }
    if (n < items.length) { y += Math.round(36 * s); x.fillStyle = DIM; x.font = `500 ${Math.round(28 * s)}px ${rm}`; x.textAlign = "left"; x.fillText(`+${items.length - n} ${L("ท่า", "more")}`, PX + IN, y); }
    y += 24; dash(y); y += 56;
    const tot = (a, b, big) => { x.textAlign = "left"; x.fillStyle = INK; x.font = big ? `700 44px ${sans}` : `500 30px ${rm}`; x.fillText(a, PX + IN, y); x.textAlign = "right"; x.fillText(b, PX + PW - IN, y); y += big ? 70 : 48; };
    tot(L("เซ็ต", "SETS"), String(sets)); tot(L("ท่า", "EXERCISES"), String(ids.length)); y += 10; tot(L("น้ำหนักรวม", "TOTAL"), vol.toLocaleString() + " KG", true);
    dash(y - 20); y += 40;
    let bx = PX + IN; const seed = vol + sets * 7;   // barcode: stripes from the session numbers, decoration only
    for (let i = 0; bx < PX + PW - IN; i++) { const w = 2 + ((seed * (i + 3) + i * i) % 5); x.fillStyle = INK; if (i % 2 === 0) x.fillRect(bx, y, Math.min(w, PX + PW - IN - bx), 64); bx += w + 2; }
    y += 104; x.textAlign = "center"; x.fillStyle = DIM; x.font = `500 26px ${rm}`; x.fillText(L("ขอบคุณที่มายก", "THANK YOU FOR LIFTING"), W / 2, y); x.textAlign = "left";
    return new Promise(r => c.toBlob(b => r(b), "image/png"));
  };

  /* ---- share sheet chrome: formats row + Close | Save image bar ---- */
  const modal = document.getElementById("share-modal"); if (!modal) return;
  const inn = modal.querySelector(".modal-in"), acts = inn.querySelector(".actions");
  const fmtRow = document.createElement("div"); fmtRow.className = "sh-fmt";
  fmtRow.innerHTML = `<button type="button" data-fmt="card">${L("การ์ด", "Card")}</button><button type="button" data-fmt="story">Story 9:16</button><button type="button" data-fmt="square">Square</button><button type="button" data-fmt="clear">${L("พื้นใส", "Transparent")}</button>`;
  const bar = document.createElement("div"); bar.className = "actions sheet-act sh-bar";
  const close = document.getElementById("share-close"), saveB = document.getElementById("share-save");
  close.classList.remove("primary"); saveB.textContent = "↓ " + L("บันทึกรูป", "Save image"); saveB.removeAttribute("data-i");
  bar.append(close, saveB);
  acts.before(fmtRow); acts.after(bar); acts.hidden = true;     // keeps #share-story in the DOM for existing handlers
  let ctx = null, cur = "story";
  const mark = () => fmtRow.querySelectorAll("[data-fmt]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.fmt === cur)));
  const show = blob => { shareBlob = blob; const img = document.getElementById("share-img"); if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(blob); };
  fmtRow.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-fmt]"); if (!b || !ctx) return; cur = b.dataset.fmt; mark();
    if (ctx.kind === "run") {
      show(await drawRun(ctx.d, cur === "clear", cur));
      shareName = `run-${DAY}${cur === "clear" ? "-overlay" : cur === "square" ? "-square" : ""}.${runPhoto && cur !== "clear" ? "jpg" : "png"}`;
    } else if (ctx.kind === "wk") {
      show(ctx.blob); shareName = ctx.name;
    }
  });

  if (typeof shareRun2 === "function") {
    const o = shareRun2;
    window.shareRun2 = async function (clear) {
      const r = await o.apply(this, arguments);
      if (!modal.hidden) { const d = (() => { try { return runPrev(); } catch (_) { return null; } })(); ctx = { kind: "run", d }; cur = clear ? "clear" : "story"; fmtRow.dataset.kind = "run"; mark(); }
      return r;
    };
  }
  if (typeof openShare === "function") {
    const o = openShare;
    window.openShare = async function () {
      const r = await o.apply(this, arguments);
      if (!modal.hidden && shareBlob) { ctx = { kind: "wk", blob: shareBlob, name: shareName }; cur = "card"; fmtRow.dataset.kind = "wk"; mark(); }
      return r;
    };
  }
})();
