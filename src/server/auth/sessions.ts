import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../db";

/** REQ-AUTH-011: sesja ważna 60 dni, w bazie tylko sha256 tokenu. */
export const SESSION_TTL_MS = 60 * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE = "ozc_session";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(db: Db, userId: string, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const session = await db.session.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + SESSION_TTL_MS) },
  });
  return { token, session };
}

export async function validateSessionToken(db: Db, token: string, now = new Date()) {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt <= now || session.user.deletedAt) {
    await db.session.deleteMany({ where: { id: session.id } });
    return null;
  }
  return session;
}

export async function deleteSessionByToken(db: Db, token: string) {
  await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/** Unieważnia wszystkie sesje użytkownika poza wskazaną. */
export async function deleteOtherSessions(db: Db, userId: string, keepSessionId?: string) {
  await db.session.deleteMany({
    where: { userId, ...(keepSessionId ? { id: { not: keepSessionId } } : {}) },
  });
}
