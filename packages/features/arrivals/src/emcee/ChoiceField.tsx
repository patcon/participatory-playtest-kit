import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";

export interface Choice<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

interface ChoiceFieldProps<T extends string> {
  label: string;
  value: T;
  choices: ReadonlyArray<Choice<T>>;
  onChange?: (value: T) => void;
}

export function ChoiceField<T extends string>({
  label,
  value,
  choices,
  onChange,
}: ChoiceFieldProps<T>) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select<T>
        items={choices.map((choice) => ({ ...choice }))}
        onValueChange={(next) => next !== null && next !== value && onChange?.(next)}
        value={value}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {choices.map((choice) => (
            <SelectItem disabled={choice.disabled} key={choice.value} value={choice.value}>
              {choice.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function PlannedSelect({
  label,
  current,
  planned,
}: {
  label: string;
  current: string;
  planned: ReadonlyArray<string>;
}) {
  return (
    <ChoiceField
      choices={[
        { label: current, value: current },
        ...planned.map((option) => ({
          disabled: true,
          label: `${option} (still to come)`,
          value: option,
        })),
      ]}
      label={label}
      value={current}
    />
  );
}
