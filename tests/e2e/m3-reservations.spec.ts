import { test, expect, type Page } from "@playwright/test";
import { ADMIN, login, registerNew } from "./helpers";
import { edb } from "./db";

async function openHouse(page: Page, name: string) {
  await page.goto("/e/ozc-2026/mapa");
  await page.getByTestId(`house-${name}`).click();
  return page.getByTestId("house-panel-desktop");
}

test("AC-RES-001: rezerwacja slotu — CONFIRMED, licznik spada, nick widoczny", async ({ page }) => {
  const u = await registerNew(page);
  const panel = await openHouse(page, "Domek 2");
  await expect(panel.getByTestId("house-slots")).toContainText("Wolne miejsca: 4 z 4");
  await panel.getByLabel("Uwagi (opcjonalnie)").fill("Przyjadę w sobotę");
  await panel.getByRole("button", { name: "Rezerwuj miejsce" }).click();
  await expect(panel).toContainText("Musisz zaakceptować regulamin wydarzenia");
  await panel.getByTestId("accept-terms").check();
  await panel.getByRole("button", { name: "Rezerwuj miejsce" }).click();
  await expect(panel.getByTestId("form-success")).toContainText("Zarezerwowano");
  await expect(page.getByTestId("house-Domek 2")).toHaveAttribute("data-mine", "true");
  await expect(page.getByTestId("house-Domek 2")).toHaveAttribute("data-state", "partial");
  await page.goto("/e/ozc-2026/moja-rezerwacja");
  await expect(page.getByTestId("my-reservation")).toContainText("Domek 2");
  await expect(page.getByTestId("my-reservation")).toContainText("Przyjadę w sobotę");
  const r = await edb.reservation.findFirstOrThrow({ where: { user: { nickname: u.nick } } });
  expect(r.status).toBe("CONFIRMED");
});

test("AC-RES-004 + REQ-RES-006: przy aktywnej rezerwacji system proponuje przeniesienie", async ({ page }) => {
  await registerNew(page);
  let panel = await openHouse(page, "Domek 9");
  await panel.getByTestId("accept-terms").check();
  await panel.getByRole("button", { name: "Rezerwuj miejsce" }).click();
  await expect(panel.getByTestId("form-success")).toBeVisible();
  panel = await openHouse(page, "Domek 10");
  await expect(panel.getByTestId("move-button")).toHaveText("Przenieś się do tego domku");
  page.once("dialog", (d) => d.accept());
  await panel.getByTestId("move-button").click();
  await expect(panel.getByTestId("form-success")).toContainText("Przeniesiono");
  await expect(page.getByTestId("house-Domek 10")).toHaveAttribute("data-mine", "true");
  await expect(page.getByTestId("house-Domek 9")).not.toHaveAttribute("data-mine", "true");
});

test("AC-RES-006: przeniesienie do pełnego domku — błąd, stara rezerwacja zostaje", async ({ page, browser }) => {
  const u = await registerNew(page);
  let panel = await openHouse(page, "Domek 12");
  await panel.getByTestId("accept-terms").check();
  await panel.getByRole("button", { name: "Rezerwuj miejsce" }).click();
  await expect(panel.getByTestId("form-success")).toBeVisible();
  // ktoś inny zajmuje ostatni slot w Domku 11 (3 sloty) zanim klikniemy
  panel = await openHouse(page, "Domek 11");
  await expect(panel.getByTestId("move-button")).toBeVisible();
  const house11 = await edb.house.findFirstOrThrow({ where: { name: "Domek 11", event: { slug: "ozc-2026" } } });
  const free = house11.capacity - (await edb.reservation.count({ where: { houseId: house11.id, status: "CONFIRMED" } }));
  for (let i = 0; i < free; i++) {
    await edb.reservation.create({ data: { eventId: house11.eventId, houseId: house11.id, contactName: `Wypełniacz ${i}` } });
  }
  page.once("dialog", (d) => d.accept());
  await panel.getByTestId("move-button").click();
  await expect(panel.getByTestId("form-error")).toContainText("Ktoś był szybszy");
  const r = await edb.reservation.findFirstOrThrow({ where: { user: { nickname: u.nick }, status: "CONFIRMED" }, include: { house: true } });
  expect(r.house.name).toBe("Domek 12");
  expect(browser).toBeTruthy();
});

test("AC-RES-008 / REQ-RES-005: anulowanie zwalnia slot", async ({ page }) => {
  await registerNew(page);
  let panel = await openHouse(page, "Domek 13");
  const before = await panel.getByTestId("house-slots").textContent();
  await panel.getByTestId("accept-terms").check();
  await panel.getByRole("button", { name: "Rezerwuj miejsce" }).click();
  await expect(panel.getByTestId("form-success")).toBeVisible();
  await page.goto("/e/ozc-2026/moja-rezerwacja");
  page.once("dialog", (d) => d.accept());
  await page.getByTestId("cancel-button").click();
  await expect(page.getByTestId("form-success")).toContainText("anulowana");
  panel = await openHouse(page, "Domek 13");
  await expect(panel.getByTestId("house-slots")).toHaveText(before!);
});

