import { useState } from "react";
import type { MouseEvent } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { CheckIcon, XIcon } from "lucide-react";

/** Keeps the field focused through a button's press, so leaving it doesn't keep the change first. */
const stayFocused = (event: MouseEvent) => event.preventDefault();

/**
 * Edits an item's text. Enter, the tick or leaving the field, as a press on the shutter does, keeps
 * the change; Escape or the cross doesn't. `onDone` gets the new text, or null for no change.
 */
export function EditItem({
  text,
  onDone,
}: {
  text: string;
  onDone: (text: string | null) => void;
}) {
  const [draft, setDraft] = useState(text);
  const keep = () => {
    const next = draft.trim();
    onDone(next === "" || next === text ? null : next);
  };
  return (
    <div className="flex items-end gap-2">
      <Button
        aria-label="Cancel edit"
        className="size-10 rounded-full"
        onClick={() => onDone(null)}
        onMouseDown={stayFocused}
        size="icon"
        title="Cancel"
        variant="ghost"
      >
        <XIcon />
      </Button>
      <textarea
        aria-label="Edit statement"
        autoFocus
        className="field-sizing-content max-h-40 min-h-10 min-w-0 flex-1 resize-none rounded-[1.25rem] border border-ring bg-transparent px-4 py-2 text-base ring-3 ring-ring/50 outline-none md:text-sm"
        enterKeyHint="done"
        onBlur={keep}
        onChange={(event) => setDraft(event.currentTarget.value.replaceAll(/[\r\n]+/g, " "))}
        onFocus={(event) => event.currentTarget.setSelectionRange(text.length, text.length)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            keep();
          } else if (event.key === "Escape") {
            onDone(null);
          }
        }}
        rows={1}
        value={draft}
      />
      <Button
        aria-label="Save edit"
        className="size-10 rounded-full"
        onClick={keep}
        onMouseDown={stayFocused}
        size="icon"
        title="Save"
      >
        <CheckIcon />
      </Button>
    </div>
  );
}
