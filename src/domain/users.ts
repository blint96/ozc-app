import { randomInt } from "node:crypto";
import { Prisma, type User } from "@prisma/client";
import type { Db } from "@/server/db";
import { DomainError } from "./errors";
import {
  burnPasswordCheck,
  hashPassword,
  isCommonPassword,
  verifyPassword,
} from "@/server/auth/password";
import { FORBIDDEN_NICKNAMES, normalizeEmail, type RegisterInput } from "@/lib/validation";
import { consumeRateLimit, refundRateLimit, resetRateLimit, RULES } from "@/server/rate-limit";
import { deleteOtherSessions } from "@/server/auth/sessions";

function assertNicknameAllowed(nickname: string) {
  if (FORBIDDEN_NICKNAMES.includes(nickname.toLowerCase())) throw new DomainError("NicknameForbidden");
}

function assertPasswordStrong(password: string) {
  if (isCommonPassword(password)) throw new DomainError("WeakPassword");
}

async function nicknameTaken(db: Db, nickname: string, exceptUserId?: string) {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User" WHERE lower("nickname") = lower(${nickname}) LIMIT 1`;
  return rows.length > 0 && rows[0].id !== exceptUserId;
}

/** Mapuje naruszenia unikalności z bazy na błędy domenowe (wyścig dwóch rejestracji). */
function mapUniqueError(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    const target = String((e.meta as { target?: unknown })?.target ?? "");
    if (target.includes("email")) throw new DomainError("EmailTaken");
    throw new DomainError("NicknameTaken");
  }
  if (e instanceof Prisma.PrismaClientUnknownRequestError || e instanceof Prisma.PrismaClientKnownRequestError) {
    if (String(e.message).includes("user_nickname_ci")) throw new DomainError("NicknameTaken");
  }
  throw e;
}

/** REQ-AUTH-001…004 */
export async function registerUser(
  db: Db,
  input: Omit<RegisterInput, "passwordRepeat" | "acceptTerms">,
  now = new Date(),
): Promise<User> {
  const email = normalizeEmail(input.email);
  assertNicknameAllowed(input.nickname);
  assertPasswordStrong(input.password);
  if (await db.user.findUnique({ where: { email } })) throw new DomainError("EmailTaken");
  if (await nicknameTaken(db, input.nickname)) throw new DomainError("NicknameTaken");
  const passwordHash = await hashPassword(input.password);
  try {
    return await db.user.create({
      data: {
        email,
        nickname: input.nickname,
        passwordHash,
        firstName: input.firstName ?? null,
        lastName: input.lastName ?? null,
        phone: input.phone ?? null,
        termsAcceptedAt: now,
      },
    });
  } catch (e) {
    mapUniqueError(e);
  }
}

/**
 * REQ-AUTH-005, REQ-AUTH-010. Ten sam błąd dla złego hasła i nieistniejącego konta.
 * Po 10 nieudanych próbach / 15 min na konto (30 na IP) kolejne próby są odrzucane — nawet poprawne.
 */
export async function authenticate(
  db: Db,
  emailRaw: string,
  password: string,
  ip: string,
  now = new Date(),
): Promise<User> {
  const email = normalizeEmail(emailRaw);
  const acct = RULES.loginAccount(email);
  const ipRule = RULES.loginIp(ip);
  // Każda próba jest zliczana atomowo PRZED weryfikacją hasła (równoległe żądania nie omijają limitu);
  // udane logowanie zwraca „zużyte” punkty.
  const stAcct = await consumeRateLimit(db, acct, now);
  const stIp = await consumeRateLimit(db, ipRule, now);
  if (stAcct.blocked || stIp.blocked) {
    throw new DomainError("RateLimited", { retryAfterSec: Math.max(stAcct.retryAfterSec, stIp.retryAfterSec) });
  }
  const user = await db.user.findUnique({ where: { email } });
  const ok = user && !user.deletedAt ? await verifyPassword(user.passwordHash, password) : false;
  if (!user || user.deletedAt) await burnPasswordCheck(password);
  if (!ok || !user) throw new DomainError("InvalidCredentials");
  await resetRateLimit(db, acct.key);
  await refundRateLimit(db, ipRule.key);
  return user;
}

/** REQ-AUTH-006 */
export async function updateProfile(
  db: Db,
  userId: string,
  data: { nickname: string; firstName?: string; lastName?: string; phone?: string },
) {
  assertNicknameAllowed(data.nickname);
  if (await nicknameTaken(db, data.nickname, userId)) throw new DomainError("NicknameTaken");
  try {
    return await db.user.update({
      where: { id: userId },
      data: {
        nickname: data.nickname,
        firstName: data.firstName ?? null,
        lastName: data.lastName ?? null,
        phone: data.phone ?? null,
      },
    });
  } catch (e) {
    mapUniqueError(e);
  }
}

/**
 * REQ-AUTH-006, REQ-AUTH-007, REQ-AUTH-011: zmiana hasła unieważnia pozostałe sesje.
 * Przy wymuszonej zmianie (po resecie admina) obecne hasło nie jest wymagane.
 */
export async function changePassword(
  db: Db,
  userId: string,
  input: { currentPassword?: string; newPassword: string },
  keepSessionId?: string,
) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.mustChangePassword) {
    if (!input.currentPassword || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
      throw new DomainError("InvalidCredentials");
    }
  }
  assertPasswordStrong(input.newPassword);
  await db.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(input.newPassword), mustChangePassword: false },
  });
  await deleteOtherSessions(db, userId, keepSessionId);
}

const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function generateTempPassword(len = 12): string {
  let s = "";
  for (let i = 0; i < len; i++) s += TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)];
  return s;
}

/** REQ-AUTH-007: admin ustawia hasło tymczasowe; wszystkie sesje użytkownika wygasają. */
export async function adminResetPassword(db: Db, userId: string): Promise<string> {
  const temp = generateTempPassword();
  await db.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(temp), mustChangePassword: true },
  });
  await deleteOtherSessions(db, userId);
  return temp;
}

/** REQ-AUTH-008: admin nie może odebrać roli sam sobie; zawsze istnieje ≥1 admin. */
export async function setUserRole(db: Db, actorId: string, userId: string, role: "ADMIN" | "PARTICIPANT") {
  if (role === "PARTICIPANT") {
    if (actorId === userId) throw new DomainError("CannotRemoveOwnAdmin");
    const admins = await db.user.count({ where: { role: "ADMIN", deletedAt: null, id: { not: userId } } });
    if (admins < 1) throw new DomainError("CannotRemoveOwnAdmin");
  }
  return db.user.update({ where: { id: userId }, data: { role } });
}

/**
 * REQ-AUTH-008: bootstrap pierwszego admina z env. Idempotentne:
 * tworzy konto, jeśli nie istnieje; jeśli istnieje — nadaje rolę ADMIN (hasła nie zmienia).
 */
export async function ensureAdmin(
  db: Db,
  input: { email: string; password: string; nickname: string },
): Promise<{ created: boolean; user: User }> {
  const email = normalizeEmail(input.email);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    const user =
      existing.role === "ADMIN"
        ? existing
        : await db.user.update({ where: { id: existing.id }, data: { role: "ADMIN" } });
    return { created: false, user };
  }
  let nickname = input.nickname;
  if (await nicknameTaken(db, nickname)) nickname = `${nickname}-${randomInt(1000, 9999)}`;
  const user = await db.user.create({
    data: {
      email,
      nickname,
      passwordHash: await hashPassword(input.password),
      role: "ADMIN",
      termsAcceptedAt: new Date(),
    },
  });
  return { created: true, user };
}
