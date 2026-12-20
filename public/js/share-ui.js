/* share-ui.js — share sheet + run card, option A (user choice):
   a plain dark background (or the chosen photo), big distance bottom-left, pace · time under it,
   white WEIGHTGRAM wordmark. Formats as labels: Story 9:16 · Square · Transparent. Bar: Close | ↓ Save image.
   Loads after run.js and share-card.js; replaces drawRun() and drawCard() (workout card, mock tab 82 design 5) and wraps shareRun2()/openShare(). */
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

  /* ---- workout card (user choice: mock tab 82 design 5 "bars"): plain dark card, label + big total volume, sets · exercises (· time),
     then per exercise its name + volume, a yellow bar as long as its share of the session's work (longest = full width),
     and every set under it as "kg × reps" (rest-pause "14 × 5+3+1"; rounds at their own weights "10×5 + 12×5 + 14×5").
     Fonts only in weights we ship (Plex Mono 400/500, Plex Sans 400/500/700): a missing weight is faked by iOS and smears.
     Content is centred inside the Story safe area; the list grows up to 140% or shrinks to 64%, then "+n more". ---- */
  window.drawCard = async function (l) {
    try { await Promise.all([`700 60px ${sans}`, `500 28px ${sans}`, `500 26px ${mono}`].map(f => document.fonts.load(f, "Aก1"))); await document.fonts.ready; } catch (e) {}   // load the faces the card uses even if the screen never showed them
    const W = 1080, H = 1920, P = 84, TOP = 210, BOT = H - 300, BW = W - P * 2, AC = "#ffc93c";
    const ids = Object.keys(l.ex || {}).filter(id => (l.ex[id] || []).length);
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#121418"); bg.addColorStop(1, "#0b0c0e"); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const sets = Object.values(l.ex || {}).flat().length, vol = Math.round(volOf(l)), dur = +l.dur > 0 ? fmtDur(+l.dur) : null;
    const num = (v, u) => (+v || 0) > 0 ? String(+(+toDisp(+v, u) || 0).toFixed(1)) : "BW", LB = u => (u === "lb" ? " lb" : "");
    const setTx = (q, u) => {
      const kg = (+q.kg || 0) > 0 ? num(q.kg, u) + LB(u) : "BW";
      if (miniKgOk(q)) { const w = q.miniKg.map(Number); return Math.min(...w) === Math.max(...w) ? `${kg} × ${q.mini.join("+")}` : q.mini.map((r, k) => num(w[k], u) + "×" + r).join(" + ") + LB(u); }
      if (Array.isArray(q.mini) && q.mini.length > 1 && q.mini.reduce((p, v) => p + (+v || 0), 0) === +q.reps) return `${kg} × ${q.mini.join("+")}`;   // rounds only when they add up to the total
      return `${kg} × ${q.reps ?? ""}`;
    };
    const items = ids.map(id => { const u = uOf(id), s = l.ex[id]; return { n: exName(id, l), v: s.reduce((a, q) => a + setVol(q), 0), sets: s.map(q => setTx(q, u)) }; });
    const max = Math.max(1, ...items.map(it => it.v));
    // sets wrap onto as many lines as they need; a set too wide for one line (many rounds at their own weights) breaks after a " +"
    const setFont = s => { x.font = `500 ${Math.round(26 * s)}px ${mono}`; };
    const lines = (it, s) => { setFont(s); const gapW = Math.round(30 * s), sp = x.measureText(" ").width, out = [[]]; let w = 0;
      const toks = it.sets.flatMap(t => x.measureText(t).width <= BW ? [{ t, g: gapW }] : t.split(" + ").map((p, i, a) => ({ t: i < a.length - 1 ? p + " +" : p, g: i ? sp : gapW })));
      for (const { t, g } of toks) { const tw = Math.min(BW, x.measureText(t).width); if (out[out.length - 1].length && w + g + tw > BW) { out.push([]); w = 0; }
        const cur = out[out.length - 1], dx = cur.length ? w + g : 0; cur.push({ t, dx }); w = dx + tw; } return out; };
    const nameH = s => Math.round(48 * s), barH = s => Math.round(22 * s), lineH = s => Math.round(40 * s), gap = s => Math.round(34 * s);
    const blockH = (it, s) => nameH(s) + barH(s) + Math.round(14 * s) + lines(it, s).length * lineH(s) + gap(s);
    const HEAD = 120 + 170 + 76 + 64 + 56, listH = (s, n) => items.slice(0, n).reduce((a, it) => a + blockH(it, s), 0) + (n < items.length ? Math.round(44 * s) : 0);
    const room = BOT - TOP - HEAD; let pick = null;
    for (const s of [1.4, 1.3, 1.2, 1.1, 1, .9, .8, .72, .64]) if (listH(s, items.length) <= room) { pick = { s, n: items.length }; break; }
    if (!pick) { const s = .64; let n = items.length; while (n > 1 && listH(s, n) > room) n--; pick = { s, n }; }
    const { s, n } = pick; let y = TOP + Math.max(0, Math.round((room - listH(s, n)) / 2)) + 32;   // whole block centred in the safe area
    const date = new Date(l.date + "T12:00:00").toLocaleDateString(LOC(), { day: "numeric", month: "short", year: "numeric" });
    x.textAlign = "left"; x.fillStyle = "rgba(255,255,255,.72)"; x.font = `500 32px ${sans}`;
    x.fillText(`${String(progName(l.prog) || l.prog || "").toUpperCase()} · ${date.toUpperCase()}`, P, y, BW);
    y += 88; x.fillStyle = "rgba(255,255,255,.6)"; x.font = `500 28px ${sans}`; x.fillText(L("น้ำหนักรวม", "TOTAL VOLUME"), P, y);
    y += 170; x.fillStyle = "#fff"; x.font = `700 170px ${sans}`; const vs = vol.toLocaleString(); x.fillText(vs, P, y);
    const vw = x.measureText(vs).width; x.fillStyle = "rgba(255,255,255,.72)"; x.font = `500 56px ${sans}`; x.fillText("kg", P + vw + 20, y);
    y += 76;
    const st = [[L("เซ็ต", "Sets"), String(sets)], [L("ท่า", "Exercises"), String(ids.length)]]; if (dur) st.push([L("เวลา", "Time"), dur]);
    st.forEach(([lab, val], i) => { const cx = P + i * 300; x.fillStyle = "rgba(255,255,255,.6)"; x.font = `500 28px ${sans}`; x.fillText(lab, cx, y); x.fillStyle = "#fff"; x.font = `700 60px ${sans}`; x.fillText(val, cx, y + 64); });
    y += 64 + 56;
    for (const it of items.slice(0, n)) {
      y += nameH(s) - 14; const vt = Math.round(it.v).toLocaleString() + " kg";
      x.font = `500 ${Math.round(28 * s)}px ${mono}`; const room2 = BW - x.measureText(vt).width - Math.round(24 * s);   // the name never runs into the volume
      x.textAlign = "right"; x.fillStyle = "rgba(255,255,255,.72)"; x.fillText(vt, W - P, y);
      x.textAlign = "left"; x.fillStyle = "#fff"; x.font = `700 ${Math.round(34 * s)}px ${sans}`;
      let nm = it.n; if (x.measureText(nm).width > room2) {   // cut whole graphemes so a Thai vowel/tone mark never loses its consonant
        const g = typeof Intl !== "undefined" && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(nm)].map(q => q.segment) : Array.from(nm);
        while (g.length > 1 && x.measureText(g.join("") + "…").width > room2) g.pop(); nm = g.join("").trimEnd() + "…"; } x.fillText(nm, P, y);
      y += 14; const bh = barH(s);
      x.fillStyle = "rgba(255,255,255,.1)"; x.beginPath(); x.roundRect ? x.roundRect(P, y, BW, bh, bh / 2) : x.rect(P, y, BW, bh); x.fill();
      x.fillStyle = AC; x.beginPath(); x.roundRect ? x.roundRect(P, y, Math.max(bh, BW * it.v / max), bh, bh / 2) : x.rect(P, y, Math.max(bh, BW * it.v / max), bh); x.fill();
      y += bh + Math.round(14 * s) - 6;
      const ls = lines(it, s); setFont(s); x.fillStyle = "rgba(255,255,255,.78)";
      for (const ln of ls) { y += lineH(s); for (const { t, dx } of ln) x.fillText(t, P + dx, y, BW - dx); }
      y += gap(s);
    }
    if (n < items.length) { x.fillStyle = "rgba(255,255,255,.6)"; x.font = `500 ${Math.round(30 * s)}px ${sans}`; x.fillText(`+${items.length - n} ${L("ท่า", "more")}`, P, y + Math.round(10 * s)); }
    x.fillStyle = "#fff"; x.font = `700 italic 40px ${sans}`; x.fillText("WEIGHTGRAM", P, H - 210);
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
