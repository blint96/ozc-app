import { test, expect } from "@playwright/test";
import path from "node:path";
import sharp from "sharp";
import { ADMIN, login, registerNew } from "./helpers";
import { edb } from "./db";

async function jpeg(color: string, gps = false) {
  let img = sharp({ create: { width: 2400, height: 1600, channels: 3, background: color } }).jpeg();
  if (gps) img = img.withExif({ IFD0: { Make: "PhoneMaker" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "52/1 13/1 0/1" } });
  return img.toBuffer();
}

test("AC-CAR-001/002/003: admin dodaje auto i 6 zdjęć (drag & drop), pierwsze główne; GPS usunięty; .exe odrzucony", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  await page.goto(`/admin/e/${ev.id}/auta/nowe`);
  await page.getByLabel("Nazwa auta").fill("Lancia Delta Integrale");
  await page.getByLabel("Numer startowy").fill("42");
  await page.getByLabel("Rocznik").fill("1992");
  await page.getByRole("button", { name: "Dodaj auto i przejdź do zdjęć" }).click();
  await expect(page).toHaveURL(/auta\/[a-z0-9]+\?nowe=1/);

  // drag & drop 6 plików na strefę
  const colors = ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#00ffff", "#ff00ff"];
  const files = await Promise.all(colors.map(async (c, i) => ({ name: `foto${i + 1}.jpg`, mimeType: "image/jpeg", buffer: await jpeg(c, i === 0) })));
  const dataTransfer = await page.evaluateHandle(
    (fs) => {
      const dt = new DataTransfer();
      for (const f of fs) dt.items.add(new File([new Uint8Array(f.data)], f.name, { type: f.mimeType }));
      return dt;
    },
    files.map((f) => ({ name: f.name, mimeType: f.mimeType, data: [...f.buffer] })),
  );
  await page.getByTestId("photo-dropzone").dispatchEvent("drop", { dataTransfer });
  await expect(page.getByTestId("photo-item")).toHaveCount(6, { timeout: 30_000 });
  await expect(page.getByTestId("photo-item").first()).toContainText("główne");

  // .exe przemianowany na .jpg
  await page.getByTestId("photo-input").setInputFiles({ name: "wirus.jpg", mimeType: "image/jpeg", buffer: Buffer.concat([Buffer.from("MZ"), Buffer.alloc(2048, 1)]) });
  await expect(page.getByTestId("photo-errors")).toContainText("wirus.jpg: Nieprawidłowy plik");
  await expect(page.getByTestId("photo-item")).toHaveCount(6);

  // HEIC z telefonu
  await page.getByTestId("photo-input").setInputFiles(path.join(__dirname, "../fixtures/sample.heic"));
  await expect(page.getByTestId("photo-item")).toHaveCount(7, { timeout: 30_000 });

  const car = await edb.car.findFirstOrThrow({ where: { name: "Lancia Delta Integrale" }, include: { photos: { orderBy: { sortOrder: "asc" } } } });
  expect(car.photos[0].isMain).toBe(true);
  // publiczny plik bez EXIF/GPS
  const res = await page.request.get(`/uploads/${car.photos[0].fullPath}`);
  expect(res.headers()["content-type"]).toBe("image/webp");
  expect(res.headers()["cache-control"]).toContain("immutable");
  const meta = await sharp(await res.body()).metadata();
  expect(meta.exif).toBeUndefined();

  // galeria uczestnika: miniatury WebP
  await page.goto("/e/ozc-2026/auta");
  const card = page.getByTestId("car-Lancia Delta Integrale");
  await expect(card).toBeVisible();
  expect(await card.locator("img").getAttribute("src")).toMatch(/\.webp$/);
});

test("AC-CAR-004: auto ukryte niewidoczne w galerii i głosowaniu", async ({ page }) => {
  await registerNew(page);
  await page.goto("/e/ozc-2026/auta");
  await expect(page.getByTestId("car-grid")).toBeVisible();
  await expect(page.getByTestId("car-Niespodzianka (ukryte)")).toHaveCount(0);
  await page.goto("/e/ozc-2026/glosowanie");
  await expect(page.getByTestId("vote-car-Toyota Supra MK4")).toBeVisible();
  await expect(page.getByTestId("vote-car-Niespodzianka (ukryte)")).toHaveCount(0);
  const hidden = await edb.car.findFirstOrThrow({ where: { name: "Niespodzianka (ukryte)" } });
  expect((await page.goto(`/e/ozc-2026/auta/${hidden.id}`))?.status()).toBe(404);
});

test("REQ-CAR-006: wyszukiwanie i lightbox", async ({ page }) => {
  await page.goto("/e/ozc-2026/auta");
  await page.getByLabel("Szukaj auta").fill("supra");
  await expect(page.getByTestId("car-grid").locator("li")).toHaveCount(1);
  await page.getByLabel("Szukaj auta").fill("#2");
  await expect(page.getByTestId("car-Nissan Skyline R34 GT-R")).toBeVisible();
  await page.getByTestId("car-Nissan Skyline R34 GT-R").click();
  await page.getByTestId("gallery-main").click();
  const lb = page.getByTestId("lightbox");
  await expect(lb).toBeVisible();
  await expect(lb).toContainText("1 / 2");
  await page.keyboard.press("ArrowRight");
  await expect(lb).toContainText("2 / 2");
  await page.keyboard.press("Escape");
  await expect(lb).toHaveCount(0);
});

