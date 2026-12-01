"use client";

import { useRef, type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { formatThousandsID } from "@/lib/format";

export interface RupiahInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange" | "inputMode"
  > {
  /** Raw numeric string (e.g. "10000") or number (e.g. 10000). */
  value: string | number;
  /** Receives clean raw digits string (e.g. "10000" or ""), never dotted. */
  onValueChange: (rawDigits: string) => void;
  /** Keep "0" visible instead of clearing to empty string. */
  allowZero?: boolean;
}

function positionAfterDigitCount(formatted: string, targetDigits: number): number {
  if (targetDigits <= 0) return 0;
  let count = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i])) {
      count++;
      if (count === targetDigits) return i + 1;
    }
  }
  return formatted.length;
}

export function RupiahInput({
  value,
  onValueChange,
  allowZero = false,
  onKeyDown,
  ...rest
}: RupiahInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const formattedValue = formatThousandsID(value, { allowZero });

  const applyDigitsWithCaret = (rawDigits: string, targetDigitsBeforeCaret: number) => {
    const normalized = rawDigits.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    const nextRaw = normalized === "0" && !allowZero ? "" : normalized;
    const nextFormatted = formatThousandsID(nextRaw, { allowZero });

    onValueChange(nextRaw);

    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || document.activeElement !== el) return;
      const pos = positionAfterDigitCount(nextFormatted, targetDigitsBeforeCaret);
      el.setSelectionRange(pos, pos);
    });
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const rawInput = e.target.value;
    const selStart = e.target.selectionStart ?? rawInput.length;
    const digitsBeforeCaret = rawInput.slice(0, selStart).replace(/\D/g, "").length;
    applyDigitsWithCaret(rawInput, digitsBeforeCaret);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;

    const el = e.currentTarget;
    if (
      e.key === "Backspace" &&
      el.selectionStart !== null &&
      el.selectionStart === el.selectionEnd &&
      el.selectionStart > 0 &&
      el.value[el.selectionStart - 1] === "."
    ) {
      e.preventDefault();
      const digitsBeforeCaret = el.value.slice(0, el.selectionStart).replace(/\D/g, "").length;
      if (digitsBeforeCaret > 0) {
        const allDigits = el.value.replace(/\D/g, "");
        const nextDigits =
          allDigits.slice(0, digitsBeforeCaret - 1) + allDigits.slice(digitsBeforeCaret);
        applyDigitsWithCaret(nextDigits, digitsBeforeCaret - 1);
      }
    }
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formattedValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      {...rest}
    />
  );
}
