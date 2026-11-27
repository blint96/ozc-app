"use server";

import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { deleteAccount } from "@/domain/account";
import { clearSessionCookies, getClientIp, requireUser } from "@/server/auth/current";
import { toActionError, formStr, type ActionResult } from "@/server/action";

export async function deleteAccountAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    await deleteAccount(db, user.id, formStr(fd, "password"), { ip: await getClientIp() });
    await clearSessionCookies();
  } catch (e) {
    return toActionError(e);
  }
  redirect("/?konto=usuniete");
}
