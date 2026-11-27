"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { getClientIp, requireAdmin } from "@/server/auth/current";
import { categoryFormSchema } from "@/lib/validation";
import { deleteCategory } from "@/domain/voting";
import { DomainError } from "@/domain/errors";
import { assertEventWritable } from "@/domain/guards";
import { formBool, formStr, toActionError, type ActionResult } from "@/server/action";

function parse(fd: FormData) {
  return categoryFormSchema.parse({
    name: formStr(fd, "name"),
    description: formStr(fd, "description"),
    icon: formStr(fd, "icon"),
    sortOrder: formStr(fd, "sortOrder") || "0",
  });
}

function dup(e: unknown, name: string): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new DomainError("DuplicateName", { name });
  throw e;
}

/** REQ-VOTE-001 */
export async function saveCategoryAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const eventId = formStr(fd, "eventId");
    const id = formStr(fd, "id");
    const data = parse(fd);
    await assertEventWritable(db, eventId);
    try {
      if (id) await db.votingCategory.update({ where: { id, eventId }, data: { ...data, description: data.description ?? null, icon: data.icon ?? null } });
      else await db.votingCategory.create({ data: { ...data, eventId } });
    } catch (e) {
      dup(e, data.name);
    }
    revalidatePath(`/admin/e/${eventId}`, "layout");
    revalidatePath("/e", "layout");
    return { ok: true, message: id ? "Zapisano." : `Dodano kategorię „${data.name}”.` };
  } catch (e) {
    return toActionError(e);
  }
}

export async function deleteCategoryAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const cat = await deleteCategory(db, formStr(fd, "id"), formBool(fd, "confirmVotes"), { actorId: admin.id, ip: await getClientIp() });
    revalidatePath(`/admin/e/${cat.eventId}`, "layout");
    revalidatePath("/e", "layout");
    return { ok: true, message: "Usunięto kategorię." };
  } catch (e) {
    return toActionError(e);
  }
}
