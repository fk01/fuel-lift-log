import { test, expect, sets, logOf } from "./fixtures.js";

// squat volume: 11/19 = 55×5×2 = 550 · 11/23 lat-pulldown = 50×(8+8+9) = 1250 · 11/25 = 60×5×3 = 900
const history = {
  gymlog: [
    logOf("2026-11-19", { squat: sets(55, 5, 5) }),
    logOf("2026-11-23", { "lat-pulldown": sets(50, 8, 8, 9) }),
    logOf("2026-11-25", { squat: sets(60, 5, 5, 5) }),
  ],
};

const openList = async page => {
  await page.locator("#tab-more").click(); await page.locator('[data-sv-go="hist"]').click();
  await page.locator('#hist-mode [data-m="list"]').dispatchEvent("click");
  return page.locator("#sessions details.log");
};

test.describe("History (Stats tab)", () => {
  test("list shows every saved session, newest first, with volume", async ({ page, openApp }) => {
    await openApp(history);
    const rows = await openList(page);
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0).locator("summary")).toContainText("25");
    await expect(rows.nth(0).locator("summary")).toContainText("900 kg");
    await expect(rows.nth(1).locator("summary")).toContainText("1,250 kg");
    await expect(rows.nth(2).locator("summary")).toContainText("550 kg");
  });

  test("opening a session lists its exercises and sets", async ({ page, openApp }) => {
    await openApp(history);
    const rows = await openList(page);
    await rows.nth(0).locator("summary").click();
    await expect(rows.nth(0).locator("table")).toContainText("Squat");
    await expect(rows.nth(0).locator("table")).toContainText("60×5");
  });

  test("history lives in More (no Stats tab) and renders the list", async ({ page, openApp }) => {
    await openApp(history);
    await expect(page.locator("#tab-stats")).toHaveCount(0);
    await page.locator("#tab-more").click(); await page.locator('[data-sv-go="hist"]').click();
    await expect(page.locator("#sessions")).toBeVisible();
    await expect(page.locator("#hist-mode")).toBeHidden();
    await page.locator("#sv-back").click();
    await expect(page.locator("#v-more")).toBeVisible();
  });

  test("a workout logged just now shows up first in history", async ({ page, openApp }) => {
    await openApp(history);
    await page.locator("#v-home .vk-pl").click();
    await page.locator("#kg-pec-fly-0").click();
    await page.locator('#pad-keys [data-k="1"]').click(); await page.locator('#pad-keys [data-k="0"]').click();   // 0–9 keypad (tab 77): 10 kg
    await page.locator("#pad-done").click();
    await page.locator("#ok-pec-fly-0").check({ force: true });
    await page.locator("#rv-skip").click();
    await page.locator(".wt-fin").click();
    await page.locator("#fin-ok").click();
    await page.locator("#share-modal .m-x").click();
    const rows = await openList(page);
    await expect(rows).toHaveCount(4);
    await expect(rows.first().locator("summary")).toContainText("Push B");
  });

  test("with no history, Stats explains instead of showing zeros", async ({ page, openApp }) => {
    await openApp({ gymlog: [] });
    await page.locator("#tab-more").click(); await page.locator('[data-sv-go="hist"]').click();
    await expect(page.locator("#v-stats .gs-stats")).toContainText("กราฟจะขึ้นหลังเล่น workout แรก");
    await expect(page.locator("#sessions details.log")).toHaveCount(0);
  });
});
