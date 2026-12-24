import { test, expect, sets, logOf, openSet, logSet, typePad, YESTERDAY } from "./fixtures.js";

const trained = { gymlog: [logOf(YESTERDAY, { "lat-pulldown": sets(50, 8, 8, 9), squat: sets(60, 5, 5, 5) })] };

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
    const card = page.locator("#exs > .ex", { hasText: "Peck Deck Fly" });
    await expect(card.locator(".st-num")).toHaveCount(5);
    await expect(card.locator(".st-val")).toHaveCount(5);
    await expect(card.locator(".st-num").first()).toBeVisible();
    await expect(card.locator(".st-val").first()).toBeVisible();
    await expect(card.locator(".st-num.done")).toHaveCount(0);
  });

  test("fill kg + reps with the number pad, tick the set → counters update", async ({ page }) => {
    const card = await openSet(page, "Peck Deck Fly");
    await page.locator("#rps-kg").click(); await typePad(page, 15);
    await page.locator("#rps-in-0").click(); await typePad(page, 10);
    await expect(page.locator("#rps-kg")).toHaveValue("15");
    await expect(page.locator("#rps-in-0")).toHaveValue("10");
    await expect(page.locator("#wo-sets")).toHaveText("0");      // nothing counts before Save
    await page.locator("#rps-save").click();
    await expect(card.locator(".st-num").first()).toHaveAttribute("aria-checked", "true");
    await expect(card.locator(".st-val").first()).toHaveText(/^15 kg\s*×\s*10 ครั้ง$/);
    await expect(page.locator("#wo-sets")).toHaveText("1");
    await expect(page.locator("#wo-vol")).toHaveText("150");   // 15 kg × 10
  });

  test("finish with nothing ticked → warning, nothing saved", async ({ page }) => {
    await page.locator(".wt-fin").click();
    await expect(page.locator("#toast")).toContainText("ยังไม่ได้บันทึกเซ็ตไหนเลย");
    expect(await savedLogs(page)).toHaveLength(1);              // only the seeded session
  });

  test("finish saves the session, shows share card, Today recovery drops for trained muscle", async ({ page }) => {
    const chestRow = page.locator("#v-home .vk-r", { hasText: /^อก\s*\d/ });
    await expect(chestRow.locator("b")).toHaveText("100%");

    await logSet(page, "Peck Deck Fly", { kg: 15, reps: 10 });
    await page.locator("#rv-skip").click();                      // dismiss the rest screen
    await page.locator(".wt-fin").click();
    await page.locator("#fin-ok").click();                       // "save what I played" (other exercises untouched)

    await expect(page.locator("#share-modal")).toBeVisible();
    const logs = await savedLogs(page);
    expect(logs).toHaveLength(2);
    expect(logs[1]).toMatchObject({ date: "2026-11-26", prog: "push2", pn: "Push B", ex: { "pec-fly": [{ kg: 15, reps: 10 }] } });
    expect(Object.keys(logs[1].ex)).toEqual(["pec-fly"]);        // unplayed exercises are not saved

    await page.locator("#share-modal .m-x").click();
    await expect(page.locator("#share-modal")).toBeHidden();
    await page.locator("#tab-home").click();
    // chest was just trained → recovery 0%, so it is now the lowest row (the hero re-renders shortly after the tab opens)
    await expect(chestRow.locator("b")).toHaveText("0%");
    await expect(page.locator("#v-home .vk-r").first()).toContainText("อก");
  });

  test("set lines and the Log set sheet: every tap target is big enough and none overlap", async ({ page }) => {
    const check = async (loc, count, minW) => {
      await expect(loc).toHaveCount(count);
      const boxes = await loc.evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; }));
      for (const x of boxes) { expect(x.w).toBeGreaterThanOrEqual(minW); expect(x.h).toBeGreaterThanOrEqual(44); }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], c = boxes[j];
        expect(a.l < c.r - 0.5 && c.l < a.r - 0.5 && a.t < c.b - 0.5 && c.t < a.b - 0.5, `boxes ${i}/${j} overlap`).toBe(false);
      }
    };
    const card = page.locator("#exs > .ex", { hasText: "Peck Deck Fly" });
    await check(card.locator(".st-num, .st-val"), 10, 44);       // 5 sets: number + line
    await openSet(page, "Peck Deck Fly");
    await check(page.locator(".rps-pair .rps-pm"), 4, 44);       // − / + for kg and reps
    await check(page.locator(".rps-pair .rps-pm, .rps-pair .rps-in"), 6, 36);   // − kg + × − reps +
  });
});
