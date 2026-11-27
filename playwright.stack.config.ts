import { defineConfig, devices } from "@playwright/test";

/** REQ-OPS-025 / TV.2: test dymny pełnego stosu (docker compose up) pod STACK_URL (domyślnie http://localhost). */
export default defineConfig({
  testDir: "tests/stack",
  workers: 1,
  timeout: 60_000,
  reporter: [["list"]],
  use: { baseURL: process.env.STACK_URL ?? "http://localhost", locale: "pl-PL", timezoneId: "Europe/Warsaw" },
  projects: [{ name: "stack", use: { ...devices["Desktop Chrome"] } }],
});
