import { describe, expect, test } from "vitest";
import { parseHouseCsv } from "@/lib/house-csv";
import { toCsv } from "@/lib/csv";

describe("CSV", () => {
  test("REQ-MAP-007: import CSV domków", () => {
    const { rows, errors } = parseHouseCsv("nazwa;sloty;cena;aktywny\nDomek 1;6;300;tak\nDomek 2;4;;nie\nDomek 3;x\n");
    expect(rows).toEqual([
      { name: "Domek 1", capacity: 6, priceZl: "300", active: true },
      { name: "Domek 2", capacity: 4, active: false },
    ]);
    expect(errors).toEqual(["Wiersz 4: nieprawidłowa liczba slotów „x”"]);
  });

  test("REQ-MAP-010: kolumna min_osob (liczba, „-” = usuń)", () => {
    const { rows, errors } = parseHouseCsv("Domek 1;6;;;4\nDomek 2;;;;-\nDomek 3;;;;0\n");
    expect(rows).toEqual([
      { name: "Domek 1", capacity: 6, minOccupancy: 4 },
      { name: "Domek 2", minOccupancy: null },
    ]);
    expect(errors).toEqual(["Wiersz 3: nieprawidłowa minimalna liczba osób „0”"]);
  });

  test("REQ-RES-009: eksport z BOM, separator ;, escapowanie i ochrona przed formułami", () => {
    const csv = toCsv(["a", "b"], [["Żółć; \"x\"", "=SUM(A1)"]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"Żółć; ""x"""');
    expect(csv).toContain("'=SUM(A1)");
  });
});
