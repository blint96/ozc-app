import { test, expect } from "@playwright/test";
import sharp from "sharp";

const ADMIN_EMAIL = process.env.STACK_ADMIN_EMAIL ?? "admin@ozc.local";
const ADMIN_PASSWORD = process.env.STACK_ADMIN_PASSWORD ?? "Admin-ozc-2026!";

test("REQ-OPS-025: stos produkcyjny — health, nagłówki, admin, wydarzenie, mapa przez Caddy", async ({ page, request }) => {
  const health = await request.get("/api/health");
  expect(await health.json()).toEqual({ ok: true, db: true });
  const home = await request.get("/");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
  expect(home.headers()["content-security-policy"]).toContain("default-src 'self'");
  expect(home.headers()["server"]).toBeUndefined();

  await page.goto("/logowanie");
  await page.getByLabel("E-mail").fill(ADMIN_EMAIL);
  await page.getByLabel("Hasło").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.getByTestId("nav-profile")).toBeVisible();

  const slug = `stack-${Date.now().toString(36)}`;
  await page.goto("/admin/e/nowe");
  await page.getByLabel("Nazwa").fill("Test stosu");
  await page.getByLabel("Slug (adres URL)").fill(slug);
  await page.getByLabel("Początek zlotu").fill("2027-06-12T10:00");
  await page.getByLabel("Koniec zlotu").fill("2027-06-14T12:00");
  await page.getByRole("button", { name: "Utwórz wydarzenie" }).click();
  await expect(page).toHaveURL(/\/admin\/e\/[a-z0-9]+$/);
  await page.getByRole("link", { name: "Mapa i domki" }).click();
  const png = await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#86efac" } }).png().toBuffer();
  await page.getByTestId("map-file").setInputFiles({ name: "plan.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Wgraj plan" }).click();
  await expect(page.getByTestId("map-editor-canvas")).toBeVisible();
  const href = await page.getByTestId("map-editor-canvas").locator("image").getAttribute("href");
  expect(href).toMatch(/^\/uploads\/.+\.webp$/);
  const img = await request.get(href!);
  expect(img.status()).toBe(200);
  expect(img.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
  expect(img.headers()["content-type"]).toBe("image/webp");
});
