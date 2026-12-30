import { PlayIcon, Trash2Icon } from "lucide-react";
import { Input } from "@workspace/ui/components/shadcn/input";
import { clock } from "../../../packages/features/valence-watch-party/src/wording.ts";
import { IconButton } from "./IconButton.tsx";
import { keyOf } from "./take.ts";
import type { Take } from "./take.ts";

/** How long a take is, and where in its video it starts. */
function about({ seconds, touches }: Take): string {
  const from = touches[0]?.video;
  return `${seconds.toFixed(1)} s${from === undefined ? "" : ` from ${clock(Math.floor(from))}`}`;
}

/** Every take, the newest first, to be named, seen again or deleted. */
export function Takes({
  takes,
  onName,
  onReplay,
  onDelete,
}: {
  takes: ReadonlyArray<Take>;
  onName: (take: Take, name: string) => void;
  onReplay: (take: Take) => void;
  onDelete: (take: Take) => void;
}) {
  return (
    <ul aria-label="Takes" className="flex flex-col gap-3">
      {takes.toReversed().map((take) => (
        <li className="flex items-center gap-1" key={keyOf(take)}>
          <IconButton label="Replay" onClick={() => onReplay(take)}>
            <PlayIcon />
          </IconButton>
          <div className="min-w-0 flex-1">
            <Input
              aria-label="Name"
              autoComplete="off"
              className="h-7"
              defaultValue={take.name}
              onBlur={({ target }) => {
                if (target.value !== take.name) {
                  onName(take, target.value);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.currentTarget.blur();
                }
              }}
            />
            <p className="px-2.5 text-xs text-muted-foreground tabular-nums">{about(take)}</p>
          </div>
          <IconButton label="Delete" onClick={() => onDelete(take)}>
            <Trash2Icon />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}
