/**
 * AC-OPS-011: `npm run db:reset` — czyści bazę (DATABASE_URL), migruje i seeduje od nowa.
 * Odmawia działania na bazie produkcyjnej (NODE_ENV=production) bez --force.
 */
import { loadEnvConfig } from "@next/env";
import { execSync } from "node:child_process";
loadEnvConfig(process.cwd());

async function main() {
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
    console.error("Odmowa: NODE_ENV=production. Użyj --force, jeśli naprawdę chcesz wyczyścić bazę.");
    process.exit(1);
  }
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient();
  console.log("Czyszczenie schematu public…");
  await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS public CASCADE`);
  await db.$executeRawUnsafe(`CREATE SCHEMA public`);
  await db.$disconnect();
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
