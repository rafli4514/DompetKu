const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatIDR(amount: number): string {
  return idrFormatter.format(amount);
}

/**
 * Formats integer digits with Indonesian dot thousand separators:
 * 1000 -> "1.000", 1500000 -> "1.500.000".
 */
export function formatThousandsID(
  value: number | string | null | undefined,
  options?: { allowZero?: boolean }
): string {
  if (value === null || value === undefined) return "";
  const digits = String(value).replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  if (normalized === "0" && !options?.allowZero) return "";
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Parses a formatted Indonesian Rupiah string ("1.500.000") into a plain integer (1500000).
 */
export function parseRupiahDigits(value: string | number | null | undefined): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  }
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return 0;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Formats standalone integer amounts (>= 4 digits) inside natural-language text
 * with dot thousand separators ("kopi 10000" -> "kopi 10.000"), while leaving
 * shorthand decimals ("1.5jt", "1.5 juta", "10rb") and dates ("2026-12-01") untouched.
 */
export function formatInlineNumbersInText(text: string): string {
  return text.replace(
    /(?<![A-Za-z0-9,/-])(\d+(?:\.\d+)*)(?![A-Za-z0-9,/-])/g,
    (match, _group, offset: number, full: string) => {
      const rest = full.slice(offset + match.length);
      // Preserve decimals before Indonesian unit words like "1.5 juta" or "2.5 rb"
      if (match.includes(".") && /^\s*(?:jt|juta|rb|ribu|k)\b/i.test(rest)) {
        const parts = match.split(".");
        if (parts.length === 2 && parts[1].length <= 2) {
          return match;
        }
      }
      const digits = match.replace(/\./g, "");
      if (digits.length < 4) {
        return digits;
      }
      return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }
  );
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
