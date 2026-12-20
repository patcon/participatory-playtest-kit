import { isSimId } from "@workspace/simulator";
import { Badge } from "@workspace/ui/components/shadcn/badge";
import { levelColour } from "@workspace/ui/lib/data-colours";
import type { Cluster } from "../feature.ts";
import { PhoneBar } from "../front/PhoneBars.tsx";
import { phoneSummary } from "../front/phoneSummary.ts";
import type { PhoneRow } from "../front/phoneSummary.ts";
import { useClusters, usePhones } from "../hooks/usePhones.ts";
import type { Streams } from "../hooks/usePhones.ts";
import type { AxisLabels } from "../remote/lib/axisLabels.ts";
import { formatValence, valenceColor } from "../remote/lib/valenceColor.ts";
import { groupName } from "./groupsDataset.ts";

/** "1 person", "0 people", "2 sims". */
function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** People before sims, then by pid: never by valence, which changes many times a second. */
function byPeopleThenId(a: PhoneRow, b: PhoneRow): number {
  return Number(isSimId(a.id)) - Number(isSimId(b.id)) || a.id.localeCompare(b.id);
}

/**
 * The list's head: the axis's words (or −1 and +1) flanking the bars' column, the low end before it
 * and the high end after, as the column itself is too narrow for them on a phone; any middle over it.
 */
function AxisHead({ labels }: { labels: AxisLabels | null }) {
  return (
    <li className="flex items-center gap-2 text-xs text-muted-foreground">
      <span aria-hidden className="invisible">
        👤
      </span>
      <GroupDot group={undefined} />
      <span className="w-16 shrink-0 text-right">{labels?.negative ?? "−1"}</span>
      <span className="flex-1 text-center whitespace-nowrap">{labels?.neutral}</span>
      <span className="w-12">{labels?.positive ?? "+1"}</span>
    </li>
  );
}

/**
 * A phone's live group as a dot in its colour, the front's when it colours by group; a gap holding
 * its place until the room has grouped the phone.
 */
function GroupDot({ group }: { group: number | undefined }) {
  return (
    <span
      aria-label={group === undefined ? undefined : groupName(group)}
      className={`size-2 shrink-0 rounded-full ${group === undefined ? "invisible" : ""}`}
      data-testid="group-dot"
      role={group === undefined ? undefined : "img"}
      style={{ backgroundColor: group === undefined ? undefined : levelColour(group) }}
      title={group === undefined ? undefined : groupName(group)}
    />
  );
}

/** "idle", with a dot in the idle yellow, as the playtest kit's emcee badged it. */
function IdleBadge() {
  return (
    <Badge variant="outline">
      <span
        aria-hidden
        className="size-1.5 rounded-full"
        style={{ backgroundColor: valenceColor(null, true) }}
      />
      idle
    </Badge>
  );
}

/**
 * One row per phone, in an order that holds still: sims marked 🤖, a bar from the centre towards
 * −1 or +1 in the phone's colour, and its valence. An idle phone's bar is yellow and its valence an
 * idle badge. Otherwise no valence (a lifted finger, or a phone still on its start screen) shows —
 * and dims its row.
 */
function PhoneList({
  phones,
  clusters,
  axisLabels,
}: {
  phones: ReadonlyArray<PhoneRow>;
  clusters: ReadonlyMap<string, Cluster>;
  axisLabels: AxisLabels | null;
}) {
  if (phones.length === 0) {
    return (
      <div className="grid h-full place-items-center text-center text-sm text-muted-foreground">
        <div>
          <p className="font-medium text-foreground">No one&rsquo;s here yet</p>
          <p>Open the participant view to join.</p>
        </div>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-1">
      <AxisHead labels={axisLabels} />
      {phones.map((row) => (
        <li
          className={`flex items-center gap-2 text-sm transition-opacity ${row.v === null && row.activity !== "idle" ? "opacity-40" : ""}`}
          key={row.id}
        >
          <span aria-label={isSimId(row.id) ? "Sim" : "Person"} role="img">
            {isSimId(row.id) ? "🤖" : "👤"}
          </span>
          <GroupDot group={clusters.get(row.id)?.group} />
          <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
            {row.id.replace(/^sim-/, "").slice(0, 6)}
          </span>
          <span className="relative flex h-2 flex-1">
            <PhoneBar className="flex-1 rounded-full" row={row} />
            <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-border" />
          </span>
          <span className="flex w-12 justify-end tabular-nums">
            {row.activity === "idle" ? <IdleBadge /> : row.v === null ? "—" : formatValence(row.v)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Who's here and the room's mean on top, every phone under it, each with its live group's colour.
 * Reads the stream, so a batch re-renders only this.
 */
export function Roster({
  streams,
  axisLabels,
}: {
  streams: Streams;
  axisLabels: AxisLabels | null;
}) {
  const phones = usePhones(streams).toSorted(byPeopleThenId);
  const clusters = useClusters(streams);
  const { mean, idle } = phoneSummary(phones);
  const sims = phones.filter(({ id }) => isSimId(id)).length;
  return (
    <main className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <div className="flex items-baseline-last justify-between gap-2">
        <p className="min-w-0 truncate text-sm text-muted-foreground" data-testid="participants">
          {plural(phones.length - sims, "person", "people") +
            (sims > 0 ? ` · ${plural(sims, "sim", "sims")}` : "") +
            (idle > 0 ? ` · ${idle} idle` : "")}
        </p>
        {/* Always there and as wide as "−1.00", so nothing moves when a value comes or goes. */}
        <p className="shrink-0 text-right" data-testid="mean">
          <span className="block text-xs text-muted-foreground">mean</span>
          <span
            className={`block w-[5ch] text-2xl font-semibold tabular-nums ${mean === null ? "text-muted-foreground" : ""}`}
          >
            {mean === null ? "—" : formatValence(mean)}
          </span>
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <PhoneList axisLabels={axisLabels} clusters={clusters} phones={phones} />
      </div>
    </main>
  );
}
