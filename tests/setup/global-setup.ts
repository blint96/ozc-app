import { execSync } from "node:child_process";
import { loadEnvConfig } from "@next/env";

/** REQ-OPS-024: `npm test` sam migruje bazę testową. */
export default function setup() {
  loadEnvConfig(process.cwd(), false, { info: () => {}, error: console.error });
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Brak TEST_DATABASE_URL w .env");
  if (!/_test\b|_test\?/.test(url) && !url.endsWith("_test")) {
    throw new Error(`TEST_DATABASE_URL musi wskazywać bazę *_test (jest: ${url})`);
  }
  execSync("npx prisma migrate deploy", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
  });
}
