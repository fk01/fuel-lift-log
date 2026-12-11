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

  test("Thai headings never show i18n keys (สร้าง_h / วันนี้_e / วันนี้_t)", async ({ page, openApp }) => {
    await openApp(trained);
    for (const v of ["home", "food", "gym"]) {
      await page.evaluate(x => show(x), v);
      const txt = await page.locator(`#v-${v} .hq-hello b`).first().textContent();
      expect(txt, v).not.toMatch(/_[a-z]/);
    }
    expect(await page.evaluate(() => [t("สร้าง_h"), t("วันนี้_e"), t("ถัดไป_n"), t("a_b")])).toEqual(["สร้าง", "วันนี้", "ถัดไป", "a_b"]);
  });
});
