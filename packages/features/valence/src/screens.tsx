import { useState } from "react";
import { useParticipantId, useRoom, useStream } from "@workspace/room/react";
import type { RoomStatus, StreamStore } from "@workspace/room/client";
import type { StreamsOf } from "@workspace/room";
import { isSimId } from "@workspace/simulator";
import { EmceeLayout, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import { Badge } from "@workspace/ui/components/shadcn/badge";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { PhoneSettings } from "./emcee/PhoneSettings.tsx";
import { valence } from "./feature.ts";
import type { Activity, Valence, ValenceSettings, ValenceTypes } from "./feature.ts";
import { PhoneBar, PhoneBars } from "./front/PhoneBars.tsx";
import { phoneRow, phoneSummary } from "./front/phoneSummary.ts";
import type { PhoneRow, PhoneSummary } from "./front/phoneSummary.ts";
import type { AxisLabels } from "./remote/lib/axisLabels.ts";
import { formatValence, valenceColor } from "./remote/lib/valenceColor.ts";
import { isDetection } from "./remote/lib/valence.ts";
import type { Detection } from "./remote/lib/valence.ts";
import { ValenceRemote } from "./remote/ValenceRemote.tsx";

type Streams = StreamStore<StreamsOf<ValenceTypes>>;

/** How many phones there are, and their mean valence while any has one. */
function Heading({ summary }: { summary: PhoneSummary }) {
  return (
    <div className="flex items-baseline justify-between text-2xl font-semibold">
      <span>{summary.phones === 1 ? "1 phone" : `${summary.phones} phones`}</span>
      {summary.mean !== null && (
        <span className="tabular-nums">{`Mean ${formatValence(summary.mean)}`}</span>
      )}
    </div>
  );
}

/** The axis's ends in the emcee's words, and its middle when they have one; −1 and +1 without. */
function AxisEnds({ labels, className }: { labels: AxisLabels | null; className?: string }) {
  return (
    <div className={`flex justify-between text-muted-foreground ${className ?? ""}`}>
      <span>{labels?.negative ?? "−1"}</span>
      {labels?.neutral !== undefined && <span>{labels.neutral}</span>}
      <span>{labels?.positive ?? "+1"}</span>
    </div>
  );
}

/**
 * Every phone that has sent anything, by its participant's pid: its valence now and what its holder
 * is doing. Read on its own, so a batch re-renders only what reads it.
 */
function usePhones(streams: Streams): Array<PhoneRow> {
  const valences = useStream(streams, "valence");
  const activities = useStream(streams, "activity");
  return [...new Set([...valences.keys(), ...activities.keys()])].map((id) =>
    phoneRow(id, valences.get(id), activities.get(id)),
  );
}

/** Every phone as a bar towards −1 or +1, live, with no names, and the room's mean. */
function Phones({ streams, axisLabels }: { streams: Streams; axisLabels: AxisLabels | null }) {
  const phones = usePhones(streams);
  return (
    <div className="flex size-full flex-col gap-4 p-8">
      <Heading summary={phoneSummary(phones)} />
      <AxisEnds className="text-xl" labels={axisLabels} />
      {phones.length > 0 && <PhoneBars phones={phones} />}
    </div>
  );
}

/** The room's shared screen: every phone's bar and the mean, under a header whose QR button lets people join. */
export function Front({ uuid }: { uuid: string }) {
  const { status, streams, view } = useRoom(valence, uuid, "front");
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout status={status} storageKey={`valence.front-qr.${uuid}`}>
        <Phones axisLabels={view?.axisLabels ?? null} streams={streams} />
      </FrontLayout>
    </div>
  );
}

/** The detection `?detection=` asks for, or flip. */
function detectionFromUrl(): Detection {
  const detection = new URLSearchParams(location.search).get("detection");
  return isDetection(detection) ? detection : "flip";
}

