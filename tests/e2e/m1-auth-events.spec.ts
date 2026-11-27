import { test, expect } from "@playwright/test";
import { ADMIN, USER_PASSWORD, freshIp, login, logout, uniq } from "./helpers";

test("AC-AUTH-001: rejestracja loguje od razu", async ({ page }) => {
  const nick = uniq("Nowy");
  await freshIp(page);
  await page.goto("/rejestracja");
  await page.getByLabel("E-mail (login)").fill(`${nick}@example.com`);
  await page.getByLabel("Nick (ksywka)").fill(nick);
  await page.getByLabel("Hasło", { exact: true }).fill("Bardzo-mocne-77");
  await page.getByLabel("Powtórz hasło").fill("Bardzo-mocne-77");
  await page.getByLabel(/Akceptuję/).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByTestId("nav-profile")).toHaveText(nick);
});

test("AC-AUTH-002/004: walidacja nicku i hasła w formularzu", async ({ page }) => {
  await freshIp(page);
  await page.goto("/rejestracja");
  await page.getByLabel("E-mail (login)").fill(`${uniq("x")}@example.com`);
  await page.getByLabel("Nick (ksywka)").fill("bambo");
  await page.getByLabel("Hasło", { exact: true }).fill("password");
  await page.getByLabel("Powtórz hasło").fill("password");
  await page.getByLabel(/Akceptuję/).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByTestId("form-error")).toContainText("zbyt popularne");
  await page.getByLabel("Hasło", { exact: true }).fill("Calkiem-dobre-55");
  await page.getByLabel("Powtórz hasło").fill("Calkiem-dobre-55");
  await page.getByLabel(/Akceptuję/).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByTestId("form-error")).toContainText("Ten nick jest już zajęty");
});

test("AC-AUTH-005: ten sam komunikat dla złego hasła i nieistniejącego konta", async ({ page }) => {
  for (const email of ["bambo@ozc.local", "nie-ma-takiego@ozc.local"]) {
    await page.goto("/logowanie");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Hasło").fill("zle-haslo-123");
    await page.getByRole("button", { name: "Zaloguj się" }).click();
    await expect(page.getByTestId("form-error")).toHaveText("Nieprawidłowy e-mail lub hasło");
  }
});

test("AC-EVT-001: DRAFT → 404 dla uczestnika, baner „Szkic” dla admina", async ({ page }) => {
  const r = await page.goto("/e/ozc-zima-2027");
  expect(r?.status()).toBe(404);
  await login(page, "kizior@ozc.local", USER_PASSWORD);
  expect((await page.goto("/e/ozc-zima-2027"))?.status()).toBe(404);
  expect((await page.goto("/admin"))?.status()).toBe(404);
  await logout(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/e/ozc-zima-2027");
  await expect(page.getByTestId("draft-banner")).toBeVisible();
});

test("AC-AUTH-006: reset hasła przez admina wymusza zmianę", async ({ page, browser }) => {
  // nowy użytkownik
  const nick = uniq("Reset");
  const email = `${nick.toLowerCase()}@example.com`;
  await freshIp(page);
  await page.goto("/rejestracja");
  await page.getByLabel("E-mail (login)").fill(email);
  await page.getByLabel("Nick (ksywka)").fill(nick);
  await page.getByLabel("Hasło", { exact: true }).fill("Pierwsze-haslo-1");
  await page.getByLabel("Powtórz hasło").fill("Pierwsze-haslo-1");
  await page.getByLabel(/Akceptuję/).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByTestId("nav-profile")).toBeVisible();

  const admin = await (await browser.newContext()).newPage();
  await login(admin, ADMIN.email, ADMIN.password);
  await admin.goto(`/admin/uzytkownicy?q=${nick}`);
  admin.once("dialog", (d) => d.accept());
  await admin.getByTestId(`user-row-${nick}`).getByRole("button", { name: "Resetuj hasło" }).click();
  const temp = (await admin.getByTestId("temp-password").locator("code").textContent())!.trim();

  // stara sesja wylogowana
  await page.goto("/profil");
  await expect(page).toHaveURL(/logowanie/);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło").fill(temp);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/profil\/haslo/);
  await expect(page.getByTestId("must-change-password")).toBeVisible();
  await page.goto("/e/ozc-2026");
  await expect(page).toHaveURL(/\/profil\/haslo/);
  await page.getByLabel("Nowe hasło", { exact: true }).fill("Drugie-haslo-22");
  await page.getByLabel("Powtórz nowe hasło").fill("Drugie-haslo-22");
  await page.getByRole("button", { name: "Ustaw nowe hasło" }).click();
  await expect(page).toHaveURL(/\/e\/ozc-2026/);
});

test("AC-AUTH-009: zmiana hasła wylogowuje inne urządzenie", async ({ browser }) => {
  const nick = uniq("Dwa");
  const email = `${nick.toLowerCase()}@example.com`;
  const laptop = await (await browser.newContext()).newPage();
  await freshIp(laptop);
  await laptop.goto("/rejestracja");
  await laptop.getByLabel("E-mail (login)").fill(email);
  await laptop.getByLabel("Nick (ksywka)").fill(nick);
  await laptop.getByLabel("Hasło", { exact: true }).fill("Pierwsze-haslo-1");
  await laptop.getByLabel("Powtórz hasło").fill("Pierwsze-haslo-1");
  await laptop.getByLabel(/Akceptuję/).check();
  await laptop.getByRole("button", { name: "Załóż konto" }).click();
  await expect(laptop.getByTestId("nav-profile")).toBeVisible();
  const phone = await (await browser.newContext()).newPage();
  await login(phone, email, "Pierwsze-haslo-1");

  await laptop.goto("/profil/haslo");
  await laptop.getByLabel("Obecne hasło").fill("Pierwsze-haslo-1");
  await laptop.getByLabel("Nowe hasło", { exact: true }).fill("Drugie-haslo-22");
  await laptop.getByLabel("Powtórz nowe hasło").fill("Drugie-haslo-22");
  await laptop.getByRole("button", { name: "Ustaw nowe hasło" }).click();
  await expect(laptop.getByTestId("form-success")).toBeVisible();

  await phone.goto("/profil");
  await expect(phone).toHaveURL(/logowanie/);
  await laptop.goto("/profil");
  await expect(laptop).toHaveURL(/\/profil$/);
});

test("REQ-EVT-001: admin tworzy wydarzenie, AC-EVT-005 zajęty slug", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/e/nowe");
  await page.getByLabel("Nazwa").fill("Test E2E");
  await page.getByLabel("Slug (adres URL)").fill("ozc-2026");
  await page.getByLabel("Początek zlotu").fill("2027-06-12T10:00");
  await page.getByLabel("Koniec zlotu").fill("2027-06-14T12:00");
  await page.getByRole("button", { name: "Utwórz wydarzenie" }).click();
  await expect(page.locator('[data-field-error="slug"]')).toContainText("zajęty");
  const slug = uniq("test-e2e-").toLowerCase();
  await page.getByLabel("Slug (adres URL)").fill(slug);
  await page.getByLabel("Początek zlotu").fill("2027-06-12T10:00");
  await page.getByLabel("Koniec zlotu").fill("2027-06-14T12:00");
  await page.getByRole("button", { name: "Utwórz wydarzenie" }).click();
  await expect(page).toHaveURL(/\/admin\/e\/[a-z0-9]+$/);
  await expect(page.getByRole("heading", { name: "Test E2E" })).toBeVisible();
});
