import { useState } from "react";

/** Text a press turns into a field, in place: Enter or leaving it keeps the change, Escape doesn't. */
export function EditableText({
  text,
  className = "",
  onChange,
}: {
  text: string;
  className?: string;
  onChange: (text: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <button
        aria-label={`Edit “${text}”`}
        className={`w-full rounded-md px-1 py-0.5 text-left break-words outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${className}`}
        onClick={() => setDraft(text)}
        type="button"
      >
        {text}
      </button>
    );
  }
  const keep = () => {
    const next = draft.trim();
    if (next !== "" && next !== text) {
      onChange(next);
    }
    setDraft(null);
  };
  return (
    <textarea
      aria-label="Statement"
      autoFocus
      className={`block field-sizing-content w-full resize-none rounded-md bg-transparent px-1 py-0.5 ring-3 ring-ring/50 outline-none ${className}`}
      onBlur={keep}
      onChange={(event) => setDraft(event.currentTarget.value.replaceAll(/[\r\n]+/g, " "))}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          keep();
        } else if (event.key === "Escape") {
          setDraft(null);
        }
      }}
      value={draft}
    />
  );
}
