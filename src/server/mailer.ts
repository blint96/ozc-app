import nodemailer, { type Transporter } from "nodemailer";
import type { Db } from "./db";
import { db as defaultDb } from "./db";
import { env } from "./env";

/**
 * REQ-ADM-001, REQ-ADM-004: e-maile opcjonalne. Bez SMTP_HOST nic nie trafia do kolejki (AC-ADM-001).
 * Wysyłka przez kolejkę OutboxEmail z ponowieniami (max 5 prób, backoff wykładniczy).
 */
export const MAX_ATTEMPTS = 5;

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export function isEmailEnabled(): boolean {
  return env.smtp !== null;
}

export async function enqueueEmail(db: Db, msg: EmailMessage): Promise<void> {
  if (!isEmailEnabled()) return;
  if (!msg.to || msg.to.endsWith(".invalid")) return;
  await db.outboxEmail.create({ data: msg });
}

type Sender = (msg: EmailMessage) => Promise<void>;

let transport: Transporter | null = null;
function smtpSender(): Sender {
  return async (msg) => {
    const cfg = env.smtp;
    if (!cfg) throw new Error("SMTP not configured");
    transport ??= nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: cfg.user ? { user: cfg.user, pass: cfg.password } : undefined,
      connectionTimeout: 10_000,
    });
    await transport.sendMail({ from: cfg.from, to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
  };
}

export function backoffMs(attempts: number): number {
  return Math.min(60 * 60_000, 30_000 * 2 ** Math.max(0, attempts - 1));
}

/** Przetwarza jedną porcję kolejki (FOR UPDATE SKIP LOCKED). Zwraca liczbę wysłanych. */
export async function processOutbox(
  db: import("@prisma/client").PrismaClient,
  send: Sender = smtpSender(),
  now = new Date(),
  batch = 20,
): Promise<number> {
  let sent = 0;
  await db.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<{ id: string; to: string; subject: string; html: string; text: string; attempts: number }[]>`
        SELECT id, "to", subject, html, text, attempts FROM "OutboxEmail"
        WHERE "sentAt" IS NULL AND attempts < ${MAX_ATTEMPTS} AND "nextAttemptAt" <= ${now}
        ORDER BY "createdAt" LIMIT ${batch} FOR UPDATE SKIP LOCKED`;
      for (const r of rows) {
        try {
          await send(r);
          await tx.outboxEmail.update({ where: { id: r.id }, data: { sentAt: new Date(), attempts: r.attempts + 1, lastError: null } });
          sent++;
        } catch (e) {
          const attempts = r.attempts + 1;
          await tx.outboxEmail.update({
            where: { id: r.id },
            data: { attempts, lastError: String(e).slice(0, 500), nextAttemptAt: new Date(now.getTime() + backoffMs(attempts)) },
          });
        }
      }
    },
    { timeout: 120_000 },
  );
  return sent;
}

let started = false;
export function startEmailWorker(intervalMs = 10_000) {
  if (started || !isEmailEnabled()) return;
  started = true;
  const tick = async () => {
    try {
      await processOutbox(defaultDb);
    } catch (e) {
      console.error(JSON.stringify({ level: "error", msg: "email worker", error: String(e) }));
    }
  };
  setInterval(tick, intervalMs).unref?.();
}
