import { SelectField } from "@workspace/ui/components/select-field";
import { SwitchField } from "@workspace/ui/components/switch-field";
import type { AvatarStyle, CursorSettings } from "./cursors.ts";

const AVATARS: Array<{ label: string; value: AvatarStyle | "none" }> = [
  { label: "Dots", value: "none" },
  { label: "Thumbs", value: "thumbs" },
  { label: "Shapes", value: "shapes" },
  { label: "Pixel art", value: "pixelArt" },
  { label: "Faces", value: "lorelei" },
];

/** The emcee's fields for everyone's cursors: whether phones show them, and what one looks like. */
export function CursorFields({
  cursors: { cursorsOnPhones, avatars },
  onChange,
}: {
  cursors: CursorSettings;
  onChange: (cursors: CursorSettings) => void;
}) {
  return (
    <>
      <SwitchField
        checked={cursorsOnPhones}
        label="Everyone’s cursors on phones"
        onChange={(on) => onChange({ cursorsOnPhones: on, avatars })}
      />
      <SelectField
        items={AVATARS}
        label="Cursors"
        onChange={(style) =>
          onChange({ cursorsOnPhones, avatars: style === "none" ? null : style })
        }
        value={avatars ?? "none"}
      />
    </>
  );
}
