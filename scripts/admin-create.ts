/**
 * REQ-AUTH-008: `npm run admin:create -- --email a@b.pl --nick Szef --password '...'`
 * Bez argumentów używa ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NICK z .env.
 */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const { db } = await import("../src/server/db");
  const { ensureAdmin } = await import("../src/domain/users");
  const email = arg("email") ?? process.env.ADMIN_EMAIL;
  const password = arg("password") ?? process.env.ADMIN_PASSWORD;
  const nickname = arg("nick") ?? process.env.ADMIN_NICK ?? "Organizator";
  if (!email || !password) {
    console.error("Podaj --email i --password albo ustaw ADMIN_EMAIL / ADMIN_PASSWORD w .env");
    process.exit(1);
  }
  const r = await ensureAdmin(db, { email, password, nickname });
  console.log(r.created ? `Utworzono admina ${r.user.email} (nick: ${r.user.nickname})` : `Konto ${r.user.email} ma rolę ADMIN`);
  await db.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
