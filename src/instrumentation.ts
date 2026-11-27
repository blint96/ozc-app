/** REQ-AUTH-008: przy starcie serwera tworzy pierwszego admina z env (jeśli podano). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NICK } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    try {
      const { db } = await import("./server/db");
      const { ensureAdmin } = await import("./domain/users");
      const r = await ensureAdmin(db, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, nickname: ADMIN_NICK || "Organizator" });
      if (r.created) console.log(JSON.stringify({ level: "info", msg: "admin created", email: r.user.email }));
    } catch (e) {
      console.error(JSON.stringify({ level: "error", msg: "admin bootstrap failed", error: String(e) }));
    }
  }
  if (process.env.SMTP_HOST) {
    const { startEmailWorker } = await import("./server/mailer");
    startEmailWorker();
  }
}
