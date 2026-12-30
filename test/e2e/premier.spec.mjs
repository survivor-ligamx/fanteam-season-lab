import { test, expect } from "@playwright/test";

test("Player Lab comparte una comparación y encuentra jugadores fuera del respaldo", async ({ page }) => {
  await page.route("https://**/*", route => route.abort());
  await page.goto("/premier-player-lab.html?players=4700673,4700834&gw=1");
  const cards = page.locator("#compareGrid [data-player-card]");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("Haaland");
  await expect(cards.last()).toContainText("Watkins");
  await expect(page.locator("#labGw")).toHaveValue("1");
  await page.locator("#labSearch").fill("Reiss Nelson");
  await expect(page.locator("#searchResults [data-add='4700617']")).toHaveCount(1);
});

test("avisa si falla el catálogo y se recupera al actualizar", async ({ page }) => {
  await page.route("https://**/*", route => route.abort());
  await page.route("**/src/app/data.js", route => route.fulfill({ status: 503 }), { times: 1 });
  await page.goto("/premier-player-lab.html?gw=1");
  const status = page.locator("#dataStatus span");
  await expect(status).toContainText("Catálogo de respaldo");
  await page.locator("#refreshLab").click();
  await expect(status).toContainText("Modo base");
  await page.locator("#labSearch").fill("Reiss Nelson");
  await expect(page.locator("#searchResults")).toContainText("Reiss Nelson");
});
