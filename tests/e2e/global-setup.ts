import { execSync } from "node:child_process";
import { e2eEnv } from "../../playwright.config";

/** Baza E2E (ozc_e2e): migracje + świeży seed przed każdym przebiegiem. */
export default function globalSetup() {
  const env = { ...process.env, ...e2eEnv };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });
}
