import { useId } from "react";
import { SelectField } from "@workspace/ui/components/select-field";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import type { AvatarStyle } from "../canvas/avatarStyles.ts";
import type { CanvasSettings } from "../feature.ts";

const AVATARS: Array<{ label: string; value: AvatarStyle | "none" }> = [
  { label: "Dots", value: "none" },
  { label: "Thumbs", value: "thumbs" },
  { label: "Shapes", value: "shapes" },
  { label: "Pixel art", value: "pixelArt" },
  { label: "Faces", value: "lorelei" },
];

function SwitchField({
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

/** The emcee's Canvas tool: where the canvas and its cursors show, and what a cursor looks like. */
export function CanvasTool({
  settings,
  onChange,
}: {
  settings: CanvasSettings;
  onChange: (settings: CanvasSettings) => void;
}) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <SwitchField
        checked={settings.onFront}
        label="Canvas on the front (off: the Front tool’s display)"
        onChange={(onFront) => onChange({ ...settings, onFront })}
      />
      <SwitchField
        checked={settings.cursorsOnPhones}
        label="Everyone’s cursors on phones"
        onChange={(cursorsOnPhones) => onChange({ ...settings, cursorsOnPhones })}
      />
      <SelectField
        items={AVATARS}
        label="Cursors"
        onChange={(style) => onChange({ ...settings, avatars: style === "none" ? null : style })}
        value={settings.avatars ?? "none"}
      />
    </div>
  );
}
