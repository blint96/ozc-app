/** Konfiguracja przez zmienne środowiskowe (constitution §3.5). */
export const env = {
  get appUrl() {
    return process.env.APP_URL ?? "http://localhost:3000";
  },
  get uploadDir() {
    return process.env.UPLOAD_DIR ?? "./data/uploads";
  },
  get maxUploadMb() {
    return Number(process.env.MAX_UPLOAD_MB ?? 15);
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  /** Cookie `secure` — w produkcji za HTTPS; lokalnie po http. */
  get secureCookies() {
    if (process.env.COOKIE_SECURE) return process.env.COOKIE_SECURE === "true";
    return (process.env.APP_URL ?? "").startsWith("https://");
  },
  get smtp() {
    const host = process.env.SMTP_HOST?.trim();
    if (!host) return null;
    return {
      host,
      port: Number(process.env.SMTP_PORT ?? 587),
      user: process.env.SMTP_USER || undefined,
      password: process.env.SMTP_PASSWORD || undefined,
      from: process.env.SMTP_FROM || "OZC <no-reply@localhost>",
      secure: process.env.SMTP_SECURE === "true",
    };
  },
};
