import { Button } from "@workspace/ui/components/shadcn/button";
import { SelectField } from "@workspace/ui/components/select-field";
import { SliderField } from "@workspace/ui/components/slider-field";
import { SwitchField } from "@workspace/ui/components/switch-field";
import { LIMITS, SOUNDS, SOUND_KINDS } from "../scrub.ts";
import type { Scrub } from "../scrub.ts";
import { ColourField } from "./ColourField.tsx";

/** All bright, as phones showing them light up a dark room. */
const COLOURS = [
  { hex: "#ff9500", name: "Orange" },
  { hex: "#ff4040", name: "Red" },
  { hex: "#ffee00", name: "Yellow" },
  { hex: "#2bff4f", name: "Green" },
  { hex: "#00f0ff", name: "Cyan" },
  { hex: "#4d8bff", name: "Blue" },
  { hex: "#ff4dff", name: "Magenta" },
  { hex: "#ffffff", name: "White" },
] as const;

const PITCHES = [
  { hz: 220, name: "Low" },
  { hz: 440, name: "Mid" },
  { hz: 880, name: "High" },
] as const;

const SOUND_ITEMS = SOUND_KINDS.map((kind) => ({ label: SOUNDS[kind].label, value: kind }));

const percent = (share: number) => `${Math.round(share * 100)}%`;

interface ScrubControlsProps {
  scrub: Scrub;
  onChange: (scrub: Scrub) => void;
}

/** What phones under the circle do, at a press: their colour, their sound, and buzzing. */
export function ScrubControls({ scrub, onChange }: ScrubControlsProps) {
  const { colour, sound, haptics } = scrub;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <SwitchField
          checked={colour.on}
          label="Colour"
          onChange={(on) => onChange({ ...scrub, colour: { ...colour, on } })}
        />
        <div aria-label="Colour" className="grid grid-cols-8 gap-2" role="group">
          {COLOURS.map(({ hex, name }) => (
            <button
              aria-label={name}
              aria-pressed={hex === colour.hex}
              className="aspect-square w-full max-w-12 cursor-pointer rounded-full border outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-2 aria-pressed:ring-foreground aria-pressed:ring-offset-2 aria-pressed:ring-offset-background"
              key={hex}
              onClick={() => onChange({ ...scrub, colour: { on: true, hex } })}
              style={{ backgroundColor: hex }}
              title={name}
              type="button"
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <SwitchField
          checked={sound.on}
          label="Sound"
          onChange={(on) => onChange({ ...scrub, sound: { ...sound, on } })}
        />
        <SelectField
          items={SOUND_ITEMS}
          label="Phones play"
          onChange={(kind) => onChange({ ...scrub, sound: { ...sound, on: true, kind } })}
          value={sound.kind}
        />
        {SOUNDS[sound.kind].pitched && (
          <div aria-label="Pitch" className="grid grid-cols-3 gap-2" role="group">
            {PITCHES.map(({ hz, name }) => (
              <Button
                aria-pressed={hz === sound.hz}
                className="h-12 text-base"
                key={hz}
                onClick={() => onChange({ ...scrub, sound: { ...sound, on: true, hz } })}
                variant={hz === sound.hz ? "default" : "outline"}
              >
                {name}
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <SwitchField
          checked={haptics.on}
          label="Haptics"
          onChange={(on) => onChange({ ...scrub, haptics: { on } })}
        />
        <p className="text-sm text-muted-foreground">
          Phones buzz under the circle. iPhones can’t vibrate for a web page, so they make a buzzing
          sound, unless Sound is on.
        </p>
      </div>
    </div>
  );
}

/** Every setting for scrubbing: `ScrubControls`, then the finer ones. */
export function ScrubSettings({ scrub, onChange }: ScrubControlsProps) {
  const { colour, sound, radius, fade, glideMs } = scrub;
  return (
    <div className="flex flex-col gap-6 text-sm">
      <ScrubControls onChange={onChange} scrub={scrub} />
      <ColourField
        label="Custom colour"
        onChange={(hex) => onChange({ ...scrub, colour: { on: true, hex } })}
        value={colour.hex}
      />
      {SOUNDS[sound.kind].pitched && (
        <SliderField
          {...LIMITS.hz}
          format={(hz) => `${hz} Hz`}
          label="Pitch"
          onChange={(hz) => onChange({ ...scrub, sound: { ...sound, hz } })}
          step={1}
          value={sound.hz}
        />
      )}
      <SliderField
        {...LIMITS.maxVolume}
        format={percent}
        label="Max volume"
        onChange={(maxVolume) => onChange({ ...scrub, sound: { ...sound, maxVolume } })}
        value={sound.maxVolume}
      />
      <SliderField
        {...LIMITS.radius}
        format={percent}
        label="Circle size"
        onChange={(next) => onChange({ ...scrub, radius: next })}
        value={radius}
      />
      <div className="flex flex-col gap-2">
        <SliderField
          {...LIMITS.fade}
          label="Edge fade"
          onChange={(next) => onChange({ ...scrub, fade: next })}
          value={fade}
        />
        <p className="text-muted-foreground">
          0 is a hard edge, all lit inside. 1 fades from the centre out.
        </p>
      </div>
      <SliderField
        {...LIMITS.glideMs}
        format={(ms) => `${ms} ms`}
        label="Glide"
        onChange={(next) => onChange({ ...scrub, glideMs: next })}
        step={10}
        value={glideMs}
      />
    </div>
  );
}
