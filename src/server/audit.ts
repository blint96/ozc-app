import type { Db, Prisma } from "./db";

/** REQ-RES-011: audit log (kto, kiedy, co, IP). */
export interface AuditContext {
  actorId: string | null;
  ip?: string | null;
}

export async function audit(
  db: Db,
  ctx: AuditContext,
  action: string,
  entity: string,
  entityId: string,
  data?: Prisma.InputJsonValue,
) {
  await db.auditLog.create({
    data: { actorId: ctx.actorId, ip: ctx.ip ?? null, action, entity, entityId, data },
  });
}
