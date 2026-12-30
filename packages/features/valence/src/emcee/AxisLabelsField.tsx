import type { AxisLabels } from "../remote/lib/axisLabels.ts";
import {
  AXIS_LABEL_PRESET_IDS,
  AXIS_LABEL_PRESETS,
  axisLabelsPresetOf,
  axisLabelsToList,
  isAxisLabelsPreset,
} from "../remote/lib/axisLabels.ts";
import { SettingSelect } from "./SettingSelect.tsx";

/** The item for no labels. */
const NONE = "none";

/** Each preset high to low, as the bar reads top to bottom: "agree / pass / disagree". */
const AXIS_ITEMS = [
  { label: "None", value: NONE },
  ...AXIS_LABEL_PRESET_IDS.map((value) => ({
    label: axisLabelsToList(AXIS_LABEL_PRESETS[value]).toReversed().join(" / "),
    value,
  })),
];

/** Picks the words on the axis from the presets, or none. */
export function AxisLabelsField({
  value,
  onChange,
}: {
  value: AxisLabels | null;
  onChange: (labels: AxisLabels | null) => void;
}) {
  return (
    <SettingSelect
      items={AXIS_ITEMS}
      label="Axis labels"
      onChange={(item) => onChange(isAxisLabelsPreset(item) ? AXIS_LABEL_PRESETS[item] : null)}
      value={axisLabelsPresetOf(value) ?? NONE}
    />
  );
}
