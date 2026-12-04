"use client";

import { useRef } from "react";
import { toAsciiDigits } from "@/lib/i18n/digits";
import { cn } from "@/lib/utils";

/**
 * A one-time code as a row of single-digit boxes. Typing moves to the next box, Backspace
 * to the previous one, and pasting fills them all. Bangla digits are taken as ASCII.
 */
export function CodeInput({
  value,
  onChange,
  length = 6,
  invalid,
  disabled,
  autoFocus,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  // read out for each box: "Code digit 1 of 6"
  label: (index: number) => string;
}) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  // an empty box in the middle is a space, so the digits after it keep their place
  const digits = Array.from({ length }, (_, i) => (value[i] ?? "").trim());
  const emit = (next: string[]) => onChange(next.map((d) => d || " ").join("").trimEnd());

  const focus = (index: number) => {
    const box = boxes.current[Math.max(0, Math.min(length - 1, index))];
    box?.focus();
    box?.select();
  };

  // digits typed or pasted into one box: written from that box onwards
  const put = (index: number, typed: string) => {
    const clean = toAsciiDigits(typed).replace(/\D/g, "");
    if (!clean) return;
    const next = [...digits];
    clean
      .slice(0, length - index)
      .split("")
      .forEach((d, i) => (next[index + i] = d));
    emit(next.slice(0, length));
    focus(index + clean.length);
  };

  const clear = (index: number) => {
    const next = [...digits];
    next[index] = "";
    emit(next);
  };

  return (
    <div className="flex justify-center gap-2" onPaste={(e) => (e.preventDefault(), put(0, e.clipboardData.getData("text")))}>
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          value={digit}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && i === 0}
          disabled={disabled}
          aria-label={label(i)}
          aria-invalid={invalid || undefined}
          className={cn(
            "size-11 rounded-lg border bg-background text-center text-lg font-semibold tabular-nums shadow-xs outline-none transition-[color,box-shadow]",
            "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
            digit && "border-primary/60",
            invalid && "border-destructive ring-destructive/20",
          )}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const typed = e.target.value.replace(digit, "") || e.target.value;
            if (typed) put(i, typed);
            else clear(i);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digit) {
              e.preventDefault();
              clear(i - 1 < 0 ? 0 : i - 1);
              focus(i - 1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              focus(i - 1);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              focus(i + 1);
            }
          }}
        />
      ))}
    </div>
  );
}
