import { useId, useState } from "react";
import { SelectField } from "@workspace/ui/components/select-field";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Input } from "@workspace/ui/components/shadcn/input";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import type { AvatarStyle } from "../canvas/avatarStyles.ts";
import { CanvasSettingsSchema } from "../feature.ts";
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

/** The image to touch, by its address: tried here first, so one that doesn't load never reaches the room. */
function ImageField({
  image,
  onChange,
}: {
  image: string | null;
  onChange: (image: string | null) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(image ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const use = () => {
    const url = CanvasSettingsSchema.shape.image.safeParse(draft.trim());
    if (!url.success || url.data === null) {
      setProblem("Give an image’s full address, starting with https://.");
      return;
    }
    const address = url.data;
    const trial = new Image();
    trial.referrerPolicy = "no-referrer";
    trial.addEventListener("load", () => {
      setProblem(null);
      onChange(address);
    });
    trial.addEventListener("error", () => setProblem("That address didn’t load as an image."));
    trial.src = address;
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        use();
      }}
    >
      <Field>
        <FieldLabel htmlFor={id}>Background image</FieldLabel>
        <div className="flex items-center gap-2">
          <Input
            id={id}
            inputMode="url"
            onChange={(event) => setDraft(event.target.value)}
            placeholder="https://…"
            value={draft}
          />
          <Button disabled={draft.trim() === ""} type="submit" variant="outline">
            Use
          </Button>
          {image !== null && (
            <Button
              onClick={() => {
                setDraft("");
                setProblem(null);
                onChange(null);
              }}
              variant="outline"
            >
              Remove
            </Button>
          )}
        </div>
        {problem !== null && (
          <p className="text-destructive" role="alert">
            {problem}
          </p>
        )}
        <p className="text-muted-foreground">
          Every screen loads it from that address. Cursors over it are grey, not coloured by
          valence.
        </p>
      </Field>
    </form>
  );
}

/** The emcee's Canvas tool: where the canvas and its cursors show, what a cursor looks like, and the image under them. */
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
      <ImageField image={settings.image} onChange={(image) => onChange({ ...settings, image })} />
    </div>
  );
}
