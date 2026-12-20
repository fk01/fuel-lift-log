/* share-ui.js — share sheet + run card, option A (user choice):
   a plain dark background (or the chosen photo), big distance bottom-left, pace · time under it,
   white WEIGHTGRAM wordmark. Formats as labels: Story 9:16 · Square · Transparent. Bar: Close | ↓ Save image.
   Loads after run.js and share-card.js; replaces drawRun() and wraps shareRun2()/openShare(). */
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

  /* ---- workout card (user choice C, tidied in mock tab 81): plain dark card, label + big total volume, sets · exercises (· time),
     then every exercise as a small table SET · KG · REPS (+ a "REST-PAUSE 8+4+3+2" line under a rest-pause set), two columns.
     Fonts only in weights we ship (Plex Mono 400/500, Plex Sans 400/500/700): a missing weight is faked by iOS and smears.
     Content sits inside the Story safe area: tables grow up to 150% to fill it, shrink to 72% when long, then "+n more". ---- */
  window.drawCard = async function (l) {
    try { await document.fonts.ready; } catch (e) {}
    const W = 1080, H = 1920, P = 84, ids = Object.keys(l.ex || {}).filter(id => (l.ex[id] || []).length);
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#15171b"); bg.addColorStop(1, "#0b0c0e"); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const sets = Object.values(l.ex || {}).flat().length, vol = Math.round(volOf(l)), dur = +l.dur > 0 ? fmtDur(+l.dur) : null;
    const kgTx = (v, u) => (+v || 0) > 0 ? (+toDisp(+v, u) || 0).toFixed(1) : "BW", rk = (v, u) => String(+(+toDisp(+v, u) || 0).toFixed(1));
    const kgOf = (q, u) => { if (!miniKgOk(q)) return kgTx(q.kg, u); const w = q.miniKg.map(Number), lo = Math.min(...w), hi = Math.max(...w); return lo === hi ? kgTx(q.kg, u) : `${rk(lo, u)}–${rk(hi, u)}`; };   // rounds at different weights → the range "10–14", not just the first weight
    const items = ids.map(id => { const u = uOf(id); return { n: exName(id, l), u: (u || "kg").toUpperCase(), rows: (l.ex[id] || []).map((q, i) => [String(i + 1), kgOf(q, u), String(q.reps ?? ""), miniKgOk(q) ? q.mini.map((r, k) => String(+(+toDisp(+q.miniKg[k], u) || 0).toFixed(1)) + "×" + r).join(" + ") : Array.isArray(q.mini) && q.mini.length > 1 && q.mini.reduce((p, v) => p + v, 0) === +q.reps ? q.mini.join("+") : ""]) }; });   // 4th = rest-pause rounds "8+4+3+2" (mock tab 67 B); rounds with their own weights → "40×5 + 40×3 + 35×2" (mock tab 77)
    const GAP = 48, colW = (W - P * 2 - GAP) / 2, TOP = 200, WMY = H - 180, BOT = WMY - 96;   // Story safe area: IG covers ~200px top and bottom
    const HEAD = 48 + 40 + 40 + 150 + 56 + 108 + 40;   // title · gap · label · volume · gap · stats · gap → divider
    // layout: pairs of exercises side by side; each block = name + header row + one row per set (+ rounds line)
    let L2 = null;
    for (const sc of [1.5, 1.4, 1.3, 1.2, 1.1, 1, .9, .8, .72]) {
      const nameH = Math.round(50 * sc), hdrH = Math.round(32 * sc), rowH = Math.round(40 * sc), gap = Math.round(40 * sc);
      const subH = Math.round(32 * Math.min(1.1, sc)), bh = it => nameH + hdrH + it.rows.length * rowH + it.rows.filter(r => r[3]).length * subH + gap;
      const budget = BOT - TOP - HEAD - 40; let used = 0, n = 0;
      for (let i = 0; i < items.length; i += 2) { const h = Math.max(bh(items[i]), items[i + 1] ? bh(items[i + 1]) : 0); if (used + h > budget) break; used += h; n = Math.min(items.length, i + 2); }
      L2 = { sc, nameH, hdrH, rowH, gap, bh, n, used, subH, budget };
      if (n === items.length) break;
    }
    const { sc, nameH, hdrH, rowH, gap, bh, n, subH, budget } = L2, more = items.length - n;
    const used = L2.used - (n ? gap : 0) + (more > 0 ? Math.round(48 * sc) : 0);
    let y = TOP + Math.max(0, Math.round((budget - used) / 2)) + 32;   // whole block centred in the safe area
    x.textAlign = "left"; x.shadowBlur = 0;
    const date = new Date(l.date + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short", year: "numeric" });
    x.fillStyle = "rgba(255,255,255,.72)"; x.font = `500 32px ${sans}`;
    x.fillText(`${String(progName(l.prog) || l.prog || "").toUpperCase()} · ${date.toUpperCase()}`, P, y, W - P * 2);
    y += 88; x.fillStyle = "rgba(255,255,255,.6)"; x.font = `500 28px ${sans}`; x.fillText(L("น้ำหนักรวม", "TOTAL VOLUME"), P, y);
    y += 150; x.fillStyle = "#fff"; x.font = `700 160px ${sans}`; const vs = vol.toLocaleString(); x.fillText(vs, P, y);
    const vw = x.measureText(vs).width; x.fillStyle = "rgba(255,255,255,.72)"; x.font = `500 56px ${sans}`; x.fillText("kg", P + vw + 20, y);
    y += 56 + 44;
    const stats = [[L("เซ็ต", "Sets"), String(sets)], [L("ท่า", "Exercises"), String(ids.length)]]; if (dur) stats.push([L("เวลา", "Time"), dur]);
    stats.forEach(([lab, val], i) => { const cx = P + i * 300; x.fillStyle = "rgba(255,255,255,.6)"; x.font = `500 28px ${sans}`; x.fillText(lab.toUpperCase(), cx, y); x.fillStyle = "#fff"; x.font = `700 64px ${sans}`; x.fillText(val, cx, y + 64); });
    y += 64 + 40; x.fillStyle = "rgba(255,255,255,.2)"; x.fillRect(P, y, W - P * 2, 2); y += 40;
    // tables
    for (let i = 0; i < n; i += 2) {
      const pair = [items[i], items[i + 1]].filter(Boolean);
      pair.forEach((it, k) => {
        const cx = P + k * (colW + GAP), kgX = cx + colW * .64, rpX = cx + colW; let yy = y + nameH - 12;
        x.textAlign = "left"; x.fillStyle = "#fff"; let fs = Math.round(34 * sc); x.font = `700 ${fs}px ${sans}`;
        while (x.measureText(it.n).width > colW && fs > Math.round(34 * sc * .8)) { fs--; x.font = `700 ${fs}px ${sans}`; }   // long names shrink a little before "…"
        let nm = it.n; while (x.measureText(nm).width > colW && nm.length > 4) nm = nm.slice(0, -2); if (nm !== it.n) nm += "…";
        x.fillText(nm, cx, yy); yy += hdrH;
        x.fillStyle = "rgba(255,255,255,.55)"; x.font = `500 ${Math.round(22 * sc)}px ${mono}`;
        x.fillText(L("เซ็ต", "SET"), cx, yy); x.textAlign = "right"; x.fillText(it.u, kgX, yy); x.fillText(L("ครั้ง", "REPS"), rpX, yy);
        it.rows.forEach(([sn, kg, rp, mi]) => { yy += rowH; x.font = `500 ${Math.round(30 * sc)}px ${mono}`;
          x.textAlign = "left"; x.fillStyle = "rgba(255,255,255,.6)"; x.fillText(sn, cx, yy);
          x.textAlign = "right"; x.fillStyle = "rgba(255,255,255,.94)"; x.fillText(kg, kgX, yy); x.fillText(rp, rpX, yy);
          if (mi) { yy += subH; x.textAlign = "left"; x.font = `500 ${Math.round(24 * Math.min(1.1, sc))}px ${mono}`; x.fillStyle = "rgba(255,201,60,.92)"; x.fillText("REST-PAUSE " + mi, cx, yy, colW); } });   // total stays in REPS; rounds on a small amber line under the set, from the column's left edge
      });
      y += Math.max(...pair.map(bh));
    }
    x.textAlign = "left";
    if (more > 0) { x.fillStyle = "rgba(255,255,255,.65)"; x.font = `500 ${Math.round(32 * sc)}px ${sans}`; x.fillText(`+${more} ${L("ท่า", "more")}`, P, y + Math.round(8 * sc)); }
    x.fillStyle = "#fff"; x.font = `700 italic 40px ${sans}`; x.fillText("WEIGHTGRAM", P, WMY);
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