test("AC-VOTE-001/002/003/004: głosowanie, postęp 2/4, zmiana głosu, to samo auto w 2 kategoriach", async ({ page }) => {
  const u = await registerNew(page);
  await page.goto("/e/ozc-2026/glosowanie");
  await expect(page.getByTestId("vote-progress")).toHaveText("0/4 kategorii");
  await page.getByTestId("cat-tab-Najlepszy JDM").click();
  await page.getByTestId("vote-car-Mazda MX-5 NA").click();
  await page.getByTestId("cast-vote").click();
  await expect(page.getByTestId("vote-success")).toContainText("Głos oddany");
  await page.getByTestId("cat-tab-Best in Show").click();
  await page.getByTestId("vote-car-Mazda MX-5 NA").click();
  await page.getByTestId("cast-vote").click();
  await expect(page.getByTestId("vote-progress")).toHaveText("2/4 kategorii");
  await expect(page.getByTestId("cat-tab-Najlepszy klasyk")).toHaveAttribute("data-voted", "false");
  await expect(page.getByTestId("cat-tab-Najlepszy JDM")).toHaveAttribute("data-voted", "true");
  // zmiana głosu w JDM
  await page.getByTestId("cat-tab-Najlepszy JDM").click();
  await page.getByTestId("vote-car-Toyota Supra MK4").click();
  await expect(page.getByTestId("cast-vote")).toHaveText("Zmień głos");
  await page.getByTestId("cast-vote").click();
  await expect(page.getByTestId("vote-success")).toContainText("Zmieniono głos");
  const user = await edb.user.findUniqueOrThrow({ where: { email: u.email }, include: { votes: { include: { car: true, category: true } } } });
  expect(user.votes.map((v) => `${v.category.name}:${v.car.name}`).sort()).toEqual(["Best in Show:Mazda MX-5 NA", "Najlepszy JDM:Toyota Supra MK4"]);
  // rezerwacja niewymagana
  expect(await edb.reservation.count({ where: { userId: user.id } })).toBe(0);
});

test("REQ-VOTE-009: głosowanie ze strony auta", async ({ page }) => {
  await registerNew(page);
  const car = await edb.car.findFirstOrThrow({ where: { name: "Fiat 126p" } });
  await page.goto(`/e/ozc-2026/auta/${car.id}`);
  await page.getByTestId("quick-vote-Najlepszy klasyk").click();
  await expect(page.getByTestId("vote-success")).toContainText("Głos oddany");
  await expect(page.getByTestId("quick-vote-Najlepszy klasyk")).toContainText("Twój głos");
});

test("AC-VOTE-005/006, REQ-VOTE-006/007/008: admin zamyka głosowanie, widzi wyniki, publikuje podium", async ({ page, browser }) => {
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  // uczestnik: wyniki ukryte
  const p = await (await browser.newContext()).newPage();
  await registerNew(p);
  await p.goto("/e/ozc-2026/wyniki");
  await expect(p.getByTestId("results-hidden")).toHaveText("Wyniki zostaną ogłoszone wkrótce");
  expect(await p.content()).not.toMatch(/głosów/);

  await login(page, ADMIN.email, ADMIN.password);
  await page.goto(`/admin/e/${ev.id}/glosowanie`);
  await expect(page.getByTestId("results-Best in Show")).toContainText("Toyota Supra MK4");
  page.once("dialog", (d) => d.accept());
  await page.getByTestId("toggle-voting").click();
  await expect(page.getByTestId("toggle-voting")).toHaveText("Otwórz głosowanie");

  // uczestnik nie może głosować
  await p.goto("/e/ozc-2026/glosowanie");
  await expect(p.getByTestId("voting-closed")).toBeVisible();

  page.once("dialog", (d) => d.accept());
  await page.getByTestId("toggle-results").click();
  await expect(page.getByTestId("toggle-results")).toHaveText("Ukryj wyniki");
  await p.goto("/e/ozc-2026/wyniki");
  await expect(p.getByTestId("podium-Best in Show")).toContainText("🥇");
  await expect(p.getByTestId("podium-Best in Show")).toContainText("Toyota Supra MK4");

  // przywrócenie stanu dla innych testów
  await page.getByTestId("toggle-voting").click();
  await expect(page.getByTestId("toggle-voting")).toHaveText("Zamknij głosowanie");
});

test("REQ-VOTE-001: admin dodaje i usuwa kategorię", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  const ev = await edb.event.findUniqueOrThrow({ where: { slug: "ozc-2026" } });
  await page.goto(`/admin/e/${ev.id}/kategorie`);
  const nw = page.getByTestId("category-new");
  await nw.getByLabel("Ikona").fill("🔥");
  await nw.getByLabel("Nazwa").fill("Najgłośniejszy wydech");
  await nw.getByRole("button", { name: "Dodaj" }).click();
  const row = page.getByTestId("category-Najgłośniejszy wydech");
  await expect(row).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Usuń" }).click();
  await expect(row).toHaveCount(0);
});

test("REQ-VOTE-009: kod QR auta (PNG) dla admina", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  const car = await edb.car.findFirstOrThrow({ where: { name: "Fiat 126p" } });
  const res = await page.request.get(`/admin/e/${car.eventId}/auta/${car.id}/qr.png`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
});
