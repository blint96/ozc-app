"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { getClientIp, requireAdmin } from "@/server/auth/current";
import { setResultsPublished, setVotingOpen } from "@/domain/voting";
import { formStr, toActionError, type ActionResult } from "@/server/action";

/** REQ-VOTE-002 */
export async function setVotingOpenAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const eventId = formStr(fd, "eventId");
    await setVotingOpen(db, eventId, formStr(fd, "open") === "1", { actorId: admin.id, ip: await getClientIp() });
    revalidatePath(`/admin/e/${eventId}`, "layout");
    revalidatePath("/e", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-VOTE-007 */
export async function publishResultsAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const eventId = formStr(fd, "eventId");
    await setResultsPublished(db, eventId, formStr(fd, "publish") === "1", { actorId: admin.id, ip: await getClientIp() });
    revalidatePath(`/admin/e/${eventId}`, "layout");
    revalidatePath("/e", "layout");
    return { ok: true };
  } catch (e) {
    return toActionError(e);
  }
}
