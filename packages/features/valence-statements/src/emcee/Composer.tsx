import { useState } from "react";
import type { ClipboardEvent, KeyboardEvent, MouseEvent } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import { useDictation } from "../hooks/effects/useDictation.ts";
import { useDrafts } from "../hooks/useDrafts.ts";
import type { Item } from "../playlist.ts";
import type { DictationState } from "./dictation.ts";
import { linesOf } from "./lines.ts";
import { MicButton } from "./MicButton.tsx";

/** What the empty box says, by what the mic beside it is doing. */
const PLACEHOLDERS: Record<DictationState, string> = {
  unsupported: "Type a statement, or paste a list",
  idle: "Type, paste a list, or use the mic",
  requesting: "Allow the mic to speak…",
  ready: "Type, or hold the mic to speak",
  recording: "Listening…",
  finishing: "Writing it down…",
  refused: "Mic blocked. Type a statement",
};

/** Keeps the box focused, and a phone's keyboard up, through a button's press. */
const stayFocused = (event: MouseEvent) => event.preventDefault();

/** Approves the box's text. */
function Approve({
  editing,
  disabled,
  onPress,
}: {
  editing: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const label = editing ? "Save edit" : "Add statement";
  return (
    <Button
      aria-label={label}
      className="size-11 rounded-full"
      disabled={disabled}
      onClick={onPress}
      onMouseDown={stayFocused}
      size="icon"
      title={label}
    >
      {editing ? <CheckIcon /> : <PlusIcon />}
    </Button>
  );
}

/**
 * The box a new item is written in, or the one being edited, typed or spoken. Nothing leaves it until
 * it's approved, by Enter or the button beside it, which is the mic while the box is empty; the cross
 * or Escape drops an edit. Pasting several lines adds an item per line at once.
 *
 * A textarea though it's one line, as Chrome on Android puts its row of saved passwords, cards and
 * addresses over the keyboard for an input, whatever its `autocomplete`, but never for a textarea.
 */
export function Composer({
  editing,
  connected,
  onAdd,
  onEdited,
}: {
  editing: Item | undefined;
  connected: boolean;
  onAdd: (texts: Array<string>) => void;
  /** Ends the edit, with the item's new text or null for no change. */
  onEdited: (text: string | null) => void;
}) {
  const { key, text, write, append, drop } = useDrafts(editing);
  // Speech goes to the draft it was begun for, though its words come after the button is let go.
  const [speaking, setSpeaking] = useState(key);
  const dictation = useDictation((words) => append(speaking, words));
  const { state } = dictation;
  const typed = text.trim();
  const listening = state === "recording" || state === "finishing";
  const mic = listening || (typed === "" && state !== "unsupported");
  const blocked = !connected || typed === "" || listening;

  const approve = () => {
    if (blocked) {
      return;
    }
    drop();
    if (editing) {
      onEdited(typed === editing.text ? null : typed);
    } else {
      onAdd([typed]);
    }
  };
  const cancel = () => {
    drop();
    onEdited(null);
  };
  const paste = (event: ClipboardEvent) => {
    const lines = linesOf(event.clipboardData.getData("text"));
    if (lines.length > 1 && !editing && connected) {
      event.preventDefault();
      onAdd(lines);
    }
  };
  const press = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      approve();
    } else if (event.key === "Escape" && editing) {
      cancel();
    }
  };
  return (
    <div className="flex items-end gap-2">
      {editing && (
        <Button
          aria-label="Cancel edit"
          className="size-11 rounded-full"
          onClick={cancel}
          onMouseDown={stayFocused}
          size="icon"
          title="Cancel"
          variant="ghost"
        >
          <XIcon />
        </Button>
      )}
      <textarea
        aria-label={editing ? "Edit statement" : "New statement"}
        autoComplete="off"
        autoFocus={editing !== undefined}
        className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-[1.375rem] border border-input bg-transparent px-4 py-2.5 text-base leading-snug outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        enterKeyHint="done"
        key={key}
        onChange={(event) => write(event.currentTarget.value.replaceAll(/[\r\n]+/g, " "))}
        onFocus={(event) => event.currentTarget.setSelectionRange(text.length, text.length)}
        onKeyDown={press}
        onPaste={paste}
        placeholder={PLACEHOLDERS[state]}
        rows={1}
        value={text}
      />
      {mic ? (
        <MicButton dictation={dictation} onStart={() => setSpeaking(key)} />
      ) : (
        <Approve disabled={blocked} editing={editing !== undefined} onPress={approve} />
      )}
    </div>
  );
}
