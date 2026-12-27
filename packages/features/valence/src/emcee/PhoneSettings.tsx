import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/shadcn/select";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import type { ValenceSettings } from "../feature.ts";
import {
  AXIS_LABEL_PRESET_IDS,
  AXIS_LABEL_PRESETS,
  axisLabelsPresetOf,
  axisLabelsToList,
  isAxisLabelsPreset,
} from "../remote/lib/axisLabels.ts";
import { DETECTION_NAMES } from "../remote/lib/instructions.ts";
import { levelsFromParam, levelsToParam } from "../remote/lib/levels.ts";
import { DETECTIONS, isDetection } from "../remote/lib/valence.ts";

/** The detection item that leaves it to each phone, and the axis labels item for none. */
const EACH = "each";
const NONE = "none";

const DETECTION_ITEMS = [
  { label: "Each phone picks", value: EACH },
  // The full names, without their tooltip's full stop.
  ...DETECTIONS.map((value) => ({ label: DETECTION_NAMES[value].title.replace(/\.$/, ""), value })),
];

/** The resolutions on offer, by their URL parameter, as the playtest kit's emcee had them. */
const LEVEL_ITEMS = [
  { label: "−1 or +1", value: "2" },
  { label: "−1, 0 or +1", value: "3" },
  { label: "Steps of 0.5", value: "5" },
  { label: "Steps of 0.1", value: "21" },
  { label: "Steps of 0.01", value: "201" },
  { label: "Full precision", value: "full" },
];

/** Each preset high to low, as the bar reads top to bottom: "agree / pass / disagree". */
const AXIS_ITEMS = [
  { label: "None", value: NONE },
  ...AXIS_LABEL_PRESET_IDS.map((value) => ({
    label: axisLabelsToList(AXIS_LABEL_PRESETS[value]).toReversed().join(" / "),
    value,
  })),
];

/** One labelled select over `items`. */
function SettingSelect({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: Array<{ label: string; value: string }>;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select<string>
        items={items}
        onValueChange={(next) => next !== null && onChange(next)}
        value={value}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        {/* As wide as its longest item, so none is cut off on a narrow phone. */}
        <SelectContent className="w-auto min-w-(--anchor-width)">
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** One labelled switch. */
function SettingSwitch({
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

/**
 * The emcee's settings for every phone: the detection they all use, or each phone's own pick; how
 * finely they send their valence; the words on the axis, from the presets; and whether an idle phone turns its screen yellow.
 * Only those `offered`, every one by default.
 */
export function PhoneSettings({
  settings,
  offered = ["detection", "levels", "axisLabels", "tintWhenIdle"],
  onChange,
}: {
  settings: ValenceSettings;
  offered?: ReadonlyArray<keyof ValenceSettings>;
  onChange: (settings: ValenceSettings) => void;
}) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      {offered.includes("detection") && (
        <SettingSelect
          items={DETECTION_ITEMS}
          label="Detection"
          onChange={(item) => onChange({ ...settings, detection: isDetection(item) ? item : null })}
          value={settings.detection ?? EACH}
        />
      )}
      {offered.includes("levels") && (
        <SettingSelect
          items={LEVEL_ITEMS}
          label="Resolution"
          onChange={(param) => {
            const levels = levelsFromParam(param);
            if (levels !== undefined) {
              onChange({ ...settings, levels });
            }
          }}
          value={levelsToParam(settings.levels)}
        />
      )}
      {offered.includes("axisLabels") && (
        <SettingSelect
          items={AXIS_ITEMS}
          label="Axis labels"
          onChange={(item) =>
            onChange({
              ...settings,
              axisLabels: isAxisLabelsPreset(item) ? AXIS_LABEL_PRESETS[item] : null,
            })
          }
          value={axisLabelsPresetOf(settings.axisLabels) ?? NONE}
        />
      )}
      {offered.includes("tintWhenIdle") && (
        <SettingSwitch
          checked={settings.tintWhenIdle}
          label="Tint idle phones"
          onChange={(tintWhenIdle) => onChange({ ...settings, tintWhenIdle })}
        />
      )}
    </div>
  );
}
