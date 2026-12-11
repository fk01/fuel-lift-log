// Shared fixtures. `openApp(seed)` loads the app with a pinned clock (Thu 2026-11-26 10:00, local),
// localStorage seeded before first paint, /api/* mocked, login dialog dismissed.
// Every test also fails on uncaught page errors.
import { test as base, expect } from "@playwright/test";

export const NOW = "2026-11-26T10:00:00";
export const YESTERDAY = "2026-11-25";

// one set = {kg, reps, ok:true}
export const sets = (kg, ...reps) => reps.map(r => ({ kg, reps: r, ok: true }));
export const logOf = (date, ex, prog = "pull") => ({ date, prog, ex });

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
