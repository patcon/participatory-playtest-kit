import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { brightened } from "../scrub.ts";

/**
 * A labelled picker for any bright colour: a dark one picked is brightened. It calls `onChange` once per colour chosen, as the browser's
 * `change` event does; React's `onChange` is `input`, which comes at every step of a drag.
 */
export function ColourField({
  label,
  value,
  onChange,
}: {
  label: string;
  /** `#rrggbb`. */
  value: string;
  onChange: (hex: string) => void;
}) {
  const id = useId();
  const listen = (input: HTMLInputElement | null) => {
    const choose = () => {
      if (input) {
        input.value = brightened(input.value);
        onChange(input.value);
      }
    };
    input?.addEventListener("change", choose);
    return () => input?.removeEventListener("change", choose);
  };
  return (
    <Field orientation="horizontal">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        className="h-9 w-16 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
        defaultValue={value}
        id={id}
        // The picker keeps its own colour while it's open; a new one from the room starts it again.
        key={value}
        ref={listen}
        type="color"
      />
    </Field>
  );
}
