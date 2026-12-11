import { test, expect } from "./fixtures.js";

// Explore is abandoned: no "share to community" entry points (link / image share stay).
test.describe("Community share removed", () => {
  test("program ••• menu has link share but no community share", async ({ page, openApp }) => {
    await openApp({});
    await page.evaluate(() => show("more"));
    await page.locator("#pm-open").click();
    await page.locator(".pm-more").first().click();
    await expect(page.locator('[data-m="share"]')).toBeVisible();
    await expect(page.locator('[data-m="pub"]')).toHaveCount(0);
  });

  test("location edit sheet keeps 'share gym' but has no community share", async ({ page, openApp }) => {
    await openApp({});
    await page.evaluate(() => show("more"));
    await page.locator("#loc-open").click();
    await page.locator("button.menu-row[data-pl]").first().click();
    await expect(page.locator("[data-lshare]")).toHaveCount(1);
    await expect(page.locator("[data-lpub]")).toHaveCount(0);
  });

  test("onboarding bio placeholder no longer mentions Explore", async () => {
    const fs = await import("node:fs");
    expect(fs.readFileSync("public/js/onboarding.js", "utf8")).not.toMatch(/คนอื่นเห็นใน Explore|shown in Explore/);
  });
});
