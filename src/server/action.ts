import { z } from "zod";
import { isDomainError } from "@/domain/errors";
import { errorMessage } from "@/lib/errors";
import { fieldErrors } from "@/lib/validation";

export type ActionError = { ok: false; error: string; fieldErrors?: Record<string, string>; code?: string };
export type ActionResult<T = unknown> = { ok: true; message?: string; data?: T } | ActionError;

/** Zamienia wyjątki na wynik akcji z polskim komunikatem. */
export function toActionError(e: unknown): ActionError {
  if (e instanceof z.ZodError) {
    return { ok: false, error: "Popraw błędy w formularzu.", fieldErrors: fieldErrors(e), code: "ValidationFailed" };
  }
  if (isDomainError(e)) return { ok: false, error: errorMessage(e), code: e.code };
  // redirect()/notFound() z Next — przepuszczamy dalej
  if (e && typeof e === "object" && "digest" in e && typeof (e as { digest: unknown }).digest === "string") {
    const d = (e as { digest: string }).digest;
    if (d.startsWith("NEXT_REDIRECT") || d.startsWith("NEXT_HTTP_ERROR") || d === "NEXT_NOT_FOUND") throw e;
  }
  console.error(e);
  return { ok: false, error: errorMessage(e) };
}

export function formBool(fd: FormData, name: string): boolean {
  const v = fd.get(name);
  return v === "on" || v === "true" || v === "1";
}

export function formStr(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === "string" ? v : "";
}
