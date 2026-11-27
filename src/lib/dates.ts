import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { pl } from "date-fns/locale";

/** REQ-EVT-008: strefa wydarzeń Europe/Warsaw; w bazie UTC. */
export const EVENT_TZ = "Europe/Warsaw";

export function formatDateTime(d: Date | null | undefined): string {
  if (!d) return "—";
  return formatInTimeZone(d, EVENT_TZ, "d MMMM yyyy, HH:mm", { locale: pl });
}

export function formatDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return formatInTimeZone(d, EVENT_TZ, "d MMMM yyyy", { locale: pl });
}

export function formatShortDateTime(d: Date | null | undefined): string {
  if (!d) return "—";
  return formatInTimeZone(d, EVENT_TZ, "d MMMM, HH:mm", { locale: pl });
}

export function formatDateRange(a: Date, b: Date): string {
  const sameMonth = formatInTimeZone(a, EVENT_TZ, "yyyy-MM") === formatInTimeZone(b, EVENT_TZ, "yyyy-MM");
  if (sameMonth) {
    return `${formatInTimeZone(a, EVENT_TZ, "d")}–${formatInTimeZone(b, EVENT_TZ, "d MMMM yyyy", { locale: pl })}`;
  }
  return `${formatDate(a)} – ${formatDate(b)}`;
}

/** Wartość dla <input type="datetime-local"> w strefie wydarzenia. */
export function toLocalInput(d: Date | null | undefined): string {
  if (!d) return "";
  return formatInTimeZone(d, EVENT_TZ, "yyyy-MM-dd'T'HH:mm");
}

/** "2026-06-12T20:00" (czas warszawski) → Date UTC. */
export function fromLocalInput(v: string | undefined | null): Date | null {
  if (!v) return null;
  const d = fromZonedTime(v, EVENT_TZ);
  return Number.isNaN(d.getTime()) ? null : d;
}
