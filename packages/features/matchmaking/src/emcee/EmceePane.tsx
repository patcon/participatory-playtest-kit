import { ChevronLeftIcon, CircleAlertIcon } from "lucide-react";
import { Badge } from "@workspace/ui/components/shadcn/badge";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/shadcn/popover";
import { Progress } from "@workspace/ui/components/shadcn/progress";
import { ActivityCard } from "../ActivityCard.tsx";
import { CUE_TYPES, cueLabel } from "../cues/cueTypes.ts";
import { vectorsOf } from "../feature.ts";
import type { EmceeAction, MatchConfig, Phase, RoomSnapshot } from "../feature.ts";
import { algorithmBlocker } from "../matching/match.ts";
import { startBlocker } from "../matching/split.ts";
import { algorithmLabel } from "./Configuration.tsx";
import { GroupSegmentWizard } from "./GroupSegmentWizard.tsx";
import { PhaseFlow } from "./PhaseFlow.tsx";
import { progressOf } from "./progressOf.ts";
import type { RoomProgress } from "./progressOf.ts";

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** The algorithm and cue. Not the grouping: in the lobby the wizard shows the split, and in a round the stages show the groups. */
function describeConfig({ algorithm, cue }: MatchConfig): string {
  return `${algorithmLabel(algorithm)} · ${cueLabel(cue)}`;
}

/**
 * How many are ready, in the lobby; how many have found their group, in a round and the activity.
 * Always the same height, so the stages below don't move as the phase changes.
 */
function Status({ phase, progress }: { phase: Phase; progress: RoomProgress }) {
  return (
    <div className="flex h-10 flex-col justify-center" data-testid="status">
      {phase === "lobby" ? (
        <p className="text-3xl font-semibold">{progress.ready} ready</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-sm">
            <span className="font-medium">People found</span>
            <span className="tabular-nums">{`${progress.peopleFound} of ${progress.people}`}</span>
          </div>
          <Progress
            aria-label="People found"
            max={Math.max(1, progress.people)}
            value={progress.peopleFound}
          />
        </div>
      )}
    </div>
  );
}

const PHASE_BADGE: Record<
  Phase,
  { variant: "default" | "secondary" | "outline"; label: (round: number) => string }
> = {
  activity: { label: (round) => `Round ${round} · Activity`, variant: "outline" },
  lobby: { label: () => "Lobby", variant: "secondary" },
  round: { label: (round) => `Round ${round}`, variant: "default" },
};

function PhaseBadge({ snapshot }: { snapshot: RoomSnapshot }) {
  const badge = PHASE_BADGE[snapshot.phase];
  return (
    <Badge data-testid="phase" variant={badge.variant}>
      {badge.label(snapshot.round)}
    </Badge>
  );
}

/** Forward from each phase, and what back does from it (for screen readers; the button is an arrow). */
const STEPS: Record<Phase, { forward: EmceeAction["type"]; label: string; back: string }> = {
  activity: { back: "Back to the round", forward: "moveOn", label: "End activity" },
  lobby: { back: "Back", forward: "start", label: "Start matchmaking" },
  round: { back: "Back to the lobby", forward: "moveOn", label: "Start activity" },
};

/**
 * Forward, or, while `blocker` says why it can't go, a button that looks and reads as disabled and,
 * hovered or pressed, says why in a popover above it: the reason takes no room until someone asks for it.
 */
function ForwardButton({
  label,
  blocker,
  onForward,
}: {
  label: string;
  blocker: string | null;
  onForward: () => void;
}) {
  if (blocker === null) {
    return (
      <Button className="flex-1" onClick={onForward} size="lg">
        {label}
      </Button>
    );
  }
  return (
    <Popover openOnHover>
      <PopoverTrigger
        render={<Button aria-disabled className="flex-1 opacity-50 hover:bg-primary" size="lg" />}
      >
        {label}
      </PopoverTrigger>
      {/* In a form error's colours, not its `role="alert"`: it opens when asked, so there's nothing to interrupt with. */}
      <PopoverContent
        className="flex-row items-start text-destructive ring-destructive/30"
        side="top"
      >
        <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
        <p>{blocker}</p>
      </PopoverContent>
    </Popover>
  );
}

/** The vectors of everyone the next round would match, as the reducer reads them on Start. */
function readyVectors({ inputs, config, participants }: RoomSnapshot) {
  const ready = participants.filter((p) => p.status !== "joined").map((p) => p.id);
  return vectorsOf(inputs, config.algorithm, ready);
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

/**
 * The emcee's controls and the room's progress: how many are ready and how the round is going at
 * the top, and back and forward at the bottom, where a thumb reaches. Start activity never waits for
 * every group. In the lobby, `GroupSegmentWizard` sets how the room divides.
 */
export function EmceePane({
  snapshot,
  act,
}: {
  snapshot: RoomSnapshot;
  act: (action: EmceeAction) => void;
}) {
  const progress = progressOf(snapshot);
  const { maxDistinct } = CUE_TYPES[snapshot.config.cue];
  const blocker =
    startBlocker(progress.nextRound, snapshot.config.grouping, maxDistinct) ??
    algorithmBlocker(snapshot.config.algorithm, readyVectors(snapshot));
  const step = STEPS[snapshot.phase];
  const inLobby = snapshot.phase === "lobby";
  const forward = () =>
    act(step.forward === "start" ? { type: "start", seed: randomSeed() } : { type: "moveOn" });
  return (
    <div className="flex min-h-full w-full flex-1 flex-col gap-5">
      <div className="flex items-center justify-between gap-2">
        <Button onClick={() => act({ type: "reset" })} size="xs" variant="destructive">
          Reset
        </Button>
        <PhaseBadge snapshot={snapshot} />
      </div>
      <Status phase={snapshot.phase} progress={progress} />
      <PhaseFlow snapshot={snapshot} />
      {snapshot.phase === "activity" && (
        <ActivityCard>
          <p className="font-medium">{`${plural(progress.groups, "group", "groups")} · ${plural(progress.people, "person", "people")}`}</p>
        </ActivityCard>
      )}
      <p className="text-sm text-muted-foreground" data-testid="this-round">
        This round: {describeConfig(snapshot.roundConfig ?? snapshot.config)}
      </p>
      <div className="mt-auto flex flex-col gap-5">
        {inLobby && (
          <GroupSegmentWizard
            grouping={snapshot.config.grouping}
            maxDistinct={maxDistinct}
            onChange={(grouping) =>
              act({ type: "config", config: { ...snapshot.config, grouping } })
            }
            ready={progress.nextRound}
          />
        )}
        <div className="flex gap-2">
          <Button
            aria-label={step.back}
            disabled={inLobby}
            onClick={() => act({ type: "back" })}
            size="icon-lg"
            variant="secondary"
          >
            <ChevronLeftIcon />
          </Button>
          <ForwardButton
            blocker={inLobby ? blocker : null}
            label={step.label}
            onForward={forward}
          />
        </div>
      </div>
    </div>
  );
}
