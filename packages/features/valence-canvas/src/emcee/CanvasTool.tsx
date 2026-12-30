import { SwitchField } from "@workspace/ui/components/switch-field";
import type { CanvasSettings } from "../feature.ts";
import { ValenceCursorFields } from "./ValenceCursorFields.tsx";

/** The emcee's Canvas tool: where the canvas and its cursors show, and what a cursor looks like. */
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
      <ValenceCursorFields
        cursors={settings}
        onChange={(cursors) => onChange({ ...settings, ...cursors })}
      />
    </div>
  );
}
