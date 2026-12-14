import { useId, useState } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Called with each whole number in range typed; anything else waits until it is one. */
  onChange: (value: number) => void;
  description?: string;
}

/** A whole-number input that lets you clear it while typing, and shows `value` again once you leave it. */
export function NumberField({ label, value, min, max, onChange, description }: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const parsed = draft === null ? value : Number(draft);
  const valid = Number.isInteger(parsed) && parsed >= min && parsed <= max;

  return (
    <Field data-invalid={!valid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        aria-invalid={!valid}
        id={id}
        inputMode="numeric"
        max={max}
        min={min}
        onBlur={() => setDraft(null)}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          const next = Number(text);
          if (text !== "" && Number.isInteger(next) && next >= min && next <= max) {
            onChange(next);
          }
        }}
        type="number"
        value={draft ?? String(value)}
      />
      {valid ? (
        description && <FieldDescription>{description}</FieldDescription>
      ) : (
        <FieldError>{`A whole number from ${min} to ${max}`}</FieldError>
      )}
    </Field>
  );
}
