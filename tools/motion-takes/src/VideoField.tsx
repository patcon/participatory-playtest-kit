import { useState } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Input } from "@workspace/ui/components/shadcn/input";
import { parseVideoId } from "../../../packages/features/valence-watch-party/src/videoId.ts";

/** Which video is open, by a link to it, or none. */
export function VideoField({
  videoId,
  onChange,
}: {
  videoId: string | null;
  onChange: (videoId: string | null) => void;
}) {
  const [draft, setDraft] = useState("");
  const [refused, setRefused] = useState(false);
  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-2"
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
      <Input
        aria-invalid={refused}
        aria-label="YouTube link"
        autoComplete="off"
        className="max-w-md"
        inputMode="url"
        onChange={(event) => {
          setDraft(event.target.value);
          setRefused(false);
        }}
        placeholder={
          videoId ? `https://youtu.be/${videoId}` : "YouTube link, or none for just movement"
        }
        value={draft}
      />
      <Button disabled={draft.trim() === ""} type="submit" variant="outline">
        Open
      </Button>
      {videoId && (
        <Button onClick={() => onChange(null)} type="button" variant="ghost">
          No video
        </Button>
      )}
    </form>
  );
}
