import { test, expect, sets, logOf, YESTERDAY } from "./fixtures.js";

const trained = { gymlog: [logOf(YESTERDAY, { "lat-pulldown": sets(50, 8, 8, 9), squat: sets(60, 5, 5, 5) })] };

test.describe("Today tab: muscle figure + recovery %", () => {
  test("hero shows overall % and 8 muscle rows, lowest recovery first", async ({ page, openApp }) => {
    await openApp(trained);
    const hero = page.locator("#v-home .vk");
    await expect(hero.locator(".vk-ti b")).toHaveText(/พร้อมเล่น \d+%/);
    const pcs = await hero.locator(".vk-r b").evaluateAll(els => els.map(e => parseInt(e.textContent)));
    expect(pcs).toHaveLength(8);
    expect(pcs, "ascending").toEqual([...pcs].sort((a, b) => a - b));
    expect(pcs[0], "trained yesterday → below 100%").toBeLessThan(100);
    expect(pcs.at(-1), "an untouched muscle is fully recovered").toBe(100);
  });

  test("brand-new user: everything recovered, no recovery rows below 100%", async ({ page, openApp }) => {
    await openApp({ gymlog: [] });
    await expect(page.locator("#v-home .vk .vk-ti b")).toHaveText(/พร้อมเล่น 100%/);
    const pcs = await page.locator("#v-home .vk .vk-r b").evaluateAll(els => els.map(e => parseInt(e.textContent)));
    expect(pcs.every(p => p === 100)).toBe(true);
  });

  test("front/back toggle swaps the visible figure", async ({ page, openApp }) => {
    await openApp(trained);
    const front = page.locator("#v-home .vk-F"), back = page.locator("#v-home .vk-B");
    await expect(front).toBeVisible(); await expect(back).toBeHidden();
    await page.locator("#v-home .vk-t [data-side=b]").click();
    await expect(back).toBeVisible(); await expect(front).toBeHidden();
    await page.locator("#v-home .vk-t [data-side=f]").click();
    await expect(front).toBeVisible(); await expect(back).toBeHidden();
  });

  test("next-in-queue program is offered on the hero", async ({ page, openApp }) => {
    await openApp(trained);
    await expect(page.locator("#v-home .vk-pl")).toContainText("เริ่ม Push B");
  });

  test("bottom tabs switch views and nothing throws", async ({ page, openApp }) => {
    await openApp(trained);
    for (const [tab, view] of [["food", "v-food"], ["gym", "v-gym"], ["stats", "v-stats"], ["more", "v-more"], ["home", "v-home"]]) {
      await page.locator(`#tab-${tab}`).click();
      await expect(page.locator(`#${view}`)).toBeVisible();
    }
  });
});
