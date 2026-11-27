import { test, expect } from "@playwright/test";
import { ADMIN, login, registerNew } from "./helpers";
import { edb } from "./db";

test("REQ-AUTH-012: uczestnik usuwa konto (z hasłem) — rezerwacja anulowana", async ({ page }) => {
  const u = await registerNew(page, "DoUsun");
  // wcześniejsze testy mogły zapełnić domki — zwalniamy miejsce
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  await edb.house.updateMany({ where: { eventId: ev.id, name: "Domek 14" }, data: { capacity: { increment: 1 } } });
  await page.goto("/e/ozc-2026/mapa");
  await page.getByTestId("house-Domek 14").click();
  const panel = page.getByTestId("house-panel-desktop");
  await panel.getByTestId("accept-terms").check();
  await panel.getByRole("button", { name: "Rezerwuj miejsce" }).click();
  await expect(panel.getByTestId("form-success")).toBeVisible();
  await page.goto("/profil");
  await page.getByLabel("Potwierdź hasłem").fill(u.password);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Usuń konto na zawsze" }).click();
  await expect(page.getByText("Twoje konto zostało usunięte.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Zaloguj" })).toBeVisible();
  const r = await edb.reservation.findFirstOrThrow({ where: { user: { email: { startsWith: "deleted-" } }, house: { name: "Domek 14" } }, orderBy: { createdAt: "desc" } });
  expect(r.status).toBe("CANCELLED");
  expect(await edb.user.count({ where: { email: u.email } })).toBe(0);
});

test("AC-EVT-003: admin duplikuje wydarzenie (mapa, domki, kategorie; bez rezerwacji i aut)", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin");
  const src = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" }, include: { _count: { select: { houses: true, categories: true } } } });
  const card = page.getByTestId("admin-event-ozc-2026");
  await card.getByRole("button", { name: "Duplikuj" }).click();
  await page.getByLabel("Slug").fill("ozc-2027-e2e");
  await page.getByRole("button", { name: "Utwórz kopię" }).click();
  await expect(page).toHaveURL(/\/admin\/e\/[a-z0-9]+$/);
  const copy = await edb.event.findUniqueOrThrow({
    where: { slug: "ozc-2027-e2e" },
    include: { map: true, _count: { select: { houses: true, categories: true, reservations: true, cars: true } } },
  });
  expect(copy.status).toBe("DRAFT");
  expect(copy.name).toBe("OZC 2027");
  expect(copy.map).not.toBeNull();
  expect(copy._count).toMatchObject({ houses: src._count.houses, categories: src._count.categories, reservations: 0, cars: 0 });
});

test("REQ-MAP-002: admin rysuje wielokąt (klik wierzchołków + zamknięcie)", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  await page.goto(`/admin/e/${ev.id}/mapa`);
  const canvas = page.getByTestId("map-editor-canvas");
  await canvas.scrollIntoViewIfNeeded();
  await page.getByTestId("tool-poly").click();
  const b = (await canvas.boundingBox())!;
  const pts = [
    [0.2, 0.02],
    [0.3, 0.02],
    [0.3, 0.09],
    [0.2, 0.09],
  ];
  for (const [x, y] of pts) await page.mouse.click(b.x + b.width * x, b.y + b.height * y);
  await page.getByTestId("finish-polygon").click();
  const form = page.getByTestId("shape-form");
  await form.getByLabel("Nazwa / numer").fill("Domek W");
  await page.getByTestId("save-map").click();
  await expect(page.getByTestId("map-saved")).toBeVisible();
  const h = await edb.house.findFirstOrThrow({ where: { eventId: ev.id, name: "Domek W" } });
  expect((h.shape as number[][]).length).toBe(4);
});
