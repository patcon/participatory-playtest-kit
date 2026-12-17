import { useState } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Input } from "@workspace/ui/components/shadcn/input";

/** `text` as a whole number between `min` and `max`, or null when it isn't one. */
export function countOf(text: string, min: number, max: number): number | null {
  const n = Number(text);
  return text.trim() === "" || !Number.isInteger(n) ? null : Math.min(max, Math.max(min, n));
}

/**
 * A whole number between `min` and `max`, such as how many sims to run. − and + step it at once.
 * A typed number takes effect only when the field loses focus or on Enter, clamped to the range,
 * so typing 30 over 33 never passes through 3; Escape puts it back. `children` follow the +, such
 * as a unit.
 */
export function CountStepper({
  label,
  value,
  min,
  max,
  disabled = false,
  onChange,
  id,
  children,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number) => void;
  id?: string;
  children?: React.ReactNode;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = draft === null ? null : countOf(draft, min, max);
    setDraft(null);
    if (next !== null && next !== value) {
      onChange(next);
    }
  };
  return (
    <div className="flex items-center gap-2">
      <Button
        aria-label={`One fewer: ${label}`}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
        size="icon"
        variant="outline"
      >
        <MinusIcon />
      </Button>
      <Input
        aria-invalid={draft !== null && countOf(draft, min, max) === null}
        aria-label={label}
        className="w-16 [appearance:textfield] text-center tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        data-testid="count-stepper"
        disabled={disabled}
        id={id}
        inputMode="numeric"
        max={max}
        min={min}
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setDraft(null);
          }
        }}
        type="number"
        value={draft ?? String(value)}
      />
      <Button
        aria-label={`One more: ${label}`}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        size="icon"
        variant="outline"
      >
        <PlusIcon />
      </Button>
      {children}
    </div>
  );
}
