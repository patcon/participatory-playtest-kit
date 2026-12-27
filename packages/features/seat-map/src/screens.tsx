import { useState } from "react";
import { DeleteIcon, LocateFixedIcon, XIcon } from "lucide-react";
import { useParticipantId, useRoom, useStream } from "@workspace/room/react";
import type { RoomStatus } from "@workspace/room/client";
import { Button } from "@workspace/ui/components/shadcn/button";
import { EmceeLayout, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PokeButton } from "@workspace/ui/components/poke-button";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { ArrangeControls } from "./ArrangeControls.tsx";
import { ConfirmButton } from "./ConfirmButton.tsx";
import { seatMap } from "./feature.ts";
import type { Link, Outcome, ParticipantView } from "./feature.ts";
import { ForceGraph } from "./front/ForceGraph.tsx";
import { useFeedback } from "./hooks/effects/useFeedback.ts";

/** "1 person", "0 people", "2 links". */
function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function counts(people: number, links: ReadonlyArray<Link>): string {
  return `${plural(people, "person", "people")} · ${plural(links.length, "link", "links")}`;
}

/**
 * The room's map forming as people enter their neighbours' codes, with how many and how linked, and
 * buttons to spread it out and turn it to match the room. Whoever is poking is lit up.
 */
export function Front({ uuid }: { uuid: string }) {
  const { view, status, act, streams } = useRoom(seatMap, uuid, "front");
  const pokes = useStream(streams, "poke");
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout
        controls={
          <ArrangeControls onArrange={(action) => void act(action)} status={status} view={view} />
        }
        status={status}
        storageKey={`seat-map.front-qr.${uuid}`}
      >
        <div className="absolute inset-0 overflow-hidden">
          {/* Absent until the first view, so links already made don't flash as new. */}
          {view && (
            <ForceGraph
              {...view}
              onFace={(corners) => void act({ type: "face", corners })}
              pokes={pokes}
            />
          )}
          <p
            className="absolute bottom-3 left-1/2 -translate-x-1/2 text-sm text-muted-foreground tabular-nums"
            data-testid="map-counts"
          >
            {counts(view?.nodes.filter((node) => node.present).length ?? 0, view?.links ?? [])}
          </p>
        </div>
      </FrontLayout>
    </div>
  );
}

