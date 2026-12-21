import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";

export interface SelectItemOf<T extends string> {
  label: string;
  value: T;
}

/** A labelled select over `items`. */
export function SelectField<T extends string>({
  label,
  items,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  items: ReadonlyArray<SelectItemOf<T>>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select<T>
        disabled={disabled}
        items={[...items]}
        onValueChange={(next) => next !== null && onChange(next)}
        value={value}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
