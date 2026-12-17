import { useId, useState } from "react";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@workspace/ui/components/shadcn/field";
import { Input } from "@workspace/ui/components/shadcn/input";

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  description?: string;
}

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
