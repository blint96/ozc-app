/** Bezpieczny adres powrotu po logowaniu (tylko ścieżki lokalne). */
export function safeNext(v: unknown, fallback = "/"): string {
  if (typeof v !== "string" || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return fallback;
  return v;
}
