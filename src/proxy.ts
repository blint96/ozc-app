import { NextResponse, type NextRequest } from "next/server";

/**
 * REQ-AUTH-007 / AC-AUTH-006: po resecie hasła przez admina użytkownik nie może wejść
 * na żadną stronę poza zmianą hasła. Właściwa autoryzacja i tak dzieje się w akcjach serwera.
 */
const ALLOWED_WHEN_MUST_CHANGE = ["/profil/haslo", "/wyloguj", "/api/health"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (req.cookies.get("ozc_mcp")?.value === "1" && req.cookies.get("ozc_session")) {
    if (!ALLOWED_WHEN_MUST_CHANGE.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
      return NextResponse.redirect(new URL("/profil/haslo", req.url));
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|uploads/).*)"],
};
