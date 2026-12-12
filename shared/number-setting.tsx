import { useEffect, useState } from "react";
import { Input } from "./ui/input";
import { cn } from "./utils";

/** Numeric setting that lets the field be cleared while typing; out-of-range text snaps back on blur. */
export function NumberSetting({ value, min, max, step, disabled, label, className, onChange }: {
  value: number; min: number; max?: number; step?: number; disabled?: boolean; label: string; className?: string;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const valid = (n: number) => Number.isFinite(n) && n >= min && (max === undefined || n <= max);
  return <Input type="number" inputMode="numeric" min={min} max={max} step={step} value={text} disabled={disabled}
    aria-label={label} className={cn("h-7 px-2 text-right tabular-nums", className)}
    onChange={e => {
      setText(e.target.value);
      const n = Math.floor(Number(e.target.value));
      if (e.target.value !== "" && valid(n)) onChange(n);
    }}
    onBlur={() => setText(String(value))} />;
}
