import { test, expect, sets, logOf, YESTERDAY } from "./fixtures.js";

const trained = { gymlog: [logOf(YESTERDAY, { "lat-pulldown": sets(50, 8, 8, 9), squat: sets(60, 5, 5, 5) })] };

// number pad: kg uses +/- steps, reps uses chips (a chip commits and closes the pad)
async function setKg(page, id, ...steps) {
  await page.locator(`#${id}`).click();
  for (const d of steps) await page.locator(`#pad-steps button[data-d="${d}"]`).click();
  await page.locator("#pad-done").click();
}
async function setReps(page, id, n) {
  await page.locator(`#${id}`).click();
  await page.locator(`#pad-chips button[data-v="${n}"]`).click();
  if (await page.locator("#pad").isVisible()) await page.locator("#pad-done").click();
}
const savedLogs = page => page.evaluate(() => JSON.parse(localStorage.getItem("gymlog")));

test.describe("Log a workout", () => {
  test.beforeEach(async ({ page, openApp }) => {
    await openApp(trained);
    await page.locator("#v-home .vk-pl").click();            // "▶ เริ่ม Push B"
    await expect(page.locator("#wo-top")).toBeVisible();
  });

  test("start from Today: workout screen with exercises and empty counters", async ({ page }) => {
    await expect(page).toHaveURL(/#gym$/);
    await expect(page.locator("#wo-sets")).toHaveText("0");
    await expect(page.locator("#wo-vol")).toHaveText("0");
    await expect(page.locator("#kg-pec-fly-0")).toBeVisible();
  });

  test("fill kg + reps with the number pad, tick the set → counters update", async ({ page }) => {
    await setKg(page, "kg-pec-fly-0", 10, 5);
    await setReps(page, "rp-pec-fly-0", 10);
    await expect(page.locator("#kg-pec-fly-0")).toHaveValue("15");
    await expect(page.locator("#rp-pec-fly-0")).toHaveValue("10");
    await page.locator("#ok-pec-fly-0").check({ force: true });
    await expect(page.locator("#wo-sets")).toHaveText("1");
    await expect(page.locator("#wo-vol")).toHaveText("150");   // 15 kg × 10
  });

  test("finish with nothing ticked → warning, nothing saved", async ({ page }) => {
    await page.locator(".wt-fin").click();
    await expect(page.locator("#toast")).toContainText("ยังไม่ได้ติ๊กเซ็ตไหนเลย");
    expect(await savedLogs(page)).toHaveLength(1);              // only the seeded session
  });

  test("finish saves the session, shows share card, Today recovery drops for trained muscle", async ({ page }) => {
    const chestRow = page.locator("#v-home .vk-r", { hasText: /^อก\s*\d/ });
    await expect(chestRow.locator("b")).toHaveText("100%");

    await setKg(page, "kg-pec-fly-0", 10, 5);
    await setReps(page, "rp-pec-fly-0", 10);
    await page.locator("#ok-pec-fly-0").check({ force: true });
    await page.locator("#rv-skip").click();                      // dismiss the rest screen
    await page.locator(".wt-fin").click();
    await page.locator("#fin-ok").click();                       // "save what I played" (other exercises untouched)

    await expect(page.locator("#share-modal")).toBeVisible();
    const logs = await savedLogs(page);
    expect(logs).toHaveLength(2);
    expect(logs[1]).toMatchObject({ date: "2026-11-26", prog: "push2", pn: "Push B", ex: { "pec-fly": [{ kg: 15, reps: 10 }] } });
    expect(Object.keys(logs[1].ex)).toEqual(["pec-fly"]);        // unplayed exercises are not saved

    await page.locator("#share-close").click();
    await expect(page.locator("#share-modal")).toBeHidden();
    await page.locator("#tab-home").click();
    // chest was just trained → recovery 0%, so it is now the lowest row (the hero re-renders shortly after the tab opens)
    await expect(chestRow.locator("b")).toHaveText("0%");
    await expect(page.locator("#v-home .vk-r").first()).toContainText("อก");
  });
});
