import { test, expect } from "@playwright/test";
import { ADMIN, USER_PASSWORD, login } from "./helpers";

test("AC-MAP-001: admin rysuje prostokąt, zapisuje — domek pojawia się na mapie uczestnika", async ({ page, browser }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin");
  await page.getByRole("link", { name: "OZC 2026", exact: true }).click();
  await page.getByRole("link", { name: "Mapa i domki" }).click();
  const canvas = page.getByTestId("map-editor-canvas");
  await expect(canvas).toBeVisible();
  await page.getByTestId("tool-rect").click();
  const box = (await canvas.boundingBox())!;
  // pusty obszar mapy (prawy dolny róg nad jeziorem — lewa część)
  const x0 = box.x + box.width * 0.66;
  const y0 = box.y + box.height * 0.62;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + box.width * 0.06, y0 + box.height * 0.08, { steps: 5 });
  await page.mouse.up();
  const form = page.getByTestId("shape-form");
  await expect(form).toBeVisible();
  await form.getByLabel("Nazwa / numer").fill("Domek 77");
  await form.getByLabel("Liczba slotów").fill("6");
  await page.getByTestId("save-map").click();
  await expect(page.getByTestId("map-saved")).toContainText("Zapisano mapę (16 domków)");

  // uczestnik — desktop i telefon
  const p = await (await browser.newContext()).newPage();
  await p.goto("/e/ozc-2026/mapa");
  const house = p.getByTestId("house-Domek 77");
  await expect(house).toHaveAttribute("data-state", "free");
  await expect(house).toHaveAccessibleName(/Domek 77: wolny, wolne 6 z 6/);
});

test("AC-MAP-002: zmniejszenie pojemności poniżej zajętych odrzucone", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin");
  await page.getByRole("link", { name: "OZC 2026", exact: true }).click();
  await page.getByRole("link", { name: "Mapa i domki" }).click();
  const row = page.getByTestId("house-table").locator("tr", { has: page.locator('input[value="Domek 7"]') });
  await row.getByLabel("Sloty").fill("1");
  await page.getByTestId("save-map").click();
  await expect(page.getByTestId("map-error")).toContainText("Zajęte 2 miejsca");
});

test("AC-MAP-003: pełny domek oznaczony, „Rezerwuj” nieaktywne", async ({ page }) => {
  await login(page, "marek@ozc.local", USER_PASSWORD);
  await page.goto("/e/ozc-2026/mapa");
  const d3 = page.getByTestId("house-Domek 3");
  await expect(d3).toHaveAttribute("data-state", "full");
  await d3.click();
  await expect(page.getByTestId("house-panel-desktop").getByTestId("reserve-button")).toBeDisabled();
  await expect(page.getByTestId("house-panel-desktop").getByTestId("reserve-disabled-reason")).toContainText("Brak wolnych miejsc");
});

test("AC-MAP-005: gość widzi obłożenie bez nicków; „Rezerwuj” → logowanie → powrót do domku", async ({ page }) => {
  await page.goto("/e/ozc-2026/mapa");
  await page.getByTestId("house-Domek 7").click();
  const panel = page.getByTestId("house-panel-desktop");
  await expect(panel.getByTestId("occupants-hidden")).toContainText("Zajęte 2 z 4");
  await expect(panel).not.toContainText("Bambo");
  await panel.getByTestId("reserve-login").click();
  await expect(page).toHaveURL(/logowanie\?next=/);
  await page.getByLabel("E-mail").fill("zosia@ozc.local");
  await page.getByLabel("Hasło").fill(USER_PASSWORD);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/e\/ozc-2026\/mapa\?house=/);
  await expect(page.getByTestId("house-panel-desktop").getByRole("heading", { name: "Domek 7" })).toBeVisible();
});

test("AC-MAP-006: zalogowany widzi Bambo, Kizior, wolne, wolne — bez e-maili i nazwisk", async ({ page }) => {
  await login(page, "turbo@ozc.local", USER_PASSWORD);
  await page.goto("/e/ozc-2026/mapa");
  await page.getByTestId("house-Domek 7").click();
  const list = page.getByTestId("house-panel-desktop").getByTestId("house-occupants");
  await expect(list.locator("li")).toHaveText(["Bambo", "Kizior", "wolne", "wolne"]);
  const html = await page.content();
  expect(html).not.toContain("bambo@ozc.local");
  expect(html).not.toContain("Bambowski");
});

test("REQ-MAP-024: widok listy z filtrem wolnych", async ({ page }) => {
  await page.goto("/e/ozc-2026/mapa");
  await page.getByRole("tab", { name: "Lista" }).click();
  await expect(page.getByTestId("list-house-Domek 3")).toBeVisible();
  await page.getByTestId("only-free").check();
  await expect(page.getByTestId("list-house-Domek 3")).toHaveCount(0);
  await expect(page.getByTestId("list-house-Domek 15")).toHaveCount(0);
  await expect(page.getByTestId("list-house-Domek 1")).toBeVisible();
});

test("REQ-MAP-022: deep link ?house= otwiera panel", async ({ page }) => {
  await page.goto("/e/ozc-2026/mapa");
  await page.getByTestId("house-Domek 4").click();
  await expect(page).toHaveURL(/house=/);
  const url = page.url();
  await page.goto(url);
  await expect(page.getByTestId("house-panel-desktop").getByRole("heading", { name: "Domek 4" })).toBeVisible();
});

test("AC-MAP-004 @mobile: tap domku otwiera bottom sheet bez przeładowania", async ({ page }) => {
  await page.goto("/e/ozc-2026/mapa");
  await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 42));
  await page.getByTestId("house-Domek 5").tap();
  const sheet = page.getByTestId("house-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("heading", { name: "Domek 5" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(42);
  const vw = page.viewportSize()!.width;
  expect(vw).toBe(375);
  const box = (await sheet.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(375);
});
