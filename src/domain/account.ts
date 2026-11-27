import type { PrismaClient } from "@prisma/client";
import { DomainError } from "./errors";
import { verifyPassword } from "@/server/auth/password";
import { audit } from "@/server/audit";

/**
 * REQ-AUTH-012: usunięcie konta przez użytkownika (z podaniem hasła).
 * Rezerwacje w nadchodzących wydarzeniach → CANCELLED, głosy → zanonimizowane (userId = null),
 * dane osobowe usunięte (konto zanonimizowane, nie kasowane — zachowuje spójność historii).
 */
export async function deleteAccount(
  db: PrismaClient,
  userId: string,
  password: string,
  ctx: { ip?: string | null },
  now = new Date(),
) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.deletedAt) throw new DomainError("NotFound");
  if (!(await verifyPassword(user.passwordHash, password))) throw new DomainError("InvalidCredentials");
  if (user.role === "ADMIN") {
    const others = await db.user.count({ where: { role: "ADMIN", deletedAt: null, id: { not: userId } } });
    if (others < 1) throw new DomainError("CannotRemoveOwnAdmin");
  }
  await db.$transaction(async (tx) => {
    const upcoming = await tx.reservation.findMany({
      where: { userId, status: "CONFIRMED", event: { endsAt: { gte: now } } },
      select: { id: true, houseId: true, eventId: true },
    });
    for (const r of upcoming) {
      await tx.reservation.update({
        where: { id: r.id },
        data: { status: "CANCELLED", cancelledAt: now, cancelledById: userId },
      });
      await audit(tx, { actorId: userId, ip: ctx.ip }, "reservation.cancel", "Reservation", r.id, {
        reason: "account-deleted",
        houseId: r.houseId,
      });
    }
    await tx.vote.updateMany({ where: { userId }, data: { userId: null } });
    await tx.session.deleteMany({ where: { userId } });
    const short = userId.slice(-8);
    await tx.user.update({
      where: { id: userId },
      data: {
        email: `deleted-${userId}@deleted.invalid`,
        nickname: `usuniety-${short}`,
        passwordHash: "!",
        firstName: null,
        lastName: null,
        phone: null,
        role: "PARTICIPANT",
        mustChangePassword: false,
        deletedAt: now,
      },
    });
    await audit(tx, { actorId: userId, ip: ctx.ip }, "user.delete", "User", userId);
  });
}
