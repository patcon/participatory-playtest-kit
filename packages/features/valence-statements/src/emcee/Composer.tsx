import { useState } from "react";
import type { ClipboardEvent, KeyboardEvent, MouseEvent } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { CheckIcon, PlusIcon, XIcon } from "lucide-react";
import { useDictation } from "../hooks/effects/useDictation.ts";
import { useDrafts } from "../hooks/useDrafts.ts";
import { MAX_TEXT } from "../playlist.ts";
import type { Item } from "../playlist.ts";
import type { DictationState } from "./dictation.ts";
import { linesOf } from "./lines.ts";
import { MicButton } from "./MicButton.tsx";

/** What the empty box says, by what the mic beside it is doing. */
const PLACEHOLDERS: Record<DictationState, string> = {
  unsupported: "Type or paste a list",
  idle: "Type or use the mic",
  requesting: "Allow the mic to speak…",
  ready: "Type or hold the mic",
  recording: "Listening…",
  finishing: "Writing it down…",
  refused: "Mic blocked. Type a statement",
};

/** How close to the limit the count shows. */
const COUNT_WITHIN = 20;

const fits = (text: string) => text !== "" && text.length <= MAX_TEXT;

/** What a screen reader says of `length`: only as it nears the limit and as it passes it, not at each key. */
function limitStatus(length: number): string {
  if (length > MAX_TEXT) {
    return `Over the ${MAX_TEXT} character limit. Shorten it to add it.`;
  }
  return length >= MAX_TEXT - COUNT_WITHIN ? `Near the ${MAX_TEXT} character limit.` : "";
}

/**
 * The count of the box's characters over the button at its end, once near the limit, red past it.
 * It floats, so nothing moves as it comes and goes. The status is always there, as a screen reader
 * announces only a change in one it knows.
 */
function CharacterCount({ length }: { length: number }) {
  return (
    <>
      <span className="sr-only" role="status">
        {limitStatus(length)}
      </span>
      {length >= MAX_TEXT - COUNT_WITHIN && (
        <span
          aria-hidden
          className={`pointer-events-none absolute right-0 bottom-11 w-11 pb-2 text-center text-[0.625rem] leading-none tabular-nums ${length > MAX_TEXT ? "font-semibold text-destructive" : "text-muted-foreground"}`}
          data-testid="count"
        >
          {`${length}/${MAX_TEXT}`}
        </span>
      )}
    </>
  );
}

/** Why a pasted list wasn't added, floating over what's above the box. */
function LongLines({ count }: { count: number }) {
  return (
    count > 0 && (
      <p
        className="absolute inset-x-0 bottom-full mb-4 rounded-lg border bg-background px-3 py-2 text-xs text-destructive shadow-sm"
        role="alert"
      >
        {`Nothing added: ${count === 1 ? "1 line is" : `${count} lines are`} over ${MAX_TEXT} characters. Shorten and paste again.`}
      </p>
    )
  );
}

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
 * or Escape drops an edit. Pasting several lines adds an item per line at once,
 * or none if any is too long. Text over the limit stays in the box, to shorten, with a count of its characters over the button.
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
  /** How many lines of the last list pasted were too long, until the box changes. */
  const [longLines, setLongLines] = useState(0);
  const typed = text.trim();
  const listening = state === "recording" || state === "finishing";
  const mic = listening || (typed === "" && state !== "unsupported");
  const blocked = !connected || !fits(typed) || listening;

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
      const long = lines.filter((line) => line.length > MAX_TEXT).length;
      setLongLines(long);
      if (long === 0) {
        onAdd(lines);
      }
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
    <div className="relative flex items-end gap-2">
      <LongLines count={longLines} />
      <CharacterCount length={typed.length} />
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
        aria-invalid={typed.length > MAX_TEXT}
        aria-label={editing ? "Edit statement" : "New statement"}
        autoComplete="off"
        autoFocus={editing !== undefined}
        className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-[1.375rem] border border-input bg-transparent px-4 py-2.5 text-base leading-snug outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        enterKeyHint="done"
        key={key}
        onChange={(event) => {
          setLongLines(0);
          write(event.currentTarget.value.replaceAll(/[\r\n]+/g, " "));
        }}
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
