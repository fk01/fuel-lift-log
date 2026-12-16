import { test, expect, sets, logOf, YESTERDAY } from "./fixtures.js";

test.describe("Rest screen", () => {
  test.beforeEach(async ({ page, openApp }) => {
    await openApp({ gymlog: [logOf(YESTERDAY, { squat: sets(60, 5) })] });
    await page.locator("#v-home .vk-pl").click();
    await page.locator("#kg-pec-fly-0").click();
    await page.locator('#pad-keys [data-k="1"]').click(); await page.locator('#pad-keys [data-k="0"]').click();   // 0–9 keypad (tab 77): 10 kg
    await page.locator("#pad-done").click();
    await page.locator("#ok-pec-fly-0").check({ force: true });
  });

  test("ticking a set opens the rest screen with this exercise's rest time and what's next", async ({ page }) => {
    await expect(page.locator("#rest")).toBeVisible();
    await expect(page.locator(".rv-big")).toHaveText("1:30");     // Peck Deck Fly rest = 1:30
    await expect(page.locator("#rv-next")).toContainText("Peck Deck Fly");
    await expect(page.locator("#rv-next")).toContainText(/เซ็ต 2$/);    // next = set 2
  });

  test("−15s / +15s adjust the countdown", async ({ page }) => {
    await page.locator("#rv-plus").click();
    await expect.poll(() => page.locator(".rv-big").textContent()).toMatch(/^1:4[45]$/);
    await page.locator("#rv-minus").click();
    await page.locator("#rv-minus").click();
    await expect.poll(() => page.locator(".rv-big").textContent()).toMatch(/^1:1[45]$/);
  });

  test("countdown runs down to 'Go!' when time passes", async ({ page }) => {
    await page.clock.fastForward(95_000);
    await expect(page.locator(".rv-big")).toHaveText("ไปต่อ!");
  });

  test("Skip closes the rest screen and keeps the logged set", async ({ page }) => {
    await page.locator("#rv-skip").click();
    await expect(page.locator("#rest")).toBeHidden();
    await expect(page.locator("#wo-sets")).toHaveText("1");
  });
});
