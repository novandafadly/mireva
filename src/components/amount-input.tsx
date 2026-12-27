"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { caretAfterFormat, formatAmountTyping } from "@/lib/amount-format";

/**
 * Isian nominal Rupiah dengan titik ribuan saat mengetik. Tetap tak terkontrol: `name`,
 * `defaultValue`, dan reset formulir bekerja seperti `Input` biasa, dan server membaca nilai yang
 * sama lewat `parseRupiah`.
 */
export function AmountInput({
  onInput,
  ...props
}: Omit<React.ComponentProps<"input">, "type" | "inputMode">) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      onInput={(event) => {
        const el = event.currentTarget;
        const before = el.value;
        const after = formatAmountTyping(before);
        if (after !== before) {
          const caret = el.selectionStart ?? before.length;
          el.value = after;
          const next = caretAfterFormat(before, caret, after);
          el.setSelectionRange(next, next);
        }
        onInput?.(event);
      }}
    />
  );
}
