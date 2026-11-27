import { describe, expect, test } from "vitest";
import { parseZlToGrosze, paymentShortfall, paymentStatusForAmount } from "@/domain/payments";

describe("REQ-RES-014: kwota wpłaty", () => {
  test("REQ-RES-014: status wynika z kwoty i ceny", () => {
    expect(paymentStatusForAmount(30000, null)).toBe("UNPAID");
    expect(paymentStatusForAmount(30000, 20000)).toBe("UNPAID");
    expect(paymentStatusForAmount(30000, 30000)).toBe("PAID");
    expect(paymentStatusForAmount(30000, 35000)).toBe("PAID");
    expect(paymentStatusForAmount(null, 100)).toBe("PAID");
    expect(paymentStatusForAmount(null, 0)).toBe("UNPAID");
  });

  test("REQ-RES-014: niedopłata tylko przy wpisanej kwocie i znanej cenie", () => {
    expect(paymentShortfall(30000, 20000)).toBe(10000);
    expect(paymentShortfall(30000, 30000)).toBe(0);
    expect(paymentShortfall(30000, 40000)).toBe(0);
    expect(paymentShortfall(30000, null)).toBe(0);
    expect(paymentShortfall(null, 100)).toBe(0);
  });

  test("REQ-RES-014: parsowanie kwoty w zł", () => {
    expect(parseZlToGrosze("150")).toBe(15000);
    expect(parseZlToGrosze("150,5")).toBe(15050);
    expect(parseZlToGrosze(" 1 200,99 zł")).toBe(120099);
    expect(parseZlToGrosze("")).toBeNull();
    expect(parseZlToGrosze("abc")).toBeUndefined();
    expect(parseZlToGrosze("-5")).toBeUndefined();
    expect(parseZlToGrosze("1,234")).toBeUndefined();
  });
});
