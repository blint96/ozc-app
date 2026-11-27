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
