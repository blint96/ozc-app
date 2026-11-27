"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { requireAdmin, getClientIp } from "@/server/auth/current";
import { adminResetPassword, setUserRole } from "@/domain/users";
import { audit } from "@/server/audit";
import { formStr, toActionError, type ActionResult } from "@/server/action";

/** REQ-AUTH-007: hasło tymczasowe pokazywane raz. */
export async function resetPasswordAction(_p: ActionResult<{ tempPassword: string }> | null, fd: FormData): Promise<ActionResult<{ tempPassword: string }>> {
  try {
    const admin = await requireAdmin();
    const userId = formStr(fd, "userId");
    const tempPassword = await adminResetPassword(db, userId);
    await audit(db, { actorId: admin.id, ip: await getClientIp() }, "user.resetPassword", "User", userId);
    return { ok: true, data: { tempPassword } };
  } catch (e) {
    return toActionError(e);
  }
}

/** REQ-AUTH-008 */
export async function setRoleAction(_p: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    const userId = formStr(fd, "userId");
    const role = formStr(fd, "role") === "ADMIN" ? "ADMIN" : "PARTICIPANT";
    await setUserRole(db, admin.id, userId, role);
    await audit(db, { actorId: admin.id, ip: await getClientIp() }, "user.setRole", "User", userId, { role });
    revalidatePath("/admin/uzytkownicy");
    return { ok: true, message: role === "ADMIN" ? "Nadano rolę admina." : "Odebrano rolę admina." };
  } catch (e) {
    return toActionError(e);
  }
}
