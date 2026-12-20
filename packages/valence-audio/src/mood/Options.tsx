import { SelectField } from "@workspace/ui/components/select-field";
import type { MoodOptions } from "../settings.ts";
import { MOOD_PRESET_IDS, MOOD_PRESETS } from "./score.ts";

const PRESETS = MOOD_PRESET_IDS.map((value) => ({ label: MOOD_PRESETS[value].label, value }));

/** Mood Tones' one option: its preset. */
export function MoodTonesOptions({
  value,
  onChange,
}: {
  value: MoodOptions;
  onChange: (value: MoodOptions) => void;
}) {
  return (
    <SelectField
      items={PRESETS}
      label="Preset"
      onChange={(preset) => onChange({ ...value, preset })}
      value={value.preset}
    />
  );
}
