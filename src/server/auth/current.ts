import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "../db";
import { env } from "../env";
import { SESSION_COOKIE, SESSION_TTL_MS, createSession, validateSessionToken } from "./sessions";
import { requireAdminPolicy, requireUserPolicy, type CurrentUser } from "@/domain/policies";

/** Flaga w cookie: użytkownik musi zmienić hasło (proxy przekierowuje każdą stronę). REQ-AUTH-007 */
export const MUST_CHANGE_COOKIE = "ozc_mcp";

export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return validateSessionToken(db, token);
});

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const s = await getSession();
  if (!s) return null;
  const { id, role, nickname, email, mustChangePassword } = s.user;
  return { id, role, nickname, email, mustChangePassword };
});

/** Dla stron: brak sesji → logowanie z powrotem na bieżącą stronę. */
export async function requireUserPage(nextPath?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/logowanie${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
  if (user.mustChangePassword) redirect("/profil/haslo");
  return user;
}

/** Dla stron admina — zwykły użytkownik dostaje 404 (nie zdradzamy istnienia panelu). */
export async function requireAdminPage(): Promise<CurrentUser> {
  const user = await requireUserPage("/admin");
  if (user.role !== "ADMIN") {
    const { notFound } = await import("next/navigation");
    notFound();
  }
  return user;
}

/** Dla akcji serwera: rzuca DomainError (Unauthorized/Forbidden/MustChangePassword). */
export async function requireUser(): Promise<CurrentUser> {
  return requireUserPolicy(await getCurrentUser());
}
export async function requireAdmin(): Promise<CurrentUser> {
  return requireAdminPolicy(await getCurrentUser());
}

export async function startSession(userId: string, mustChangePassword: boolean) {
  const { token } = await createSession(db, userId);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.secureCookies,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  setMustChangeCookie(jar, mustChangePassword);
}

type Jar = Awaited<ReturnType<typeof cookies>>;
export function setMustChangeCookie(jar: Jar, on: boolean) {
  if (on) jar.set(MUST_CHANGE_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/", secure: env.secureCookies });
  else jar.delete(MUST_CHANGE_COOKIE);
}

export async function clearSessionCookies() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(MUST_CHANGE_COOKIE);
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  // Ostatnia wartość = adres widziany przez nasze proxy (Caddy nadpisuje nagłówek od niezaufanych klientów).
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",").map((s) => s.trim()).filter(Boolean).at(-1) ?? "unknown";
  return h.get("x-real-ip") ?? "local";
}
