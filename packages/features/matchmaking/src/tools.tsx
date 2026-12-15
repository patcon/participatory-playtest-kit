import { useId, useState } from "react";
import { MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Spinner } from "@workspace/ui/components/spinner";
import { Switch } from "@workspace/ui/components/switch";
import { CueChip } from "./cues/CueChip.tsx";
import type { ParticipantStatus, ParticipantSummary, RoomSnapshot } from "./feature.ts";
import { useMatchmakingSims } from "./sims.ts";
import { DEFAULT_SIMS, MAX_SIMS, TAP_DELAY_MS } from "./simulation/index.ts";

/**
 * How many simulated participants, and whether they tick "Found them" by themselves. Start brings
 * them in, Stop takes them all out. While they run, + and − add or take out one, leaving the rest in
 * their groups.
 */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useMatchmakingSims(uuid);
  const [planned, setPlanned] = useState(DEFAULT_SIMS);
  const count = sims.running ? sims.ids.length : planned;
  const autoId = useId();
  const change = (next: number) => {
    setPlanned(next);
    if (sims.running) {
      sims.setCount(next);
    }
  };
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-3">
        <Button
          aria-label="Remove a simulated participant"
          disabled={count === (sims.running ? 0 : 1)}
          onClick={() => change(count - 1)}
          size="icon"
          variant="outline"
        >
          <MinusIcon />
        </Button>
        <span
          aria-live="polite"
          className="min-w-16 text-center tabular-nums"
          data-testid="sim-count"
        >
          {count} {count === 1 ? "sim" : "sims"}
        </span>
        <Button
          aria-label="Add a simulated participant"
          disabled={count === MAX_SIMS}
          onClick={() => change(count + 1)}
          size="icon"
          variant="outline"
        >
          <PlusIcon />
        </Button>
      </div>
      <label className="flex items-center gap-2" htmlFor={autoId}>
        <Switch checked={sims.autoConfirm} id={autoId} onCheckedChange={sims.setAutoConfirm} />
        {`Tick “Found them” by themselves (after ${TAP_DELAY_MS.min / 1000}–${TAP_DELAY_MS.max / 1000} s)`}
      </label>
      <div className="flex gap-2">
        <Button disabled={sims.running} onClick={() => sims.start(planned)}>
          Start
        </Button>
        <Button disabled={!sims.running} onClick={sims.stop} variant="outline">
          Stop
        </Button>
      </div>
      <p className="text-muted-foreground tabular-nums" data-testid="sim-status">
        {sims.running ? `${sims.open}/${count} connected` : `1 to ${MAX_SIMS} sims`}
      </p>
    </div>
  );
}

const STATUS: Record<ParticipantStatus, string> = {
  activity: "in activity",
  found: "found",
  joined: "starting",
  late: "late",
  matched: "looking",
  waiting: "waiting",
};

function ParticipantCard({
  participant,
  snapshot,
  simName,
  onTap,
}: {
  participant: ParticipantSummary;
  snapshot: RoomSnapshot;
  simName: string | undefined;
  onTap: (id: string) => void;
}) {
  const group = participant.group === null ? undefined : snapshot.groups[participant.group];
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3" data-testid="participant-card">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{simName ?? `Phone ${participant.id.slice(0, 6)}`}</span>
        <Badge variant={participant.status === "found" ? "default" : "secondary"}>
          {STATUS[participant.status]}
        </Badge>
      </div>
      <div className="flex min-h-5 items-center justify-between gap-2 text-sm text-muted-foreground">
        {group && participant.group !== null ? (
          <>
            <CueChip cue={group.cue} />
            <span>Group {participant.group + 1}</span>
          </>
        ) : (
          <span>{simName ? "simulated" : "phone"}</span>
        )}
      </div>
      {simName && (
        <Button
          disabled={participant.status !== "matched"}
          onClick={() => onTap(participant.id)}
          size="sm"
          variant="outline"
        >
          Found them
        </Button>
      )}
    </div>
  );
}

/** Everyone here, real or simulated, as the room sees them. Only this page's sims get a "Found them" button. */
export function Participants({ uuid }: { uuid: string }) {
  const { snapshot, names, tap } = useMatchmakingSims(uuid);
  if (!snapshot) {
    return <Spinner />;
  }
  if (snapshot.participants.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No one here yet. Scan the QR code with a phone, or add simulated participants.
      </p>
    );
  }
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-2">
      {snapshot.participants.map((p) => (
        <ParticipantCard
          key={p.id}
          onTap={tap}
          participant={p}
          simName={names.get(p.id)}
          snapshot={snapshot}
        />
      ))}
    </div>
  );
}

/** Back to the lobby at round 0, taking out every simulated participant. */
export function ResetDemo({ uuid }: { uuid: string }) {
  const sims = useMatchmakingSims(uuid);
  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <p className="text-muted-foreground">
        Back to the lobby at round 0, cancelling any simulated participants.
      </p>
      <Button
        disabled={sims.snapshot === undefined}
        onClick={() => {
          sims.stop();
          void sims.act({ type: "reset" });
        }}
        variant="destructive"
      >
        <RotateCcwIcon />
        Reset demo
      </Button>
    </div>
  );
}
