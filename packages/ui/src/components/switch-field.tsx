import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Switch } from "@workspace/ui/components/shadcn/switch";

/** A switch with its label after it. */
export function SwitchField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal">
      <Switch checked={checked} id={id} onCheckedChange={onChange} />
      <FieldLabel className="font-normal" htmlFor={id}>
        {label}
      </FieldLabel>
    </Field>
  );
}
