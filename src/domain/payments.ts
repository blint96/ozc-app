import type { PaymentStatus } from "@prisma/client";

/**
 * REQ-RES-014: status płatności wynikający z wpisanej kwoty.
 * Domek bez ceny → każda dodatnia wpłata oznacza „opłacone”.
 */
export function paymentStatusForAmount(price: number | null, paidAmount: number | null): PaymentStatus {
  if (paidAmount === null || paidAmount <= 0) return "UNPAID";
  if (price === null) return "PAID";
  return paidAmount >= price ? "PAID" : "UNPAID";
}

/** REQ-RES-014: niedopłata w groszach (0 = brak). Liczona tylko, gdy admin wpisał kwotę i domek ma cenę. */
export function paymentShortfall(price: number | null, paidAmount: number | null): number {
  if (paidAmount === null || price === null) return 0;
  return Math.max(0, price - paidAmount);
}

/** „150”, „150,50”, „150.5 zł” → grosze; puste → null; niepoprawne → undefined. */
export function parseZlToGrosze(raw: string): number | null | undefined {
  const s = raw.replace(/zł/i, "").replace(/\s/g, "").replace(",", ".");
  if (s === "") return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) return undefined;
  return Math.round(Number(s) * 100);
}
