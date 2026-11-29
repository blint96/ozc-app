import { test, expect, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { ADMIN, login, registerNew, uniq } from "./helpers";
import { edb } from "./db";

const jpeg = (color: string) => sharp({ create: { width: 1200, height: 800, channels: 3, background: color } }).jpeg().toBuffer();

async function adminPage(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, ADMIN.email, ADMIN.password);
  return page;
}

test("AC-CAR-005/008/009/010: zgłoszenie → akceptacja → edycja → cofnięcie → ponowna akceptacja", async ({ page, browser }) => {
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  const name = uniq("Polonez ").slice(0, 30);

  // --- uczestnik zgłasza auto (REQ-CAR-008)
  await registerNew(page, "Kierowca");
  await page.goto("/e/ozc-2026/auta");
  await page.getByTestId("submit-car-cta").click();
  await expect(page).toHaveURL(/\/moje-auto$/);
  await page.getByLabel("Nazwa auta").fill(name);
  await page.getByLabel("Rocznik").fill("1989");
  await page.getByRole("button", { name: "Zgłoś auto i dodaj zdjęcia" }).click();
  await expect(page).toHaveURL(/moje-auto\?nowe=1/);
  await expect(page.getByTestId("my-car-status")).toContainText("oczekuje");

  const files = await Promise.all(["#aa0000", "#00aa00", "#0000aa"].map(async (c, i) => ({ name: `auto${i}.jpg`, mimeType: "image/jpeg", buffer: await jpeg(c) })));
  await page.getByTestId("photo-input").setInputFiles(files);
  await expect(page.getByTestId("photo-item")).toHaveCount(3, { timeout: 30_000 });
  await expect(page.getByTestId("photo-item").first()).toContainText("główne");

  // --- AC-CAR-005: niepubliczne
  const car = await edb.car.findFirstOrThrow({ where: { eventId: ev.id, name } });
  expect(car.approval).toBe("PENDING");
  await page.goto("/e/ozc-2026/auta");
  await expect(page.getByTestId("car-grid")).toBeVisible();
  await expect(page.getByTestId(`car-${name}`)).toHaveCount(0);
  expect((await page.goto(`/e/ozc-2026/auta/${car.id}`))?.status()).toBe(404);
  await page.goto("/e/ozc-2026/glosowanie");
  await expect(page.getByTestId("vote-car-Toyota Supra MK4")).toBeVisible();
  await expect(page.getByTestId(`vote-car-${name}`)).toHaveCount(0);

  // --- AC-CAR-008: admin akceptuje z zakładki „Do akceptacji” (licznik na pulpicie)
  const admin = await adminPage(browser);
  await admin.goto("/admin");
  await expect(admin.getByTestId("pending-cars-ozc-2026")).toBeVisible();
  await admin.getByTestId("pending-cars-ozc-2026").click();
  await expect(admin.getByTestId("tab-pending")).toHaveAttribute("aria-current", "page");
  await admin.getByTestId(`admin-car-${name}`).getByRole("link", { name }).click();
  await admin.getByTestId("approve-car").click();
  await expect(admin.getByTestId("approval-panel")).toContainText("zaakceptowane");

  await page.goto("/e/ozc-2026/auta");
  await expect(page.getByTestId(`car-${name}`)).toBeVisible();
  await page.goto("/e/ozc-2026/glosowanie");
  await expect(page.getByTestId(`vote-car-${name}`)).toBeVisible();

  // --- AC-CAR-009: edycja nie cofa akceptacji
  const renamed = `${name} GT`;
  await page.goto("/e/ozc-2026/moje-auto");
  await page.getByLabel("Nazwa auta").fill(renamed);
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();
  await expect(page.getByTestId("form-success")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("my-car-status")).toContainText("zaakceptowane");
  await page.goto("/e/ozc-2026/auta");
  await expect(page.getByTestId(`car-${renamed}`)).toBeVisible();

  // --- AC-CAR-010: cofnięcie akceptacji z powodem (głosy zostają)
  const cat = await edb.votingCategory.findFirstOrThrow({ where: { eventId: ev.id } });
  const voter = await edb.user.findFirstOrThrow({ where: { nickname: "Bambo" } });
  await edb.vote.upsert({
    where: { userId_categoryId: { userId: voter.id, categoryId: cat.id } },
    create: { userId: voter.id, categoryId: cat.id, carId: car.id },
    update: { carId: car.id },
  });
  await admin.reload();
  admin.once("dialog", (d) => d.accept());
  await admin.getByLabel(/Powód/).fill("Zdjęcia nie przedstawiają auta");
  await admin.getByTestId("revoke-car").click();
  await expect(admin.getByTestId("approval-panel")).toContainText("akceptacja cofnięta");

  await page.goto("/e/ozc-2026/auta");
  await expect(page.getByTestId("car-grid")).toBeVisible();
  await expect(page.getByTestId(`car-${renamed}`)).toHaveCount(0);
  await page.goto("/e/ozc-2026/moje-auto");
  await expect(page.getByTestId("revoke-reason")).toContainText("Zdjęcia nie przedstawiają auta");
  expect(await edb.vote.count({ where: { carId: car.id } })).toBe(1);

  // --- ponowna akceptacja
  await admin.getByTestId("approve-car").click();
  await expect(admin.getByTestId("approval-panel")).toContainText("zaakceptowane");
  await page.goto("/e/ozc-2026/auta");
  await expect(page.getByTestId(`car-${renamed}`)).toBeVisible();
  await admin.context().close();
});

test("AC-CAR-007: przy wyłączonych zgłoszeniach brak formularza i linku", async ({ page }) => {
  await edb.event.update({ where: { slug: "ozc-2026" }, data: { carSubmissionsEnabled: false } });
  try {
    await registerNew(page, "BezAuta");
    await page.goto("/e/ozc-2026/moje-auto");
    await expect(page.getByTestId("submissions-closed")).toBeVisible();
    await page.goto("/e/ozc-2026/auta");
    await expect(page.getByTestId("submit-car-cta")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Moje auto" })).toHaveCount(0);
  } finally {
    await edb.event.update({ where: { slug: "ozc-2026" }, data: { carSubmissionsEnabled: true } });
  }
});