test("AC-RES-005: po terminie anulowania przycisk nieaktywny", async ({ page }) => {
  const ev = await edb.event.create({
    data: {
      slug: `po-terminie-${Date.now()}`,
      name: "Zlot po terminie",
      status: "PUBLISHED",
      startsAt: new Date(Date.now() + 10 * 86400000),
      endsAt: new Date(Date.now() + 11 * 86400000),
      reservationOpensAt: new Date(Date.now() - 5 * 86400000),
      reservationClosesAt: new Date(Date.now() + 5 * 86400000),
      cancellationDeadline: new Date(Date.now() - 86400000),
    },
  });
  const house = await edb.house.create({ data: { eventId: ev.id, name: "D1", capacity: 2, shape: [[0, 0], [0.1, 0], [0.1, 0.1]] } });
  const u = await registerNew(page);
  const user = await edb.user.findUniqueOrThrow({ where: { email: u.email } });
  await edb.reservation.create({ data: { eventId: ev.id, houseId: house.id, userId: user.id } });
  await page.goto(`/e/${ev.slug}/moja-rezerwacja`);
  await expect(page.getByTestId("cancel-button")).toBeDisabled();
  await expect(page.getByTestId("cancel-disabled")).toContainText("skontaktuj się z organizatorem");
});

test("AC-EVT-002: przed otwarciem zapisów „Rezerwuj” nieaktywne z datą", async ({ page }) => {
  const ev = await edb.event.create({
    data: {
      slug: `przed-zapisami-${Date.now()}`,
      name: "Zlot przed zapisami",
      status: "PUBLISHED",
      startsAt: new Date(Date.now() + 100 * 86400000),
      endsAt: new Date(Date.now() + 101 * 86400000),
      reservationOpensAt: new Date("2030-03-01T19:00:00Z"),
    },
  });
  await edb.siteMap.create({ data: { eventId: ev.id, imagePath: "none.webp", width: 100, height: 100 } });
  await edb.house.create({ data: { eventId: ev.id, name: "Domek A", capacity: 2, shape: [[0.1, 0.1], [0.5, 0.1], [0.5, 0.5]] } });
  await registerNew(page);
  await page.goto(`/e/${ev.slug}/mapa`);
  await page.getByTestId("house-Domek A").click();
  const panel = page.getByTestId("house-panel-desktop");
  await expect(panel.getByTestId("reserve-button")).toBeDisabled();
  await expect(panel.getByTestId("reserve-disabled-reason")).toHaveText("Zapisy od 1 marca 2030, 20:00");
});

test("REQ-RES-007/008/010: admin filtruje, oznacza wpłatę, przenosi, dodaje ręcznie", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  await page.goto(`/admin/e/${ev.id}/rezerwacje`);
  await expect(page.getByTestId("res-summary")).toContainText("Zajęte sloty");
  await page.getByLabel("Szukaj").fill("Kizior");
  await page.getByRole("button", { name: "Filtruj" }).click();
  const row = page.getByTestId("res-row-Kizior");
  await expect(row).toBeVisible();
  await expect(page.getByTestId("res-table").locator("tbody tr")).toHaveCount(1);
  await row.getByTestId("toggle-paid").click();
  await expect(row).toContainText("opłacona");
  await expect(row.getByTestId("toggle-paid")).toHaveText("Cofnij wpłatę");
  // przeniesienie
  await row.getByRole("button", { name: "Przenieś" }).click();
  await row.getByLabel("Nowy domek").selectOption({ label: "Domek 4 (6 wolne)" });
  await row.getByRole("button", { name: "OK" }).click();
  await expect(row.locator("td").first()).toHaveText("Domek 4");
  // ręczna rezerwacja
  await page.goto(`/admin/e/${ev.id}/rezerwacje`);
  await page.locator("#houseId").selectOption({ label: "Domek 5 (6 wolne)" });
  await page.getByLabel("Podpis (widoczny w domku)").fill("Szwagier Zenek");
  await page.getByRole("button", { name: "Dodaj rezerwację" }).click();
  await expect(page.getByTestId("form-success")).toContainText("Szwagier Zenek");
  await expect(page.getByTestId("res-row-Szwagier Zenek")).toBeVisible();
  await expect(page.getByTestId("audit-log")).toContainText("dodał(a) rezerwację ręczną");
});

test("AC-RES-007: eksport CSV — UTF-8 z BOM, 1 wiersz na rezerwację", async ({ page }) => {
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  // dobijamy do ≥ 50 rezerwacji ręcznymi wpisami
  const houses = await edb.house.findMany({ where: { eventId: ev.id, active: true } });
  let count = await edb.reservation.count({ where: { eventId: ev.id, status: "CONFIRMED" } });
  for (const h of houses) {
    let taken = await edb.reservation.count({ where: { houseId: h.id, status: "CONFIRMED" } });
    while (taken < h.capacity && count < 50) {
      await edb.reservation.create({ data: { eventId: ev.id, houseId: h.id, contactName: `Gość Żółć ${count}` } });
      taken++;
      count++;
    }
  }
  expect(count).toBeGreaterThanOrEqual(50);
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto(`/admin/e/${ev.id}/rezerwacje`);
  const dl = page.waitForEvent("download");
  await page.getByTestId("export-csv").click();
  const file = await dl;
  expect(file.suggestedFilename()).toBe("rezerwacje-ozc-2026.csv");
  const buf = Buffer.from(await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c)));
  expect([...buf.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const text = buf.toString("utf8");
  const lines = text.trim().split("\r\n");
  expect(lines[0]).toContain("Domek;Nick;Imię;Nazwisko;E-mail;Telefon;Płatność");
  expect(lines.length - 1).toBe(await edb.reservation.count({ where: { eventId: ev.id, status: "CONFIRMED" } }));
  expect(text).toContain("Gość Żółć");
});

test("AC-AUTH-008: uczestnik wołający endpoint admina dostaje 403", async ({ page }) => {
  await registerNew(page);
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  const res = await page.request.get(`/admin/e/${ev.id}/rezerwacje/export.csv`);
  expect(res.status()).toBe(403);
});
