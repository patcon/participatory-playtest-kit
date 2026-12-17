import { useId } from "react";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import type { DataSource, EmceeAction, EmceeView, Sound, Visual } from "../feature.ts";
import { ChoiceField, PlannedSelect } from "./ChoiceField.tsx";
import type { Choice } from "./ChoiceField.tsx";

const SOURCES: ReadonlyArray<Choice<DataSource>> = [
  { label: "Participants: Connected", value: "connected" },
  { label: "Participants: Ready", value: "ready" },
];

const SOUNDS: ReadonlyArray<Choice<Sound | "orchestraTuning">> = [
  { label: "THX Deep Note", value: "deepNote" },
  { label: "Jungle", value: "jungle" },
  { disabled: true, label: "Orchestra Tuning (still to come)", value: "orchestraTuning" },
];

const VISUALS: ReadonlyArray<Choice<Visual>> = [
  { label: "Dark to Light", value: "darkToLight" },
  { label: "Sundown Lightning", value: "sundownLightning" },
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

export function Configuration({
  view,
  act,
}: {
  view: EmceeView;
  act: (action: EmceeAction) => void;
}) {
  return (
    <div className="grid items-start gap-6 @xl:grid-cols-2 @5xl:grid-cols-4">
      <ChoiceField
        choices={SOURCES}
        label="Count source"
        onChange={(source) => act({ source, type: "source" })}
        value={view.source}
      />
      <div className="flex flex-col gap-4">
        <ChoiceField
          choices={SOUNDS}
          label="Audio"
          onChange={(sound) => sound !== "orchestraTuning" && act({ sound, type: "sound" })}
          value={view.sound}
        />
        <SwitchField
          checked={view.soundBeforeJoin}
          label="Sound before first join"
          onChange={(soundBeforeJoin) => act({ soundBeforeJoin, type: "soundBeforeJoin" })}
        />
        <PlannedSelect
          current="All phones"
          label="Sound dispersal"
          planned={["No phones", "Distributed"]}
        />
      </div>
      <div className="flex flex-col gap-4">
        <ChoiceField
          choices={VISUALS}
          label="Visual"
          onChange={(visual) => act({ type: "visual", visual })}
          value={view.visual}
        />
        <SwitchField
          checked={view.showNumbers}
          label="Show numbers"
          onChange={(showNumbers) => act({ showNumbers, type: "showNumbers" })}
        />
      </div>
      <PlannedSelect
        current="None"
        label="Haptic"
        planned={["Strength increasing", "Rate increasing"]}
      />
    </div>
  );
}
