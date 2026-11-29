import { formatDateTime } from "@/lib/dates";
import { env } from "./env";
import type { EmailMessage } from "./mailer";

/** REQ-ADM-002, REQ-ADM-003: szablony HTML + tekst, po polsku, z nazwą wydarzenia. */
interface Ctx {
  to: string;
  nickname: string;
  eventName: string;
  eventSlug: string;
  houseName: string;
  reservationClosesAt?: Date | null;
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function layout(title: string, bodyHtml: string, eventName: string) {
  return `<!doctype html><html lang="pl"><body style="font-family:Arial,sans-serif;background:#fafafa;padding:24px;color:#18181b">
<div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:24px">
<p style="color:#c2410c;font-weight:bold;margin:0 0 8px">${esc(eventName)}</p>
<h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>
${bodyHtml}
<p style="color:#71717a;font-size:12px;margin-top:24px">Wiadomość wysłana automatycznie przez system zapisów OZC.</p>
</div></body></html>`;
}

const mapUrl = (slug: string) => `${env.appUrl}/e/${slug}/mapa`;
const myUrl = (slug: string) => `${env.appUrl}/e/${slug}/moja-rezerwacja`;

export function reservationConfirmedEmail(c: Ctx): EmailMessage {
  const deadline = c.reservationClosesAt ? formatDateTime(c.reservationClosesAt) : null;
  const subject = `${c.eventName}: potwierdzenie rezerwacji — ${c.houseName}`;
  const text = [
    `Cześć ${c.nickname}!`,
    ``,
    `Twoja rezerwacja miejsca w domku „${c.houseName}” na ${c.eventName} została potwierdzona.`,
    deadline ? `Możesz ją anulować do ${deadline}.` : ``,
    `Mapa: ${mapUrl(c.eventSlug)}`,
    `Twoja rezerwacja: ${myUrl(c.eventSlug)}`,
  ].join("\n");
  const html = layout(
    "Rezerwacja potwierdzona",
    `<p>Cześć <b>${esc(c.nickname)}</b>!</p>
<p>Twoja rezerwacja miejsca w domku <b>${esc(c.houseName)}</b> została potwierdzona.</p>
${deadline ? `<p>Możesz ją anulować do <b>${esc(deadline)}</b>.</p>` : ""}
<p><a href="${myUrl(c.eventSlug)}" style="color:#c2410c">Zobacz swoją rezerwację</a> · <a href="${mapUrl(c.eventSlug)}" style="color:#c2410c">Mapa ośrodka</a></p>`,
    c.eventName,
  );
  return { to: c.to, subject, text, html };
}

export function reservationCancelledEmail(c: Ctx & { byAdmin: boolean }): EmailMessage {
  const subject = `${c.eventName}: rezerwacja anulowana — ${c.houseName}`;
  const who = c.byAdmin ? "przez organizatora" : "na Twoją prośbę";
  const text = `Cześć ${c.nickname}!\n\nTwoja rezerwacja w domku „${c.houseName}” na ${c.eventName} została anulowana ${who}.\nMapa: ${mapUrl(c.eventSlug)}`;
  const html = layout(
    "Rezerwacja anulowana",
    `<p>Cześć <b>${esc(c.nickname)}</b>!</p><p>Twoja rezerwacja w domku <b>${esc(c.houseName)}</b> została anulowana ${who}.</p>
<p><a href="${mapUrl(c.eventSlug)}" style="color:#c2410c">Mapa ośrodka</a></p>`,
    c.eventName,
  );
  return { to: c.to, subject, text, html };
}

export function reservationMovedEmail(c: Ctx & { fromHouse: string }): EmailMessage {
  const subject = `${c.eventName}: zmiana domku — ${c.houseName}`;
  const text = `Cześć ${c.nickname}!\n\nOrganizator przeniósł Twoją rezerwację z domku „${c.fromHouse}” do „${c.houseName}”.\nTwoja rezerwacja: ${myUrl(c.eventSlug)}`;
  const html = layout(
    "Zmiana domku",
    `<p>Cześć <b>${esc(c.nickname)}</b>!</p><p>Organizator przeniósł Twoją rezerwację z domku <b>${esc(c.fromHouse)}</b> do <b>${esc(c.houseName)}</b>.</p>
<p><a href="${myUrl(c.eventSlug)}" style="color:#c2410c">Zobacz swoją rezerwację</a></p>`,
    c.eventName,
  );
  return { to: c.to, subject, text, html };
}

// ---------- REQ-CAR-014: zgłoszenia aut ----------

interface CarCtx {
  to: string;
  nickname: string;
  eventName: string;
  eventSlug: string;
  carName: string;
}

const myCarUrl = (slug: string) => `${env.appUrl}/e/${slug}/moje-auto`;

export function carApprovedEmail(c: CarCtx): EmailMessage {
  const subject = `${c.eventName}: Twoje auto zostało zaakceptowane — ${c.carName}`;
  const text = `Cześć ${c.nickname}!\n\nOrganizator zaakceptował Twoje auto „${c.carName}” — jest już widoczne w galerii ${c.eventName}.\nTwoje auto: ${myCarUrl(c.eventSlug)}`;
  const html = layout(
    "Auto zaakceptowane",
    `<p>Cześć <b>${esc(c.nickname)}</b>!</p><p>Organizator zaakceptował Twoje auto <b>${esc(c.carName)}</b> — jest już widoczne w galerii.</p>
<p><a href="${myCarUrl(c.eventSlug)}" style="color:#c2410c">Zobacz swoje auto</a></p>`,
    c.eventName,
  );
  return { to: c.to, subject, text, html };
}

export function carRevokedEmail(c: CarCtx & { reason: string | null }): EmailMessage {
  const subject = `${c.eventName}: cofnięto akceptację auta — ${c.carName}`;
  const why = c.reason ? `\nPowód: ${c.reason}` : "";
  const text = `Cześć ${c.nickname}!\n\nOrganizator cofnął akceptację Twojego auta „${c.carName}” — auto nie jest teraz widoczne w galerii ${c.eventName}.${why}\nTwoje auto: ${myCarUrl(c.eventSlug)}`;
  const html = layout(
    "Cofnięto akceptację auta",
    `<p>Cześć <b>${esc(c.nickname)}</b>!</p><p>Organizator cofnął akceptację Twojego auta <b>${esc(c.carName)}</b> — auto nie jest teraz widoczne w galerii.</p>
${c.reason ? `<p>Powód: <i>${esc(c.reason)}</i></p>` : ""}
<p><a href="${myCarUrl(c.eventSlug)}" style="color:#c2410c">Zobacz swoje auto</a></p>`,
    c.eventName,
  );
  return { to: c.to, subject, text, html };
}
