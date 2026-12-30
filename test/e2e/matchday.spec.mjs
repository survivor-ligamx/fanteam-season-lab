import { test, expect } from "@playwright/test";

const link = "/premier-player-lab.html?players=4700673,4700834&gw=1";
test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", (route) => route.abort());
});
for (const width of [320, 390, 768, 1024, 1440]) {
  test(`Comparador, tablas, fuentes y radar a ${width}px`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto(link);
    const fits = async (label) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, label).toBeLessThanOrEqual(0);
    };
    await expect(page.locator(".md-main")).toHaveCount(2);
    await expect(page.locator("#refreshLab")).toBeVisible();
    await fits("Cara a cara");
    const points = page.locator(".md-main strong").first();
    const initial = await points.innerText();
    await page.locator("[data-range=h3]").click();
    await expect(points).not.toHaveText(initial);
    await page.locator('[data-week="2"]').click();
    await expect(page.locator(".md-detail small").first()).toContainText("J2");
    await page.locator("#labGw").selectOption("38");
    await expect(page.locator("[data-week]")).toHaveCount(1);
    for (const view of ["tables", "team", "sources", "duel"]) {
      await page.locator(`[data-view="${view}"]`).click();
      await expect(page.locator(`[data-view="${view}"]`)).toHaveAttribute("aria-pressed", "true");
      await fits(view);
    }
    await page.goto("/premier-radar.html");
    await expect(page.locator(".ranking-row")).toHaveCount(20);
    await page.locator(".ranking-row").nth(1).click();
    await expect(page.locator(".ranking-row").nth(1)).toHaveClass(/active/);
    await fits("Radar");
    expect(errors).toEqual([]);
  });
}
test("Añadir, quitar, restablecer y compartir una selección vacía", async ({ page }) => {
  await page.goto(link);
  const cards = page.locator("[data-player-card]");
  await expect(cards).toHaveCount(2);
  await page.locator("#labSearch").fill("Reiss Nelson");
  await page.locator('#searchResults [data-add="4700617"]').click();
  await expect(cards).toHaveCount(3);
  await expect(page).toHaveURL(/4700617/);
  await page.locator('[data-remove="4700617"]').click();
  await expect(cards).toHaveCount(2);
  await page.locator("#resetFilters").click();
  await expect(page.locator("#labSearch")).toHaveValue("");
  await page.locator("#clearComparison").click();
  await page.reload();
  await expect(page.locator("#compareGrid")).toContainText("primer jugador");
  await expect(cards).toHaveCount(0);
});
