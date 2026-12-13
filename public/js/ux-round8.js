/* ux-round8 — the modal ✕ stays in view while a long sheet scrolls. ux-round5 made the ✕ absolute inside the scrolling panel, so it
   scrolled away with the content. Here every scroll inside a modal shifts the ✕ (CSS `translate`, not touched by ux-round5's
   `transform:none`) by the summed scrollTop of its scrolling ancestors, so it keeps the same 8px/8px corner on screen.
   The ✕ stays where it is in the DOM: nothing moves, no layout shift, existing close handlers are untouched. */
(() => {
  const X = "#pm-close,#chart-close,#lib-close,#run-close,.sh-x,.m-x";
  const upd = m => m.querySelectorAll(X).forEach(x => {
    let s = 0;
    for (let e = x.parentElement; e; e = e.parentElement) { s += Math.max(0, e.scrollTop); if (e === m) break; }
    x.style.translate = s ? "0 " + s + "px" : "";
  });
  // reused ✕ buttons (#pm-close …) keep their old translate when a modal is closed and reopened at scrollTop 0 (no scroll event fires),
  // and a re-rendered sheet creates a fresh ✕: recompute on open/close and on content changes (one frame later, once)
  let q = 0;
  new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; document.querySelectorAll(".modal:not([hidden])").forEach(upd); document.querySelectorAll(".modal[hidden] " + X.split(",").join(",.modal[hidden] ")).forEach(x => { x.style.translate = ""; }); }); })
    .observe(document.body, { attributes: true, attributeFilter: ["hidden"], childList: true, subtree: true });
  document.addEventListener("scroll", e => {
    const t = e.target, m = t && t.closest && t.closest(".modal");
    if (m) upd(m);
  }, { capture: true, passive: true });
})();
