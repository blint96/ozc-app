"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { requireUser } from "@/server/auth/current";
import { castVote } from "@/domain/voting";
import { toActionError, type ActionResult } from "@/server/action";

/** REQ-VOTE-002…005 */
export async function castVoteAction(categoryId: string, carId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const r = await castVote(db, { userId: user.id, categoryId, carId });
    revalidatePath("/e", "layout");
    return { ok: true, message: r.changed ? "Zmieniono głos." : "Głos oddany!" };
  } catch (e) {
    return toActionError(e);
  }
}
