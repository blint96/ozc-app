/**
 * REQ-MAP-007: import CSV do tabeli domków (aktualizacja istniejących po nazwie).
 * Format (nagłówek opcjonalny, separator „;” lub „,”):  nazwa;sloty;cena_zl;aktywny;min_osob
 * (min_osob: liczba, „-” = usuń minimum — REQ-MAP-010)
 * Kształtów nie da się zaimportować — nowe domki rysuje się na mapie.
 */
export interface HouseCsvRow {
  name: string;
  capacity?: number;
  /** null = usuń minimum */
  minOccupancy?: number | null;
  priceZl?: string;
  active?: boolean;
}

export function parseHouseCsv(text: string): { rows: HouseCsvRow[]; errors: string[] } {
  const rows: HouseCsvRow[] = [];
  const errors: string[] = [];
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  lines.forEach((line, i) => {
    const sep = line.includes(";") ? ";" : ",";
    const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    if (i === 0 && /^nazwa$/i.test(cols[0])) return;
    const [name, cap, price, active, min] = cols;
    if (!name) return errors.push(`Wiersz ${i + 1}: brak nazwy`);
    const row: HouseCsvRow = { name };
    if (cap) {
      const n = Number(cap);
      if (!Number.isInteger(n) || n < 1) return errors.push(`Wiersz ${i + 1}: nieprawidłowa liczba slotów „${cap}”`);
      row.capacity = n;
    }
    if (price !== undefined && price !== "") {
      if (Number.isNaN(Number(price.replace(",", ".")))) return errors.push(`Wiersz ${i + 1}: nieprawidłowa cena „${price}”`);
      row.priceZl = price;
    }
    if (active) row.active = !/^(0|nie|false|n)$/i.test(active);
    if (min) {
      if (min === "-") row.minOccupancy = null;
      else {
        const n = Number(min);
        if (!Number.isInteger(n) || n < 1) return errors.push(`Wiersz ${i + 1}: nieprawidłowa minimalna liczba osób „${min}”`);
        row.minOccupancy = n;
      }
    }
    rows.push(row);
  });
  return { rows, errors };
}
