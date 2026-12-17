import { MinusIcon, PlusIcon } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { ResetDemoButton } from "@workspace/ui/components/reset-demo-button";
import { Spinner } from "@workspace/ui/components/spinner";
import { CueChip } from "./cues/CueChip.tsx";
import { DataPane } from "./data/DataPane.tsx";
import type { ParticipantStatus, ParticipantSummary, RoomSnapshot } from "./feature.ts";
import { useMatchmakingSims } from "./sims.ts";
import { DEFAULT_SIMS, MAX_SIMS } from "./simulation/index.ts";
import { SessionValues } from "@workspace/simulator";
import { useSessionValue } from "@workspace/simulator/react";

/** How many sims each session's Simulator is set to, kept while its pane is hidden. */
const plannedSims = new SessionValues(DEFAULT_SIMS);

/**
 * How many simulated participants, typed in or stepped with + and −. Each ticks "Found them" 2–8 s
 * after it's matched. Start brings them in, Stop takes them all out. While they run, a new count
 * adds or takes out sims, leaving the rest in their groups.
 */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useMatchmakingSims(uuid);
  const [planned, setPlanned] = useSessionValue(plannedSims, uuid);
  const min = sims.running ? 0 : 1;
  const valid = Number.isInteger(planned) && planned >= min && planned <= MAX_SIMS;
  const change = (next: number) => {
    setPlanned(next);
    if (sims.running && Number.isInteger(next) && next >= 0 && next <= MAX_SIMS) {
      sims.setCount(next);
    }
  };
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <Button
          aria-label="Remove a simulated participant"
          disabled={!valid || planned <= min}
          onClick={() => change(planned - 1)}
          size="icon"
          variant="outline"
        >
          <MinusIcon />
        </Button>
        <Input
          aria-invalid={!valid}
          aria-label="Simulated participants"
          className="w-16 [appearance:textfield] text-center tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          data-testid="sim-count"
          max={MAX_SIMS}
          min={min}
          onChange={(event) => change(event.target.valueAsNumber)}
          type="number"
          value={Number.isNaN(planned) ? "" : String(planned)}
        />
        <Button
          aria-label="Add a simulated participant"
          disabled={!valid || planned >= MAX_SIMS}
          onClick={() => change(planned + 1)}
          size="icon"
          variant="outline"
        >
          <PlusIcon />
        </Button>
        <span className="text-muted-foreground">{planned === 1 ? "sim" : "sims"}</span>
      </div>
      <div className="flex gap-2">
        <Button disabled={sims.running || !valid} onClick={() => sims.start(planned)}>
          Start
        </Button>
        <Button disabled={!sims.running} onClick={sims.stop} variant="outline">
          Stop
        </Button>
      </div>
      <p className="text-muted-foreground tabular-nums" data-testid="sim-status">
        {sims.running ? `${sims.open}/${sims.ids.length} connected` : `1 to ${MAX_SIMS} sims`}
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

/** The room's data inputs: samples and imported datasets, each summarised over the people here. */
export function Data({ uuid }: { uuid: string }) {
  const { snapshot, act } = useMatchmakingSims(uuid);
  if (!snapshot) {
    return <Spinner />;
  }
  return <DataPane act={(action) => void act(action)} snapshot={snapshot} />;
}

/** Back to the lobby at round 0, taking out every simulated participant. */
export function ResetDemo({ uuid }: { uuid: string }) {
  const sims = useMatchmakingSims(uuid);
  return (
    <ResetDemoButton
      description="back to the lobby at round 0, cancelling any simulated participants."
      disabled={sims.snapshot === undefined}
      onReset={() => {
        sims.stop();
        void sims.act({ type: "reset" });
      }}
    />
  );
}
