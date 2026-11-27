"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { authenticate, changePassword, registerUser, updateProfile } from "@/domain/users";
import { changePasswordSchema, loginSchema, profileSchema, registerSchema } from "@/lib/validation";
import {
  clearSessionCookies,
  getClientIp,
  getSession,
  requireUser,
  setMustChangeCookie,
  startSession,
} from "@/server/auth/current";
import { SESSION_COOKIE, deleteSessionByToken } from "@/server/auth/sessions";
import { consumeRateLimit, refundRateLimit, RULES } from "@/server/rate-limit";
import { DomainError } from "@/domain/errors";
import { toActionError, formBool, formStr, type ActionResult } from "@/server/action";
import { safeNext } from "@/lib/safe-next";

export async function registerAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let next = "/";
  try {
    const ip = await getClientIp();
    const rule = RULES.registerIp(ip);
    const input = registerSchema.parse({
      email: formStr(fd, "email"),
      nickname: formStr(fd, "nickname"),
      password: formStr(fd, "password"),
      passwordRepeat: formStr(fd, "passwordRepeat"),
      acceptTerms: formBool(fd, "acceptTerms"),
      firstName: formStr(fd, "firstName"),
      lastName: formStr(fd, "lastName"),
      phone: formStr(fd, "phone"),
    });
    // limit liczony atomowo przed utworzeniem konta; nieudana rejestracja zwraca punkt
    const st = await consumeRateLimit(db, rule);
    if (st.blocked) throw new DomainError("RateLimited", { retryAfterSec: st.retryAfterSec });
    let user;
    try {
      user = await registerUser(db, input);
    } catch (e) {
      await refundRateLimit(db, rule.key);
      throw e;
    }
    await startSession(user.id, false);
    next = safeNext(fd.get("next"));
  } catch (e) {
    return toActionError(e);
  }
  redirect(next);
}

export async function loginAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let next = "/";
  try {
    const { email, password } = loginSchema.parse({ email: formStr(fd, "email"), password: formStr(fd, "password") });
    const user = await authenticate(db, email, password, await getClientIp());
    await startSession(user.id, user.mustChangePassword);
    next = user.mustChangePassword ? "/profil/haslo" : safeNext(fd.get("next"));
  } catch (e) {
    return toActionError(e);
  }
  redirect(next);
}

export async function logoutAction(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await deleteSessionByToken(db, token);
  await clearSessionCookies();
  redirect("/");
}

export async function updateProfileAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = profileSchema.parse({
      nickname: formStr(fd, "nickname"),
      firstName: formStr(fd, "firstName"),
      lastName: formStr(fd, "lastName"),
      phone: formStr(fd, "phone"),
    });
    await updateProfile(db, user.id, data);
    revalidatePath("/", "layout");
    return { ok: true, message: "Zapisano zmiany." };
  } catch (e) {
    return toActionError(e);
  }
}

export async function changePasswordAction(_prev: ActionResult | null, fd: FormData): Promise<ActionResult> {
  let forced = false;
  try {
    const session = await getSession();
    if (!session) throw new DomainError("Unauthorized");
    forced = session.user.mustChangePassword;
    const input = changePasswordSchema.parse({
      currentPassword: formStr(fd, "currentPassword") || undefined,
      newPassword: formStr(fd, "newPassword"),
      newPasswordRepeat: formStr(fd, "newPasswordRepeat"),
    });
    await changePassword(db, session.userId, input, session.id);
    setMustChangeCookie(await cookies(), false);
  } catch (e) {
    return toActionError(e);
  }
  if (forced) redirect("/");
  return { ok: true, message: "Hasło zostało zmienione. Pozostałe sesje zostały wylogowane." };
}
