import { CursorFields } from "@workspace/touch-canvas/react";
import { SwitchField } from "@workspace/ui/components/switch-field";
import type { ValenceCursorSettings } from "../feature.ts";

/** The touch canvas's own cursor fields, and whether valence colours the cursors. */
export function ValenceCursorFields({
  cursors,
  onChange,
}: {
  cursors: ValenceCursorSettings;
  onChange: (cursors: ValenceCursorSettings) => void;
}) {
  return (
    <>
      <CursorFields
        cursors={cursors}
        onChange={(changed) => onChange({ colorByValence: cursors.colorByValence, ...changed })}
      />
      <SwitchField
        checked={cursors.colorByValence}
        label="Color cursors by valence"
        onChange={(colorByValence) => onChange({ ...cursors, colorByValence })}
      />
    </>
  );
}
