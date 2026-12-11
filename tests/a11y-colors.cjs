// Regression test (design-system mock tab 28): muted text keeps >= 4.5:1 on the app's
// bg (#2B2D31) and surface (#32363d); the four underline-field rules (mp-body, pf .le-in, login .le-in, pm-n) use the stronger #7A7D82 line (>= 3:1 on bg).
// Static: reads the CSS the app ships, so a later edit that lowers a colour fails here.
// Run: node tests/a11y-colors.cjs   (wired into npm test via smoke.cjs)
const fs = require("node:fs"), path = require("node:path");
const css = f => fs.readFileSync(path.join("public/css", f), "utf8");
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const BG = "#2B2D31", SURFACE = "#32363d", errs = [];
const need = (name, hex, bgs, min) => { for (const b of bgs) { const r = cr(hex, b); if (r < min) errs.push(`${name} ${hex} on ${b} = ${r.toFixed(2)} < ${min}`); } };
const gc = css("glass-cards.css");
const muted = (gc.match(/:root\s*\{[^}]*--muted:\s*(#[0-9a-fA-F]{6})\s*!important/) || [])[1];
if (!muted) errs.push("glass-cards.css :root --muted must be a solid #rrggbb (alpha muted fails contrast on surface)");
else need("--muted", muted, [BG, SURFACE], 4.5);
for (const sel of ["html body .mp-body input:not", "html body #gen-body .pf .le-in {", "html body #login .le-in {", "html body #pm-modal .pm-n input {"]) {
  const ls = gc.split("\n").filter(l => l.startsWith(sel) && /border-bottom:\s*1px solid/.test(l));
  if (!ls.length) errs.push("rule not found: " + sel);
  else if (!ls.every(l => /border-bottom:\s*1px solid #7A7D82/i.test(l))) errs.push("underline field not #7A7D82: " + sel);
}
need("underline", "#7A7D82", [BG], 3);
if (errs.length) { console.error("FAIL", errs.join(" | ")); process.exit(1); }
console.log("ok a11y colours: muted >= 4.5:1, underline fields >= 3:1");
