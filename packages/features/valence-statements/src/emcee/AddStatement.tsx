import { useState } from "react";
import type { ClipboardEvent, SubmitEvent } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Input } from "@workspace/ui/components/shadcn/input";
import { PlusIcon } from "lucide-react";
import { linesOf } from "./lines.ts";

/** Types a statement, added on Enter. Pasting several lines adds a statement per line. */
export function AddStatement({
  disabled,
  onAdd,
}: {
  disabled: boolean;
  onAdd: (texts: Array<string>) => void;
}) {
  const [text, setText] = useState("");
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const typed = text.trim();
    if (typed !== "" && !disabled) {
      onAdd([typed]);
      setText("");
    }
  };
  const paste = (event: ClipboardEvent) => {
    const lines = linesOf(event.clipboardData.getData("text"));
    if (lines.length > 1 && !disabled) {
      event.preventDefault();
      onAdd(lines);
    }
  };
  return (
    <form className="flex gap-2" onSubmit={submit}>
      <Input
        aria-label="New statement"
        autoComplete="off"
        className="h-10 rounded-full px-4"
        enterKeyHint="done"
        onChange={(event) => setText(event.currentTarget.value)}
        onPaste={paste}
        placeholder="Add a statement, or paste a list"
        value={text}
      />
      <Button
        aria-label="Add statement"
        className="size-10 rounded-full"
        disabled={disabled || text.trim() === ""}
        size="icon"
        type="submit"
        variant="outline"
      >
        <PlusIcon />
      </Button>
    </form>
  );
}
