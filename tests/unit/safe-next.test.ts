import { describe, expect, test } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  test("REQ-MAP-022 / AC-MAP-005: powrót tylko na ścieżki lokalne (brak open redirect)", () => {
    expect(safeNext("/e/ozc-2026/mapa?house=abc")).toBe("/e/ozc-2026/mapa?house=abc");
    for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "https://evil.com", "javascript:alert(1)", " /x", null, 5]) {
      expect(safeNext(bad)).toBe("/");
    }
  });
});
