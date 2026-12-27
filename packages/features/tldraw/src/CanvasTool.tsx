import { useId } from "react";
import { useValue } from "tldraw";
import type { Editor } from "tldraw";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Switch } from "@workspace/ui/components/shadcn/switch";
import { isZoomLimited, setZoomLimited } from "./zoom.ts";

/** Wipes the canvas for everyone. The emcee's own undo brings it back. */
function clear(editor: Editor): void {
  editor.markHistoryStoppingPoint("clear");
  editor.run(() => editor.deleteShapes([...editor.getCurrentPageShapeIds()]), {
    ignoreShapeLock: true,
  });
}

/** The emcee's settings for the canvas everyone draws on. `connected` is whether changes reach them. */
export function CanvasTool({ editor, connected }: { editor: Editor; connected: boolean }) {
  const id = useId();
  const limited = useValue("zoom limited", () => isZoomLimited(editor), [editor]);
  return (
    <div className="flex flex-col items-start gap-4">
      <Field orientation="horizontal">
        <Switch
          checked={limited}
          disabled={!connected}
          id={id}
          onCheckedChange={(checked) => setZoomLimited(editor, checked)}
        />
        <FieldLabel className="font-normal" htmlFor={id}>
          Limit zoom while drawing (50% to 400%)
        </FieldLabel>
      </Field>
      <Button disabled={!connected} onClick={() => clear(editor)} size="sm" variant="destructive">
        Clear canvas
      </Button>
    </div>
  );
}
