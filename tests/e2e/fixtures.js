// Shared fixtures. `openApp(seed)` loads the app with a pinned clock (Thu 2026-11-26 10:00, local),
// localStorage seeded before first paint, /api/* mocked, login dialog dismissed.
// Every test also fails on uncaught page errors.
import { test as base, expect } from "@playwright/test";

export const NOW = "2026-11-26T10:00:00";
export const YESTERDAY = "2026-11-25";

// one set = {kg, reps, ok:true}
export const sets = (kg, ...reps) => reps.map(r => ({ kg, reps: r, ok: true }));
export const logOf = (date, ex, prog = "pull") => ({ date, prog, ex });

// 0–9 number pad (mock tab 77): type the value, then Done
export async function typePad(page, v) {
  for (const k of String(v)) await page.locator(`#pad-keys [data-k="${k}"]`).click();
  await page.locator("#pad-done").click();
}
// Tap a set number on the card → the "Log set" sheet opens (tick-left.js + rest-pause.js, mock tabs 61, 75, 88)
export async function openSet(page, exName, n = 1) {
  const card = page.locator("#exs > .ex", { hasText: exName });
  await card.locator(".st-num").nth(n - 1).click();
  await expect(page.locator("#rps-save")).toBeVisible();
  return card;
}
// Finish a set the way a user does: tap its number, type the weight (and reps), Save. Saving opens the rest screen.
export async function logSet(page, exName, { n = 1, kg, reps } = {}) {
  await openSet(page, exName, n);
  if (kg !== undefined) { await page.locator("#rps-kg").click(); await typePad(page, kg); await expect(page.locator("#rps-kg")).toHaveValue(String(kg)); }
  if (reps !== undefined) { await page.locator("#rps-in-0").click(); await typePad(page, reps); await expect(page.locator("#rps-in-0")).toHaveValue(String(reps)); }
  await page.locator("#rps-save").click();
  await expect(page.locator("#rps-save")).toBeHidden();
}

export const test = base.extend({
  errors: async ({}, use) => { const list = []; await use(list); expect(list, "uncaught page errors").toEqual([]); },

  openApp: async ({ page, errors }, use) => {
    page.on("pageerror", e => errors.push(e.message));
    const api = { calls: [] };
    // Default API mock = logged-out backend. Override per test with page.route (later routes win).
    await page.route("**/api/**", route => {
      api.calls.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`);
      return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
    });
    await page.clock.install({ time: new Date(NOW) });
    await use(async (seed = {}, { dismissLogin = true } = {}) => {
      await page.addInitScript(s => {
        localStorage.setItem("scheme", "4");
        localStorage.setItem("lang", "th");
        for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
      }, seed);
      await page.goto("/");
      await page.waitForFunction(() => typeof renderHome === "function" && document.querySelector("#v-home .vk"));
      if (dismissLogin) await page.evaluate(() => { document.getElementById("login").hidden = true; });
      return api;
    });
  },
});

export { expect };