/**
 * The remote, in the emcee's settings, under a phone header whose QR button lets another phone
 * join. While the emcee leaves the detection to each phone, the header's picker changes how it
 * reads (`?detection=`, flip by default). `readOnly` only looks on.
 */
function Remote({
  status,
  settings,
  onValence,
  onActivity,
  readOnly = false,
}: {
  status: RoomStatus;
  /** Undefined until the room's first view. */
  settings: ValenceSettings | undefined;
  onValence: (v: Valence) => void;
  onActivity?: (activity: Activity) => void;
  readOnly?: boolean;
}) {
  const [own, setOwn] = useState(detectionFromUrl);
  const central = settings?.detection ?? null;
  return (
    <div className="relative isolate flex size-full min-h-64 flex-col overflow-hidden bg-background text-foreground">
      <ValenceRemote
        axisLabels={settings?.axisLabels ?? null}
        detection={central ?? own}
        levels={settings?.levels}
        tintWhenIdle={settings?.tintWhenIdle ?? false}
        onActivity={onActivity}
        header={(detectionControl) => (
          <PhoneHeader controls={detectionControl} overlaid readOnly={readOnly} status={status} />
        )}
        onPickDetection={central === null ? setOwn : undefined}
        onValence={onValence}
      />
    </div>
  );
}

/** /participate: this phone as a valence remote. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const { status, sample, view } = useRoom(
    valence,
    uuid,
    "participant",
    useParticipantId("participate", pid),
  );
  return (
    <Remote
      onActivity={(activity) => sample("activity", activity)}
      onValence={(v) => sample("valence", v)}
      settings={view}
      status={status}
    />
  );
}

/**
 * The remote, only looking on: it sends nothing and isn't counted, so it joins as the front does,
 * and takes the emcee's settings from the emcee.
 */
function Observer({ uuid, settings }: { uuid: string; settings: ValenceSettings | undefined }) {
  const { status } = useRoom(valence, uuid, "front");
  return <Remote onValence={() => {}} readOnly settings={settings} status={status} />;
}

/**
 * The emcee's look at a phone's remote, or at the front screen. It opens observing; participating,
 * the emcee takes part as their own participant, never as the person.
 */
function Preview({
  uuid,
  pid,
  settings,
}: {
  uuid: string;
  pid: string;
  settings: ValenceSettings | undefined;
}) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front uuid={uuid} />
      ) : mode === "participate" ? (
        <Participate pid={pid} uuid={uuid} />
      ) : (
        <Observer settings={settings} uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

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
      <span className="w-16 shrink-0 text-right">{labels?.negative ?? "−1"}</span>
      <span className="flex-1 text-center whitespace-nowrap">{labels?.neutral}</span>
      <span className="w-12">{labels?.positive ?? "+1"}</span>
    </li>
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
  axisLabels,
}: {
  phones: ReadonlyArray<PhoneRow>;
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

/** Who's here and the room's mean on top, every phone under it. Reads the stream, so a batch re-renders only this. */
function Roster({ streams, axisLabels }: { streams: Streams; axisLabels: AxisLabels | null }) {
  const phones = usePhones(streams).toSorted(byPeopleThenId);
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
        <PhoneList axisLabels={axisLabels} phones={phones} />
      </div>
    </main>
  );
}

/**
 * The emcee's phone: who's here, the room's mean and every phone's valence, with a preview of the
 * remote and the front, and a Phones tool setting the detection and axis labels for every phone.
 */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { status, streams, view, act } = useRoom(valence, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  return (
    <EmceeLayout
      title="Emcee"
      actions={<Preview pid={pid} settings={view} uuid={uuid} />}
      status={status}
      tools={[
        {
          id: "phones",
          label: "Phones",
          content: view ? (
            <PhoneSettings
              onChange={(settings) => void act({ type: "configure", settings })}
              settings={view}
            />
          ) : (
            <Spinner />
          ),
        },
      ]}
    >
      <Roster axisLabels={view?.axisLabels ?? null} streams={streams} />
    </EmceeLayout>
  );
}
