import { test, expect } from "./fixtures.js";

test("logged-out backend (401) → login dialog is shown and the app does not crash", async ({ page, openApp }) => {
  const api = await openApp({}, { dismissLogin: false });
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#acct-email")).toHaveCount(0);   // Google only; the email form is on the test site alone
  expect(api.calls.some(c => c.startsWith("GET /api/docs"))).toBe(true);
});
