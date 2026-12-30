import { useState } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { ButtonGroup } from "@workspace/ui/components/shadcn/button-group";
import { Input } from "@workspace/ui/components/shadcn/input";
import { clock } from "../../../packages/features/valence-watch-party/src/wording.ts";
import { useVideo } from "./hooks/effects/useVideo.ts";
import type { Mark } from "./take.ts";
import { video } from "./video.ts";
import type { Trouble } from "./video.ts";

const TROUBLES: Record<Trouble, string> = {
  blocked: "The browser won’t start it until you’ve played it once yourself.",
  failed: "YouTube won’t play this video here.",
};

/** The video, with YouTube's own controls, and under it the moments to hop to. */
export function VideoPane({
  videoId,
  marks,
  onMarks,
}: {
  videoId: string;
  marks: ReadonlyArray<Mark>;
  onMarks: (marks: Array<Mark>) => void;
}) {
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [name, setName] = useState("");
  const host = useVideo(videoId, setTrouble);

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <div
        className="aspect-video max-h-[70svh] w-full overflow-hidden rounded-xl bg-black"
        ref={host}
      />
      {trouble && (
        <p className="text-sm text-destructive" role="alert">
          {TROUBLES[trouble]}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {marks.map((mark) => (
          <ButtonGroup key={mark.at}>
            <Button
              onClick={() => video.playFrom(mark.at)}
              size="sm"
              type="button"
              variant="outline"
            >
              <span className="text-muted-foreground tabular-nums">
                {clock(Math.floor(mark.at))}
              </span>
              {mark.name}
            </Button>
            <Button
              aria-label={`Remove ${mark.name || clock(Math.floor(mark.at))}`}
              onClick={() => onMarks(marks.filter((one) => one !== mark))}
              size="icon-sm"
              type="button"
              variant="outline"
            >
              <XIcon />
            </Button>
          </ButtonGroup>
        ))}
        <form
          className="flex items-center gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            const at = video.timeAt(performance.now());
            if (at !== undefined) {
              const others = marks.filter((mark) => mark.at !== at);
              onMarks([...others, { at, name: name.trim() }].toSorted((a, b) => a.at - b.at));
              setName("");
            }
          }}
        >
          <Input
            aria-label="Name for this moment"
            autoComplete="off"
            className="h-7 w-36"
            onChange={(event) => setName(event.target.value)}
            placeholder="This moment"
            value={name}
          />
          <Button size="sm" type="submit" variant="ghost">
            <PlusIcon /> Mark
          </Button>
        </form>
      </div>
    </div>
  );
}
