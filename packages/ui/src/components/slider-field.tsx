import { useId, useState } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Slider } from "@workspace/ui/components/shadcn/slider";

const twoPlaces = (value: number) => value.toFixed(2);

/**
 * A labelled slider showing its value, for a setting that round-trips through a server: it shows the
 * drag as it goes and calls `onChange` once, on release, then shows `value` again as soon as it
 * changes. A drag that turns into a scroll goes back to `value`.
 */
export function SliderField({
  label,
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.01,
  format = twoPlaces,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (value: number) => string;
  disabled?: boolean;
}) {
  const id = useId();
  // The drag, against the value it started from: stale, and so ignored, once `value` moves.
  const [draft, setDraft] = useState<{ from: number; value: number } | null>(null);
  const shown = draft !== null && draft.from === value ? draft.value : value;
  return (
    <Field>
      <div className="flex items-baseline justify-between gap-2">
        <FieldLabel id={id}>{label}</FieldLabel>
        <span className="text-muted-foreground tabular-nums">{format(shown)}</span>
      </div>
      <Slider
        aria-labelledby={id}
        disabled={disabled}
        max={max}
        min={min}
        onValueChange={(next) => setDraft({ from: value, value: next })}
        // The browser took the touch over to scroll the page, so it was never a drag.
        onPointerCancel={() => setDraft(null)}
        onValueCommit={(next, { event }) => {
          if (event?.type !== "pointercancel") {
            onChange(next);
          }
        }}
        step={step}
        value={shown}
      />
    </Field>
  );
}
