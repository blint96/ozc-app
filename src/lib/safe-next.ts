/** Bezpieczny adres powrotu po logowaniu (tylko ścieżki lokalne). */
export function safeNext(v: unknown, fallback = "/"): string {
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//")) return fallback;
  // znaki kontrolne / białe / backslash: przeglądarki je usuwają lub normalizują („/\t/evil.com” → „//evil.com”)
  if (/[\x00-\x20\x7f\\]/.test(v)) return fallback;
  try {
    const u = new URL(v, "http://local.invalid");
    if (u.origin !== "http://local.invalid") return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
