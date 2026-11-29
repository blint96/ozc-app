import type { Db } from "./db";

/**
 * Prosty limiter w Postgresie (D6). Okno stałe per klucz.
 * REQ-AUTH-010.
 */
export interface RateLimitRule {
  key: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitState {
  blocked: boolean;
  retryAfterSec: number;
}

export async function checkRateLimit(db: Db, rule: RateLimitRule, now = new Date()): Promise<RateLimitState> {
  const row = await db.rateLimit.findUnique({ where: { key: rule.key } });
  if (!row) return { blocked: false, retryAfterSec: 0 };
  const windowEnd = row.windowStart.getTime() + rule.windowMs;
  if (windowEnd <= now.getTime()) return { blocked: false, retryAfterSec: 0 };
  const blocked = row.count >= rule.limit;
  return { blocked, retryAfterSec: blocked ? Math.ceil((windowEnd - now.getTime()) / 1000) : 0 };
}

/** Rejestruje zdarzenie (atomowo). Zwraca licznik w bieżącym oknie. */
export async function hitRateLimit(db: Db, rule: RateLimitRule, now = new Date()): Promise<number> {
  const windowStartMin = new Date(now.getTime() - rule.windowMs);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart") VALUES (${rule.key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."windowStart" <= ${windowStartMin} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "windowStart" = CASE WHEN "RateLimit"."windowStart" <= ${windowStartMin} THEN ${now} ELSE "RateLimit"."windowStart" END
    RETURNING "count"`;
  return rows[0]?.count ?? 1;
}

/**
 * Atomowo: najpierw zlicz próbę, potem zdecyduj (brak wyścigu check-then-act przy równoległych żądaniach).
 * Zwraca stan blokady po zliczeniu.
 */
export async function consumeRateLimit(db: Db, rule: RateLimitRule, now = new Date()): Promise<RateLimitState> {
  const count = await hitRateLimit(db, rule, now);
  if (count <= rule.limit) return { blocked: false, retryAfterSec: 0 };
  const st = await checkRateLimit(db, rule, now);
  return { blocked: true, retryAfterSec: st.retryAfterSec || Math.ceil(rule.windowMs / 1000) };
}

/** Cofa jedno zliczenie (np. udane logowanie nie powinno zużywać limitu IP). */
export async function refundRateLimit(db: Db, key: string): Promise<void> {
  await db.$executeRaw`UPDATE "RateLimit" SET "count" = GREATEST("count" - 1, 0) WHERE "key" = ${key}`;
}

export async function resetRateLimit(db: Db, key: string): Promise<void> {
  await db.rateLimit.deleteMany({ where: { key } });
}

const MIN = 60_000;
export const RULES = {
  loginAccount: (email: string): RateLimitRule => ({ key: `login:acct:${email}`, limit: 10, windowMs: 15 * MIN }),
  loginIp: (ip: string): RateLimitRule => ({ key: `login:ip:${ip}`, limit: 30, windowMs: 15 * MIN }),
  registerIp: (ip: string): RateLimitRule => ({ key: `register:ip:${ip}`, limit: 5, windowMs: 60 * MIN }),
  // D12: upload zdjęć auta przez uczestnika (przetwarzanie sharp jest kosztowne)
  carPhotoUser: (userId: string): RateLimitRule => ({ key: `carphoto:user:${userId}`, limit: 60, windowMs: 60 * MIN }),
};
