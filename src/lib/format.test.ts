import { describe, expect, it } from "vitest";
import {
  formatIDR,
  formatInlineNumbersInText,
  formatShortDate,
  formatThousandsID,
  parseRupiahDigits,
} from "./format";

describe("formatThousandsID", () => {
  it.each([
    [1000, "1.000"],
    [1500000, "1.500.000"],
    ["00025000", "25.000"],
    ["Rp 45.500", "45.500"],
    ["", ""],
    [null, ""],
    [undefined, ""],
    ["0", ""],
  ])("formats %s into %s", (input, want) => {
    expect(formatThousandsID(input)).toBe(want);
  });

  it("preserves explicit zero when allowZero is enabled", () => {
    expect(formatThousandsID(0, { allowZero: true })).toBe("0");
    expect(formatThousandsID("000", { allowZero: true })).toBe("0");
  });
});

describe("parseRupiahDigits", () => {
  it.each([
    ["1.500.000", 1500000],
    ["Rp 28.500", 28500],
    ["abc", 0],
    ["", 0],
    [null, 0],
    [undefined, 0],
  ])("parses string %s into %d", (input, want) => {
    expect(parseRupiahDigits(input)).toBe(want);
  });

  it("clamps negative and non-finite numbers to 0 and rounds floats", () => {
    expect(parseRupiahDigits(-50000)).toBe(0);
    expect(parseRupiahDigits(Number.NaN)).toBe(0);
    expect(parseRupiahDigits(Number.POSITIVE_INFINITY)).toBe(0);
    expect(parseRupiahDigits(28500.6)).toBe(28501);
  });
});

describe("formatInlineNumbersInText", () => {
  it("formats standalone 4+ digit integers with Indonesian dot separators", () => {
    expect(formatInlineNumbersInText("kopi kenangan 28000 pakai gopay")).toBe(
      "kopi kenangan 28.000 pakai gopay"
    );
    expect(formatInlineNumbersInText("gaji 12500000 masuk bca")).toBe(
      "gaji 12.500.000 masuk bca"
    );
  });

  it("preserves Indonesian shorthand decimals, 3-digit numbers, and ISO dates", () => {
    expect(formatInlineNumbersInText("gaji 1.5jt masuk bca")).toBe("gaji 1.5jt masuk bca");
    expect(formatInlineNumbersInText("bonus 2.5 juta")).toBe("bonus 2.5 juta");
    expect(formatInlineNumbersInText("beli kopi 500")).toBe("beli kopi 500");
    expect(formatInlineNumbersInText("bayar 2026-12-01 sebesar 50000")).toBe(
      "bayar 2026-12-01 sebesar 50.000"
    );
  });
});

describe("formatIDR & formatShortDate", () => {
  it("formats IDR currency without decimal digits", () => {
    const formatted = formatIDR(1500000).replace(/\u00a0/g, " ");
    expect(formatted).toBe("Rp 1.500.000");
  });

  it("returns original input when given an invalid date string", () => {
    expect(formatShortDate("not-a-date")).toBe("not-a-date");
  });
});
