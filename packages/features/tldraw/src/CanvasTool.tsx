import { useId } from "react";
import { useValue } from "tldraw";
import type { Editor } from "tldraw";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import { isOn, turn } from "./settings.ts";

/** Wipes the canvas for everyone. The emcee's own undo brings it back. */
function clear(editor: Editor): void {
  editor.markHistoryStoppingPoint("clear");
  editor.run(() => editor.deleteShapes([...editor.getCurrentPageShapeIds()]), {
    ignoreShapeLock: true,
  });
}

function SwitchField({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal">
      <Switch checked={checked} disabled={disabled} id={id} onCheckedChange={onChange} />
      <FieldLabel className="font-normal" htmlFor={id}>
        {label}
      </FieldLabel>
    </Field>
  );
}

/** The emcee's settings for the canvas everyone draws on. `connected` is whether changes reach them. */
export function CanvasTool({ editor, connected }: { editor: Editor; connected: boolean }) {
  const unlimited = useValue("zoom", () => isOn(editor.store, "zoomUnlimited"), [editor]);
  const minimal = useValue("tools", () => isOn(editor.store, "minimalTools"), [editor]);
  return (
    <div className="flex flex-col items-start gap-4">
      <SwitchField
        checked={minimal}
        disabled={!connected}
        label="Minimal tools for participants"
        onChange={(on) => turn(editor, "minimalTools", on)}
      />
      <SwitchField
        checked={!unlimited}
        disabled={!connected}
        label="Limit zoom while drawing (50% to 400%)"
        onChange={(limited) => turn(editor, "zoomUnlimited", !limited)}
      />
      <Button disabled={!connected} onClick={() => clear(editor)} size="sm" variant="destructive">
        Clear canvas
      </Button>
    </div>
  );
}
