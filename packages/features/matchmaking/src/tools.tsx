import { useId } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Field, FieldLabel } from "@workspace/ui/components/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Spinner } from "@workspace/ui/components/spinner";
import { Switch } from "@workspace/ui/components/switch";
import { CueChip } from "./cues/CueChip.tsx";
import { CUE_TYPE_IDS, CUE_TYPES, SENSE_NAMES } from "./cues/cueTypes.ts";
import type { CueSense, CueTypeId } from "./cues/cueTypes.ts";
import type { ParticipantStatus, ParticipantSummary, RoomSnapshot } from "./feature.ts";
import { useMatchmakingSims } from "./sims.ts";
import { MAX_SIMS, TAP_DELAY_MS } from "./simulation/index.ts";

/** How many simulated participants are in the room, and whether they tick "Found them" by themselves. */
export function Simulator({ uuid }: { uuid: string }) {
  const sims = useMatchmakingSims(uuid);
  const count = sims.ids.length;
  const autoId = useId();
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-3">
        <Button
          aria-label="Remove a simulated participant"
          disabled={count === 0}
          onClick={() => sims.setCount(count - 1)}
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
          onClick={() => sims.setCount(count + 1)}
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
      <p className="text-muted-foreground tabular-nums" data-testid="sim-status">
        {`${sims.open}/${count} connected`}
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

/** A cue by name and how many groups it can tell apart: "Colour (12)". */
function labelOf(id: CueTypeId): string {
  const { name, maxDistinct } = CUE_TYPES[id];
  return `${name} (${Number.isFinite(maxDistinct) ? maxDistinct : "no limit"})`;
}

const CUE_ITEMS = CUE_TYPE_IDS.map((id) => ({ label: labelOf(id), value: id })).toSorted((a, b) =>
  a.label.localeCompare(b.label),
);

const SENSES: ReadonlyArray<CueSense> = ["audio", "visual", "haptic"];

const ALGORITHM_ITEMS = [
  { label: "Random", value: "random", disabled: false },
  { label: "Perspective Diversity (Max)", value: "maxDiversity", disabled: true },
  { label: "Perspective Diversity (Min)", value: "minDiversity", disabled: true },
];

/**
 * How the next round is matched and cued, and whether phones show the found count. Shows the room's
 * config, and sends any change straight back. How the room divides is set on the emcee's screen.
 */
export function NextRound({ uuid }: { uuid: string }) {
  const { snapshot, act } = useMatchmakingSims(uuid);
  const algorithmId = useId();
  const cueId = useId();
  const foundId = useId();
  if (!snapshot) {
    return <Spinner />;
  }
  const { config } = snapshot;
  return (
    <div className="flex flex-col gap-3 text-sm">
      <Field>
        <FieldLabel htmlFor={algorithmId}>Matching algorithm</FieldLabel>
        <Select items={ALGORITHM_ITEMS} value={config.algorithm}>
          <SelectTrigger className="w-full" id={algorithmId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ALGORITHM_ITEMS.map((item) => (
              <SelectItem disabled={item.disabled} key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={cueId}>Cue (max groups)</FieldLabel>
        <Select<CueTypeId>
          items={CUE_ITEMS}
          onValueChange={(cue) =>
            cue !== null && void act({ type: "config", config: { ...config, cue } })
          }
          value={config.cue}
        >
          <SelectTrigger className="w-full" data-testid="cue-select" id={cueId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SENSES.map((sense) => (
              <SelectGroup key={sense}>
                <SelectLabel>{SENSE_NAMES[sense]}</SelectLabel>
                {CUE_ITEMS.filter(({ value }) => CUE_TYPES[value].sense === sense).map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <p className="text-muted-foreground">Changes made during a round apply to the next one.</p>
      <label className="flex items-center gap-2" htmlFor={foundId}>
        <Switch
          checked={config.showFoundCount}
          id={foundId}
          onCheckedChange={(showFoundCount) =>
            void act({ type: "config", config: { ...config, showFoundCount } })
          }
        />
        Display found count
      </label>
    </div>
  );
}
