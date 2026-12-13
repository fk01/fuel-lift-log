/* share-ui.js — share sheet + run card, option A (user choice):
   the app's comic art as background (or the chosen photo), big distance bottom-left, pace · time under it,
   white WEIGHTGRAM wordmark. Formats as labels: Story 9:16 · Square · Transparent. Bar: Close | ↓ Save image.
   Loads after run.js and share-card.js; replaces drawRun() and wraps shareRun2()/openShare(). */
(() => {
  const L = (th, en) => (typeof lang !== "undefined" && lang === "th" ? th : en);
  const sans = '"IBM Plex Sans Thai",system-ui,sans-serif', mono = '"IBM Plex Mono",ui-monospace,monospace';
  let comic = null;
  const comicImg = () => comic || (comic = new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = "/img/comic-share.jpg"; }));

  // comic art as white lines on black. iOS Safari ignores ctx.filter, so invert with a "difference" fill instead.
  const drawArt = (x, bg, W, H, alpha) => {
    const o = document.createElement("canvas"); o.width = W; o.height = H; const g = o.getContext("2d");
    const s = Math.max(W / bg.width, H / bg.height); g.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s);
    g.globalCompositeOperation = "difference"; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "saturation"; g.fillStyle = "#808080"; g.fillRect(0, 0, W, H);   // greyscale
    x.save(); x.globalAlpha = alpha; x.drawImage(o, 0, 0); x.restore();
  };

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
        if (bg) drawArt(x, bg, W, H, .38);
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

  /* ---- workout card (user choice C): comic art clearly visible on top, big total volume, sets · exercises,
     then every exercise as a small table SET · KG · REPS (+ a "REST-PAUSE 8+4+3+2" line under a rest-pause set), two columns. Too many → shrink to 72%, then "+n more". ---- */
  window.drawCard = async function (l) {
    try { await document.fonts.ready; } catch (e) {}
    const W = 1080, H = 1920, P = 84, ids = Object.keys(l.ex || {}).filter(id => (l.ex[id] || []).length);
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    x.fillStyle = "#121418"; x.fillRect(0, 0, W, H);
    const bg = await comicImg(); if (bg) drawArt(x, bg, W, H, .6);
    const sets = Object.values(l.ex || {}).flat().length, vol = Math.round(volOf(l)), dur = +l.dur > 0 ? fmtDur(+l.dur) : null;
    const items = ids.map(id => { const u = uOf(id); return { n: exName(id, l), u: (u || "kg").toUpperCase(), rows: (l.ex[id] || []).map((q, i) => [String(i + 1), (+q.kg || 0) > 0 ? (+toDisp(+q.kg, u) || 0).toFixed(1).padStart(4, "0") : "BW", /^\d+$/.test(String(q.reps ?? "")) ? String(q.reps).padStart(2, "0") : String(q.reps ?? ""), Array.isArray(q.mini) && q.mini.length > 1 && q.mini.reduce((p, v) => p + v, 0) === +q.reps ? q.mini.join("+") : ""]) }; });   // 4th = rest-pause rounds "8+4+3+2" (mock tab 67 B)
    const GAP = 44, colW = (W - P * 2 - GAP) / 2, listBottom = H - P - 30 - 70, headH = 470, headTop = Math.round(H * .3);
    // layout: pairs of exercises side by side; each block = name + header row + one row per set
    let L2 = null;
    for (const sc of [1, .9, .8, .72]) {
      const nameH = Math.round(46 * sc), hdrH = Math.round(30 * sc), rowH = Math.round(38 * sc), gap = Math.round(30 * sc);
      const subH = Math.round(30 * sc), bh = it => nameH + hdrH + it.rows.length * rowH + it.rows.filter(r => r[3]).length * subH + gap;
      const budget = listBottom - headTop - headH; let used = 0, n = 0;
      for (let i = 0; i < items.length; i += 2) { const h = Math.max(bh(items[i]), items[i + 1] ? bh(items[i + 1]) : 0); if (used + h > budget) break; used += h; n = Math.min(items.length, i + 2); }
      L2 = { sc, nameH, hdrH, rowH, gap, bh, n, used, subH };
      if (n === items.length) break;
    }
    const { sc, nameH, hdrH, rowH, gap, bh, n, used, subH } = L2, more = items.length - n;
    const listTop = listBottom - used - (more > 0 ? Math.round(44 * sc) : 0);
    const divY = listTop - 26, statY = divY - 40, volY = statY - 120, titleY = volY - 180;
    // shade only behind the text (the art above stays clear); text gets a shadow instead of a heavy box
    const a = Math.max(0, Math.min(1, (titleY - 70) / H)), gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(Math.max(0, a - .1), "rgba(0,0,0,0)"); gr.addColorStop(Math.min(1, a + .08), "rgba(0,0,0,.6)"); gr.addColorStop(1, "rgba(0,0,0,.72)");
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.shadowColor = "rgba(0,0,0,.85)"; x.shadowBlur = 14; x.shadowOffsetY = 2; x.textAlign = "left";
    const date = new Date(l.date + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short", year: "numeric" });
    x.fillStyle = "rgba(255,255,255,.75)"; x.font = `500 32px ${sans}`; x.fillText(`${String(progName(l.prog) || l.prog || "").toUpperCase()} · ${date.toUpperCase()}`, P, titleY);
    x.fillStyle = "#fff"; x.font = `700 150px ${mono}`; const vs = vol.toLocaleString(); x.fillText(vs, P, volY);
    const vw = x.measureText(vs).width; x.font = `600 52px ${mono}`; x.fillText("kg", P + vw + 18, volY);
    const col = (lab, val, cx) => { x.fillStyle = "rgba(255,255,255,.7)"; x.font = `500 28px ${sans}`; x.fillText(lab.toUpperCase(), cx, statY - 56); x.fillStyle = "#fff"; x.font = `700 56px ${mono}`; x.fillText(val, cx, statY); };
    col(L("เซ็ต", "Sets"), String(sets), P);
    col(dur ? L("เวลา", "Time") : L("ท่า", "Exercises"), dur || String(ids.length), P + 300);
    x.shadowBlur = 0; x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(P, divY, W - P * 2, 2); x.shadowBlur = 14;
    // tables
    let y = listTop;
    for (let i = 0; i < n; i += 2) {
      const pair = [items[i], items[i + 1]].filter(Boolean);
      pair.forEach((it, k) => {
        const cx = P + k * (colW + GAP), kgX = cx + colW * .64, rpX = cx + colW; let yy = y + nameH - 12;
        x.textAlign = "left"; x.fillStyle = "#fff"; x.font = `600 ${Math.round(34 * sc)}px ${sans}`;
        let nm = it.n; while (x.measureText(nm).width > colW && nm.length > 4) nm = nm.slice(0, -2); if (nm !== it.n) nm += "…";
        x.fillText(nm, cx, yy); yy += hdrH;
        x.fillStyle = "rgba(255,255,255,.55)"; x.font = `500 ${Math.round(22 * sc)}px ${mono}`;
        x.fillText(L("เซ็ต", "SET"), cx, yy); x.textAlign = "right"; x.fillText(it.u, kgX, yy); x.fillText(L("ครั้ง", "REPS"), rpX, yy);
        it.rows.forEach(([sn, kg, rp, mi]) => { yy += rowH; x.font = `500 ${Math.round(30 * sc)}px ${mono}`;
          x.textAlign = "left"; x.fillStyle = "rgba(255,255,255,.6)"; x.fillText(sn, cx, yy);
          x.textAlign = "right"; x.fillStyle = "rgba(255,255,255,.92)"; x.fillText(kg, kgX, yy); x.fillText(rp, rpX, yy);
          if (mi) { yy += subH; x.font = `500 ${Math.round(24 * sc)}px ${mono}`; x.fillStyle = "rgba(255,201,60,.9)"; x.fillText("REST-PAUSE " + mi, rpX, yy, colW); } });   // total stays in REPS; rounds on a small amber line under the set
      });
      y += Math.max(...pair.map(bh));
    }
    x.textAlign = "left";
    if (more > 0) { x.fillStyle = "rgba(255,255,255,.65)"; x.font = `500 ${Math.round(32 * sc)}px ${sans}`; x.fillText(`+${more} ${L("ท่า", "more")}`, P, y + Math.round(30 * sc)); }
    x.fillStyle = "#fff"; x.font = `800 italic 40px ${sans}`; x.fillText("WEIGHTGRAM", P, H - P - 30);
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
