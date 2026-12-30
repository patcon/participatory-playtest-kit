import { SelectField } from "@workspace/ui/components/select-field";
import { SliderField } from "@workspace/ui/components/slider-field";
import { SwitchField } from "@workspace/ui/components/switch-field";
import { CURSOR_SIZE } from "./cursors.ts";
import type { AvatarStyle, CursorSettings } from "./cursors.ts";

const AVATARS: Array<{ label: string; value: AvatarStyle | "none" }> = [
  { label: "None", value: "none" },
  { label: "Colors", value: "colors" },
  { label: "Thumbs", value: "thumbs" },
  { label: "Shapes", value: "shapes" },
  { label: "Pixel art", value: "pixelArt" },
  { label: "Faces", value: "lorelei" },
];

const percent = (value: number) => `${value}%`;

/** The emcee's fields for everyone's cursors: whether phones show them, what one looks like, and how large it is. */
export function CursorFields({
  cursors: { cursorsOnPhones, avatars, sizePercent },
  onChange,
}: {
  cursors: CursorSettings;
  onChange: (cursors: CursorSettings) => void;
}) {
  const change = (changed: Partial<CursorSettings>) =>
    onChange({ cursorsOnPhones, avatars, sizePercent, ...changed });
  return (
    <>
      <SwitchField
        checked={cursorsOnPhones}
        label="Everyone’s cursors on phones"
        onChange={(on) => change({ cursorsOnPhones: on })}
      />
      <SelectField
        items={AVATARS}
        label="Avatars"
        onChange={(style) => change({ avatars: style === "none" ? null : style })}
        value={avatars ?? "none"}
      />
      <SliderField
        {...CURSOR_SIZE}
        format={percent}
        label="Cursor size"
        onChange={(size) => change({ sizePercent: size })}
        step={10}
        value={sizePercent}
      />
    </>
  );
}
