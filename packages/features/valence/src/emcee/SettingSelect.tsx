import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";

/** One labelled select over `items`. */
export function SettingSelect({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: Array<{ label: string; value: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select<string>
        items={items}
        onValueChange={(next) => next !== null && onChange(next)}
        value={value}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        {/* As wide as its longest item, so none is cut off on a narrow phone. */}
        <SelectContent className="w-auto min-w-(--anchor-width)">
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
