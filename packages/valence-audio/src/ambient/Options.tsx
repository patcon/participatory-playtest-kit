import { useId } from "react";
import { SelectField } from "@workspace/ui/components/select-field";
import { SliderField } from "@workspace/ui/components/slider-field";
import { Field, FieldDescription, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import type { AmbientOptions, ArousalSource } from "../settings.ts";
import { AMBIENT_PRESET_IDS, AMBIENT_PRESETS } from "./score.ts";

const PRESETS = AMBIENT_PRESET_IDS.map((value) => ({ label: AMBIENT_PRESETS[value].label, value }));

const NOTES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const TONICS = NOTES.map((label, i) => ({ label, value: String(i) }));

/** Each source as the select names it, and what picking it starts from. */
const SOURCES: ReadonlyArray<{
  label: string;
  value: ArousalSource["source"];
  initial: ArousalSource;
}> = [
  { label: "Preset as designed", value: "preset", initial: { source: "preset" } },
  {
    label: "Inferred from valence",
    value: "infer",
    initial: { source: "infer", dark: 1, bright: 1 },
  },
  { label: "Set by hand", value: "manual", initial: { source: "manual", value: 0.5 } },
];

/** Arousal's source, and its sliders: each side's rise when inferred, the value when set by hand. */
function ArousalFields({
  value,
  onChange,
}: {
  value: ArousalSource;
  onChange: (value: ArousalSource) => void;
}) {
  return (
    <>
      <SelectField
        items={SOURCES}
        label="Arousal"
        onChange={(source) => {
          const picked = SOURCES.find((s) => s.value === source);
          if (picked && source !== value.source) {
            onChange(picked.initial);
          }
        }}
        value={value.source}
      />
      {value.source === "preset" && (
        <FieldDescription>No arousal layer: the preset plays as it was written.</FieldDescription>
      )}
      {value.source === "infer" && (
        <>
          <SliderField
            label="Rise on the dark side"
            onChange={(dark) => onChange({ ...value, dark })}
            step={0.05}
            value={value.dark}
          />
          <SliderField
            label="Rise on the bright side"
            onChange={(bright) => onChange({ ...value, bright })}
            step={0.05}
            value={value.bright}
          />
          <FieldDescription>
            Both at 1 is a symmetric V. Pooled samples from many countries rose on the bright side
            only, so try the dark side low.
          </FieldDescription>
        </>
      )}
      {value.source === "manual" && (
        <SliderField
          label="Arousal level"
          onChange={(level) => onChange({ ...value, value: level })}
          value={value.value}
        />
      )}
    </>
  );
}

/** Ambient's options: the preset (and its tonic), whether the cues follow valence, and arousal. */
export function AmbientOptions({
  value,
  onChange,
}: {
  value: AmbientOptions;
  onChange: (value: AmbientOptions) => void;
}) {
  const cues = useId();
  return (
    <>
      <SelectField
        items={PRESETS}
        label="Preset"
        onChange={(preset) =>
          onChange({ ...value, preset, tonic: AMBIENT_PRESETS[preset].defaultTonic })
        }
        value={value.preset}
      />
      <FieldDescription>{AMBIENT_PRESETS[value.preset].description}</FieldDescription>
      <SelectField
        items={TONICS}
        label="Tonic"
        onChange={(tonic) => onChange({ ...value, tonic: Number(tonic) })}
        value={String(value.tonic)}
      />
      <Field orientation="horizontal">
        <Switch
          checked={value.cues}
          id={cues}
          onCheckedChange={(on) => onChange({ ...value, cues: on })}
        />
        <FieldLabel className="font-normal" htmlFor={cues}>
          Also move tempo, tone and register
        </FieldLabel>
      </Field>
      <ArousalFields
        onChange={(arousal) => onChange({ ...value, arousal })}
        value={value.arousal}
      />
    </>
  );
}
