// UX re-audit (mock tab 37): at 375px nothing overflows, key targets are 44px, Explore search has a label.
import { test, expect, sets, logOf, YESTERDAY } from "./fixtures.js";

const box = async (loc) => { const b = await loc.boundingBox(); return { w: Math.round(b.width), h: Math.round(b.height) }; };

test.describe("375px layout", () => {
  test.beforeEach(async ({ page, openApp }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openApp({ gymlog: [logOf(YESTERDAY, { squat: sets(60, 5) })] });
  });

  test("Train + Today: no horizontal overflow, week strip = 7 equal days, arrows 44×44", async ({ page }) => {
    for (const v of ["gym", "home"]) {
      await page.evaluate(x => show(x), v);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
      const days = page.locator(`#v-${v === "gym" ? "gym" : "home"} .hq-day:visible, #week .hq-day:visible`);
      expect(await days.count()).toBe(7);
      for (const i of [0, 6]) expect((await box(days.nth(i))).w).toBeGreaterThanOrEqual(44);
      const nav = page.locator(".hq-wnav:visible");
      for (let i = 0; i < await nav.count(); i++) { const b = await box(nav.nth(i)); expect(b).toEqual({ w: 44, h: 44 }); }
      const pos = await page.evaluate(() => { const vis = q => [...document.querySelectorAll(q)].find(e => e.offsetWidth); const mon = vis(".hq-mon").getBoundingClientRect(); const n = vis(".hq-wnav").getBoundingClientRect(); return [mon.top, mon.bottom, n.top + n.height / 2]; });
      expect(pos[2]).toBeGreaterThanOrEqual(pos[0]); expect(pos[2]).toBeLessThanOrEqual(pos[1]);
      const r = await page.evaluate(() => [...document.querySelectorAll(".hq-week")].filter(e => e.offsetWidth).map(e => e.getBoundingClientRect().right));
      for (const right of r) expect(right).toBeLessThanOrEqual(375 + 8);
    }
  });

  test("Workout list: swap / add buttons are at least 44px", async ({ page }) => {
    await page.locator("#v-home .vk-pl").click();
    await expect(page.locator(".wl-add").first()).toBeVisible();
    const hs = await page.evaluate(() => [...document.querySelectorAll(".wl-sw,.wl-add")].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => [Math.round(r.width), Math.round(r.height)]));
    expect(hs.length).toBeGreaterThan(1);
    for (const [w, h] of hs) { expect(h).toBeGreaterThanOrEqual(44); expect(w).toBeGreaterThanOrEqual(44); }
  });

  test("Explore: search has a visible label, chips wrap instead of scrolling", async ({ page }) => {
    await page.evaluate(() => show("explore"));
    await expect(page.locator("label.ex-lab[for=ex-q]")).toBeVisible();
    await expect(page.locator("#ex-q")).toBeVisible();
    const chips = page.locator(".ex-tabs .chip");
    for (let i = 0; i < await chips.count(); i++) {
      const b = await chips.nth(i).boundingBox();
      expect(b.x + b.width).toBeLessThanOrEqual(375);
      expect(b.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("muted text is the solid token, not 55% alpha", async ({ page }) => {
    const css = await page.evaluate(async () => (await (await fetch("/css/glass-cards.css")).text()));
    expect(css).not.toMatch(/(^|[^-\w])color\s*:\s*rgba\(\s*217\s*,\s*218\s*,\s*220\s*,\s*0?\.55\s*\)/m);
  });
});
