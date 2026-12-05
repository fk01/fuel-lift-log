# Plan

1. index.html: lib-modal = head, `.lib-sr` (search + ⚙), filter panel, `#lib-groups`, list, `.lib-foot` (Create + AI prompt). Bump `?v=`.
2. exercise-library.js: `libCard`, `libEqTxt`, `libTabScroll`; gallery always on; `openLib({like})` → group + rank; ⚙ icon + badge; `gifOf` name fallback.
3. train-week.js / program-manager.js / exercise-edit.js: pass `like: e` on Change.
4. glass-cards.css: gallery block; `.modal-in` overflow-x clip so the foot sticks; foot `bottom:-24px` (modal padding).
5. Tests: train-week.cjs (preselect tab, title, first card same muscle, plain library = All, 2 cols, lazy GIF, ▶ corner, foot, ⚙ badge); smoke `no-inline-gif` → lazy GIFs allowed in the library.
6. `npm test`, screenshots, PR, merge, Cloudflare build.
