import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import type { ValenceSettings } from "../feature.ts";
import { AxisLabelsField } from "./AxisLabelsField.tsx";
import { SettingSelect } from "./SettingSelect.tsx";
import { DETECTION_NAMES } from "../remote/lib/instructions.ts";
import { levelsFromParam, levelsToParam } from "../remote/lib/levels.ts";
import { DETECTIONS, isDetection } from "../remote/lib/valence.ts";

/** The detection item that leaves it to each phone. */
const EACH = "each";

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
        <AxisLabelsField
          onChange={(axisLabels) => onChange({ ...settings, axisLabels })}
          value={settings.axisLabels}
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
