import { useId, useState } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Field, FieldError, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Input } from "@workspace/ui/components/shadcn/input";
import { parseVideoId } from "../videoId.ts";

/** Changes the video, given a link to one on YouTube or its id. Anything else says so and changes nothing. */
export function VideoField({
  videoId,
  disabled,
  onChange,
}: {
  videoId: string;
  disabled: boolean;
  onChange: (videoId: string) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const [refused, setRefused] = useState(false);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const next = parseVideoId(draft);
        setRefused(next === null);
        if (next !== null) {
          setDraft("");
          onChange(next);
        }
      }}
    >
      <Field data-invalid={refused}>
        <FieldLabel htmlFor={id}>YouTube video</FieldLabel>
        <div className="flex items-center gap-2">
          <Input
            aria-describedby={refused ? `${id}-error` : undefined}
            aria-invalid={refused}
            autoComplete="off"
            id={id}
            inputMode="url"
            onChange={(event) => {
              setDraft(event.target.value);
              setRefused(false);
            }}
            placeholder={`https://youtu.be/${videoId}`}
            value={draft}
          />
          <Button disabled={disabled || draft.trim() === ""} type="submit" variant="outline">
            Change
          </Button>
        </div>
        {refused && (
          <FieldError id={`${id}-error`}>That isn’t a link to a YouTube video.</FieldError>
        )}
      </Field>
    </form>
  );
}
