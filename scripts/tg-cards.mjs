// Renders the Telegram reminder card images (mock tab 80, style C) from REMINDERS in src/config.js:
// public/img/tg/<id>-due.jpg · <id>-late.jpg · <id>-done.jpg (+ <id>-due-late.jpg when the meal moves on "late" days).
// Run after changing REMINDERS, then bump TG_CARD_V in src/config.js:
//   node scripts/tg-cards.mjs
// Needs Playwright with Chromium (dev only; the Worker just serves the images).
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { REMINDERS } from "../src/config.js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public/img/tg");
mkdirSync(out, { recursive: true });

const font = (w, sub) => `url(data:font/woff2;base64,${readFileSync(join(root, `public/fonts/IBMPlexSansThai-${w}-${sub}.woff2`)).toString("base64")}) format("woff2")`;
const faces = [400, 500, 700].map((w) => `@font-face{font-family:Plex;font-weight:${w};src:${font(w, "thai")};unicode-range:U+0E00-0E7F}@font-face{font-family:Plex;font-weight:${w};src:${font(w, "latin")};unicode-range:U+0000-0DFF,U+0E80-FFFF}`).join("");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const css = `${faces}
*{box-sizing:border-box;margin:0}
body{background:#121316;font-family:Plex,"Noto Color Emoji",sans-serif;-webkit-font-smoothing:antialiased}
.c{position:relative;width:400px;padding:24px;background:linear-gradient(160deg,#1b1d21,#121316)}
.tag{display:inline-block;padding:2px 12px;border-radius:999px;font:700 14px/24px Plex,sans-serif}
.due{background:#ffc93c;color:#111}.late{background:#ff6b5a;color:#fff}.done{background:#7fd1a8;color:#0b2a1c}
.brand{position:absolute;top:24px;right:24px;color:#8a8d93;font:700 14px/24px Plex,sans-serif}
.nm{margin:12px 0 8px;color:#fff;font:700 28px/36px Plex,"Noto Color Emoji",sans-serif}
.row{display:flex;justify-content:space-between;gap:16px;padding:8px 0;border-top:1px solid rgba(255,255,255,.1);color:#d9dadc;font:400 16px/24px Plex,sans-serif}
.row b{color:#ffc93c;font-weight:700;white-space:nowrap}`;
const TAG = { due: (r) => `ถึงเวลา ${r.time}`, "due-late": (r) => `ถึงเวลา ${r.late}`, late: () => "เลยเวลา", done: () => "✓ กินแล้ว" };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 200 }, deviceScaleFactor: 2 });
let n = 0;
for (const r of REMINDERS) for (const st of ["due", "late", "done", ...(r.late ? ["due-late"] : [])]) {
  const cls = st === "due-late" ? "due" : st, rows = (r.rows || []).map(([a, b]) => `<div class="row"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join("");
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><div class="c"><span class="tag ${cls}">${esc(TAG[st](r))}</span><span class="brand">WeightGram</span><div class="nm">${esc(r.title)}</div>${rows}</div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".c").screenshot({ path: join(out, `${r.id}-${st}.jpg`), type: "jpeg", quality: 88 });
  n++;
}
await browser.close();
console.log(`tg-cards: ${n} images in public/img/tg`);
