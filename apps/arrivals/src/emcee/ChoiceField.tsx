import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Listed, but can't be picked: still to come. */
  disabled?: boolean;
}

interface ChoiceFieldProps<T extends string> {
  label: string;
  value: T;
  choices: ReadonlyArray<Choice<T>>;
  /** Called with the choice picked; without it, the field only shows `value`. */
  onChange?: (value: T) => void;
}

/** A labelled select of `choices`, its disabled ones listed but out of reach. */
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

/**
 * A setting that isn't built yet: it shows what phones do today, and lists what's still to come
 * (disabled). Picking the one option there is changes nothing, so it sends nothing.
 */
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
