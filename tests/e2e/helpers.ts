import { expect, type Page } from "@playwright/test";

export const ADMIN = { email: "admin@ozc.local", password: process.env.ADMIN_PASSWORD ?? "Admin-ozc-2026!" };
export const USER_PASSWORD = process.env.SEED_USER_PASSWORD ?? "Zlot-demo-2026!";

export async function login(page: Page, email: string, password: string, next?: string) {
  await page.goto(`/logowanie${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło").fill(password);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.getByTestId("nav-profile")).toBeVisible();
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: /Wyloguj/ }).click();
  await expect(page.getByRole("link", { name: "Zaloguj" })).toBeVisible();
}

export function uniq(prefix: string) {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/** Każda rejestracja z innego „IP” — limit 5 rejestracji/h na IP (REQ-AUTH-010) dotyczyłby całego przebiegu. */
export async function freshIp(page: Page) {
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`;
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });
}

export async function registerNew(page: Page, prefix = "Uczestnik") {
  await freshIp(page);
  const nick = uniq(prefix).slice(0, 24);
  const email = `${nick.toLowerCase()}@example.com`;
  await page.goto("/rejestracja");
  await page.getByLabel("E-mail (login)").fill(email);
  await page.getByLabel("Nick (ksywka)").fill(nick);
  await page.getByLabel("Hasło", { exact: true }).fill("Haslo-testowe-99");
  await page.getByLabel("Powtórz hasło").fill("Haslo-testowe-99");
  await page.getByLabel(/Akceptuję/).check();
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await expect(page.getByTestId("nav-profile")).toHaveText(nick);
  return { nick, email, password: "Haslo-testowe-99" };
}
