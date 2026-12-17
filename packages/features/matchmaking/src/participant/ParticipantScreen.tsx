import type { ReactNode } from "react";
import { Checkbox } from "@workspace/ui/components/shadcn/checkbox";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { ActivityCard } from "../ActivityCard.tsx";
import { CueChip } from "../cues/CueChip.tsx";
import { CueView } from "../cues/CueView.tsx";
import type { Cue } from "../cues/cueTypes.ts";
import type { GroupProgress, ParticipantView } from "../feature.ts";

interface ParticipantScreenProps {
  /** Undefined until the room's first view. */
  view: ParticipantView | undefined;
  /** Ticks (or unticks) "Found them". Without it, the screen only looks on and can't be ticked. */
  onFound?: (found: boolean) => void;
  /** Something to know while waiting, such as the screen may sleep, or null. */
  note: string | null;
  /** Something to get ready for the next round, such as turning the sound up. */
  notice: ReactNode;
  /** Whether the cue screen shows "x found" in the group. */
  showFoundCount: boolean;
}

const SCREEN = "absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center";

function Message({
  title,
  detail,
  note,
  notice,
}: {
  title: string;
  detail: string;
  note: string | null;
  notice: ReactNode;
}) {
  return (
    <div className={SCREEN}>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="max-w-sm text-muted-foreground">{detail}</p>
      {notice}
      {note && <p className="max-w-sm text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

/** The group's cue, with "Found them" to tick, and (if the emcee turned it on) how many have. */
function CueScreen({
  cue,
  group,
  found,
  onFound,
  showFoundCount,
}: {
  cue: Cue;
  group: GroupProgress;
  found: boolean;
  onFound: ((found: boolean) => void) | undefined;
  showFoundCount: boolean;
}) {
  return (
    <CueView cue={cue}>
      <p className={`text-2xl font-semibold ${found ? "" : "invisible"}`}>
        {`You're a group of ${group.size}`}
      </p>
      <label
        className={`flex items-center gap-3 rounded-lg bg-background px-5 py-3 font-medium text-foreground shadow-md ${onFound ? "cursor-pointer" : ""}`}
      >
        <Checkbox
          checked={found}
          disabled={!onFound}
          onCheckedChange={(checked) => onFound?.(checked === true)}
        />
        Found them
      </label>
      {showFoundCount && <p className="text-lg">{`${group.found} found`}</p>}
    </CueView>
  );
}

/** What a participant sees once past the start screen, for each status the room gives them. */
export function ParticipantScreen({
  view,
  onFound,
  note,
  notice,
  showFoundCount,
}: ParticipantScreenProps) {
  switch (view?.status) {
    case undefined:
      return (
        <div className={SCREEN}>
          <Spinner />
        </div>
      );
    case "joined":
    case "waiting":
      return (
        <Message
          detail="You'll get a cue when the round starts. Find everyone with the same one."
          note={note}
          notice={notice}
          title="Waiting for the emcee…"
        />
      );
    case "late":
      return (
        <Message
          detail="This round has already started."
          note={note}
          notice={notice}
          title="You'll be matched next round"
        />
      );
    case "matched":
    case "found":
      return (
        <CueScreen
          cue={view.cue}
          found={view.status === "found"}
          group={view.group}
          onFound={onFound}
          showFoundCount={showFoundCount}
        />
      );
    case "activity":
      return (
        <div className={SCREEN}>
          <ActivityCard>
            <p className="flex items-center gap-2 font-medium">
              <CueChip cue={view.cue} />
              {`· your group of ${view.group.size}`}
            </p>
          </ActivityCard>
        </div>
      );
  }
}
