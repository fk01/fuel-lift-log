/* share-ui.js — share sheet + run card, option A (user choice):
   the app's comic art as background (or the chosen photo), big distance bottom-left, pace · time under it,
   white WEIGHTGRAM wordmark. Formats as labels: Story 9:16 · Square · Transparent. Bar: Close | ↓ Save image.
   Loads after run.js and share-card.js; replaces drawRun() and wraps shareRun2()/openShare(). */
(() => {
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const sans = '"IBM Plex Sans Thai",system-ui,sans-serif', mono = '"IBM Plex Mono",ui-monospace,monospace';
  let comic = null;
  const comicImg = () => comic || (comic = new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = "/img/comic-share.jpg"; }));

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
      } else {
        const bg = await comicImg();
        if (bg) { x.save(); x.filter = "invert(1) grayscale(1) contrast(1.15)"; x.globalAlpha = .38; const s = Math.max(W / bg.width, H / bg.height); x.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s); x.restore(); }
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

  /* ---- workout card, option A2: comic art, big total volume, sets · time, then every exercise with every set
     (user: "โชว์แต่ละ set ยกได้แค่ไหนด้วย"). Sets with the same weight are grouped: "20 × 5 · 5 · 4   22.5 × 3". ---- */
  window.drawCard = async function (l) {
    try { await document.fonts.ready; } catch (e) {}
    const W = 1080, H = 1920, P = 84, ids = Object.keys(l.ex || {}).filter(id => (l.ex[id] || []).length);
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    x.fillStyle = "#121418"; x.fillRect(0, 0, W, H);
    const bg = await comicImg();
    if (bg) { x.save(); x.filter = "invert(1) grayscale(1) contrast(1.15)"; x.globalAlpha = .6; const sc = Math.max(W / bg.width, H / bg.height); x.drawImage(bg, (W - bg.width * sc) / 2, (H - bg.height * sc) / 2, bg.width * sc, bg.height * sc); x.restore(); }
    const sets = Object.values(l.ex || {}).flat().length, vol = Math.round(volOf(l));
    const dur = +l.dur > 0 ? fmtDur(+l.dur) : null;
    // one entry per exercise: name + the sets grouped by weight
    const groupsOf = id => { const u = uOf(id), out = []; (l.ex[id] || []).forEach(q => { const w = (+q.kg || 0) > 0 ? String(toDisp(+q.kg, u)) : "BW", r = String(q.reps ?? "");
      const g = out[out.length - 1]; if (g && g.w === w) g.r.push(r); else out.push({ w, r: [r] }); }); return out.map(g => `${g.w} × ${g.r.join(" · ")}`); };
    const rows = ids.map(id => ({ n: exName(id, l), g: groupsOf(id) }));
    const maxW = W - P * 2;
    const wrap = (parts, font) => { x.font = font; const lines = []; let cur = ""; parts.forEach(p => { const t2 = cur ? cur + "   " + p : p; if (cur && x.measureText(t2).width > maxW) { lines.push(cur); cur = p; } else cur = t2; }); if (cur) lines.push(cur); return lines; };
    // fit: shrink a little, then fold the rest into "+n more"
    const headTop = Math.round(H * .3), bottom = H - P - 30 - 90, fixed = 520;   // the top 30% stays art only   // title + volume + stats + divider
    let k = 1, layout = null;
    for (const sc of [1, .9, .8, .72]) {
      const nf = `500 ${Math.round(38 * sc)}px ${sans}`, sf = `500 ${Math.round(32 * sc)}px ${mono}`, nl = Math.round(48 * sc), sl = Math.round(42 * sc), gap = Math.round(18 * sc);
      const items = rows.map(r => ({ n: r.n, lines: wrap(r.g, sf) })), h = it => nl + it.lines.length * sl + gap;
      const budget = bottom - fixed - headTop; let used = 0, n = 0;
      for (const it of items) { if (used + h(it) > budget) break; used += h(it); n++; }
      layout = { nf, sf, nl, sl, gap, items, n };
      if (n === items.length) break;
    }
    const { nf, sf, nl, sl, gap, items, n } = layout, more = items.length - n;
    const date = new Date(l.date + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short", year: "numeric" });
    // two passes: measure where the text block starts (dry), darken from there, then draw
    const paint = dry => {
      const T = (txt, X, Y) => { if (!dry) x.fillText(txt, X, Y); };
      x.textAlign = "left";
      let y = H - P - 30;                                  // bottom-up
      x.fillStyle = "#fff"; x.font = `800 italic 40px ${sans}`; T("WEIGHTGRAM", P, y);
      y -= 90;
      if (more > 0) { x.fillStyle = "rgba(255,255,255,.6)"; x.font = `500 34px ${sans}`; T(`+${more} ${L("ท่า", "more")}`, P, y); y -= nl; }
      for (let i = n - 1; i >= 0; i--) {
        const it = items[i];
        x.font = sf; x.fillStyle = "rgba(255,255,255,.82)";
        for (let j = it.lines.length - 1; j >= 0; j--) { T(it.lines[j], P, y); y -= sl; }
        x.font = nf; x.fillStyle = "#fff";
        let nm = it.n; while (x.measureText(nm).width > maxW && nm.length > 4) nm = nm.slice(0, -2); if (nm !== it.n) nm += "…";
        T(nm, P, y - (nl - sl) + 6); y -= nl + gap;
      }
      y += gap - 6; x.fillStyle = "rgba(255,255,255,.22)"; if (!dry) x.fillRect(P, y - 30, W - P * 2, 2); y -= 90;
      const col = (lab, val, cx) => { x.fillStyle = "rgba(255,255,255,.65)"; x.font = `500 28px ${sans}`; T(lab.toUpperCase(), cx, y - 56); x.fillStyle = "#fff"; x.font = `700 56px ${mono}`; T(val, cx, y); };
      col(L("เซ็ต", "Sets"), String(sets), P);
      col(dur ? L("เวลา", "Time") : L("ท่า", "Exercises"), dur || String(ids.length), P + 300);
      y -= 120;
      x.fillStyle = "#fff"; x.font = `700 150px ${mono}`; const vs = vol.toLocaleString(); T(vs, P, y);
      const vw = x.measureText(vs).width; x.font = `600 52px ${mono}`; T("kg", P + vw + 18, y);
      y -= 180;
      x.fillStyle = "rgba(255,255,255,.7)"; x.font = `500 32px ${sans}`; T(`${String(progName(l.prog) || l.prog || "").toUpperCase()} · ${date.toUpperCase()}`, P, y);
      return y;
    };
    const top = paint(true) - 60;                          // darken behind the text so the art never fights the numbers
    const gr = x.createLinearGradient(0, 0, 0, H), a = Math.max(0, Math.min(1, top / H));
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(Math.max(0, a - .1), "rgba(0,0,0,0)"); gr.addColorStop(Math.min(1, a + .08), "rgba(0,0,0,.6)"); gr.addColorStop(1, "rgba(0,0,0,.72)");
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.shadowColor = "rgba(0,0,0,.85)"; x.shadowBlur = 14; x.shadowOffsetY = 2;   // art stays visible behind the text; the shadow keeps it readable
    paint(false);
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