/** /participate. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  return <Participant pid={useParticipantId("participate", pid)} uuid={uuid} />;
}

const SAYS: Record<Outcome, (code: string) => string> = {
  linked: (code) => `Linked with ${code}`,
  already: (code) => `Already linked with ${code}`,
  self: () => "That's your own code",
  unknown: (code) => `No one has ${code}`,
};

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "back", "0", "clear"] as const;

function Keypad({
  onKey,
  disabled,
}: {
  onKey: (key: (typeof KEYS)[number]) => void;
  disabled: boolean;
}) {
  return (
    <div className="grid w-full max-w-64 grid-cols-3 gap-2">
      {KEYS.map((key) => (
        <Button
          aria-label={key === "back" ? "Delete" : key === "clear" ? "Clear" : undefined}
          className="h-14 text-2xl tabular-nums"
          disabled={disabled}
          key={key}
          onClick={() => onKey(key)}
          variant="outline"
        >
          {key === "back" ? <DeleteIcon /> : key === "clear" ? <XIcon /> : key}
        </Button>
      ))}
    </div>
  );
}

function ParticipantScreen({
  view,
  status,
  onEnter,
  onPoke,
}: {
  view: ParticipantView | undefined;
  status: RoomStatus;
  /** Sends a neighbour's code. Without it, the screen only looks on: no code, and a keypad that does nothing. */
  onEnter?: (code: string) => void;
  /** Lights up their point on the front while true. Without it, that button does nothing either. */
  onPoke?: (poking: boolean) => void;
}) {
  const [digits, setDigits] = useState("");
  const feedback = useFeedback(view?.last);
  const press = (key: (typeof KEYS)[number]) => {
    if (key === "back") {
      setDigits((d) => d.slice(0, -1));
    } else if (key === "clear") {
      setDigits("");
    } else if (digits.length < 4) {
      const next = digits + key;
      setDigits(next.length === 4 ? "" : next);
      if (next.length === 4) {
        onEnter?.(next);
      }
    }
  };
  return (
    <div className="relative flex size-full flex-col">
      <PhoneHeader readOnly={!onEnter} status={status} />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-sm font-medium text-muted-foreground">Your code</h1>
          <output
            className="font-mono text-5xl font-semibold tracking-[0.2em] tabular-nums"
            data-testid="my-code"
          >
            {view?.code ?? "····"}
          </output>
        </div>
        <p className="text-sm text-muted-foreground">Enter a neighbour&rsquo;s code</p>
        <output
          aria-label="Entered digits"
          className="font-mono text-3xl tracking-[0.3em] tabular-nums"
        >
          {digits.padEnd(4, "·")}
        </output>
        <p
          aria-live="polite"
          className={`h-5 text-sm ${feedback?.outcome === "linked" ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}
          data-testid="feedback"
        >
          {feedback && SAYS[feedback.outcome](feedback.code)}
        </p>
        <Keypad disabled={!onEnter || status !== "open"} onKey={press} />
        <PokeButton className="h-14 w-full max-w-64 text-base" onPoke={onPoke}>
          <LocateFixedIcon className="size-5" />
          Show me on the map
        </PokeButton>
        <p className="text-sm text-muted-foreground tabular-nums" data-testid="my-links">
          {plural(view?.links ?? 0, "link", "links")}
        </p>
      </div>
    </div>
  );
}

/** A participant's screen, as the room sees `pid`, whichever device holds it. */
function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { view, status, act, sample } = useRoom(seatMap, uuid, "participant", pid);
  return (
    <ParticipantScreen
      onEnter={(code) => void act({ type: "enter", code })}
      onPoke={(poking) => sample("poke", poking)}
      status={status}
      view={view}
    />
  );
}

/** A phone's screen that only looks on: it joins as the front does, so it has no code and can't link. */
function Observer({ uuid }: { uuid: string }) {
  const { status } = useRoom(seatMap, uuid, "front");
  return <ParticipantScreen status={status} view={undefined} />;
}

/**
 * The emcee's look at a phone's screen, or at the front screen. It opens observing; participating,
 * the emcee takes part as their own participant, never as the person.
 */
function Preview({ uuid, pid }: { uuid: string; pid: string }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front uuid={uuid} />
      ) : mode === "participate" ? (
        <Participant pid={pid} uuid={uuid} />
      ) : (
        <Observer uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

/** How many are here and linked, buttons to arrange the front's map and to take off it those who've left, and a reset that clears it. */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { view, status, act } = useRoom(seatMap, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const here = view?.nodes.filter((node) => node.present).length ?? 0;
  return (
    <EmceeLayout actions={<Preview pid={pid} uuid={uuid} />} status={status} title="Emcee">
      <main className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-6 overflow-y-auto p-4">
        {view ? (
          <>
            <p className="text-2xl font-semibold tabular-nums" data-testid="emcee-counts">
              {counts(here, view.links)}
            </p>
            <p className="text-sm text-muted-foreground">
              Ask everyone to enter the code of the person in front of them, then of the person
              beside them.
            </p>
            <ArrangeControls
              large
              onArrange={(action) => void act(action)}
              status={status}
              view={view}
            />
            <div className="grid grid-cols-2 gap-2">
              <ConfirmButton
                description="This clears everyone's links and forgets anyone who's left, to start the map again. People keep their codes."
                disabled={status !== "open"}
                label="Reset connections"
                onConfirm={() => void act({ type: "reset" })}
              />
              <ConfirmButton
                description={`${plural(view.inactive, "person has", "people have")} left. This removes them from the front, and keeps their connections in case they rejoin.`}
                disabled={status !== "open" || view.inactive === 0}
                label="Reset participants"
                onConfirm={() => void act({ type: "clear" })}
              />
            </div>
          </>
        ) : (
          <Spinner className="self-center" />
        )}
      </main>
    </EmceeLayout>
  );
}
