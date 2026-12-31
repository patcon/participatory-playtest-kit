import { useState } from "react";
import {
  CircleDotIcon,
  DeleteIcon,
  LocateFixedIcon,
  Volume2Icon,
  WaypointsIcon,
  XIcon,
} from "lucide-react";
import { useParticipantId, useRoom, useStream } from "@workspace/room/react";
import type { RoomStatus } from "@workspace/room/client";
import { SoundButton, SoundFields, useRoomSounds, useSoundSwitch } from "@workspace/room-sounds";
import { Button } from "@workspace/ui/components/shadcn/button";
import { EmceeLayout, PhoneHeader } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PokeButton } from "@workspace/ui/components/poke-button";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { Stepper } from "@workspace/ui/components/stepper";
import { unlockAudio } from "@workspace/ui/lib/audio";
import { ArrangeControls } from "./ArrangeControls.tsx";
import { MappingControls } from "./emcee/MappingControls.tsx";
import { ScrubControls, ScrubSettings } from "./emcee/ScrubControls.tsx";
import { linkKey, seatMap } from "./feature.ts";
import type {
  EmceeAction,
  EmceeView,
  FrontView,
  Link,
  Outcome,
  ParticipantView,
  Scrub,
  Step,
} from "./feature.ts";
import { ForceGraph } from "./front/ForceGraph.tsx";
import { useFeedback } from "./hooks/effects/useFeedback.ts";
import { useScrubPointer } from "./hooks/effects/useScrubPointer.ts";
import { ScrubScreen, UnlitScreen } from "./participant/ScrubScreen.tsx";
import { plural } from "./plural.ts";

const STEPS: Record<Step, string> = { mapping: "Mapping", scrubbing: "Scrubbing" };

function counts(people: number, links: ReadonlyArray<Link>): string {
  return `${plural(people, "person", "people")} · ${plural(links.length, "link", "links")}`;
}

/** Under the map: how many are here and how linked, and while scrubbing, the circle's colour. */
function MapSummary({ view }: { view: FrontView | undefined }) {
  return (
    <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 text-sm text-muted-foreground tabular-nums">
      {view?.scrub && (
        <span
          aria-label="Scrubbing colour"
          className="size-5 rounded-full border-2 border-foreground"
          data-testid="scrub-colour"
          role="img"
          style={{ backgroundColor: view.scrub.colour.hex }}
        />
      )}
      <p data-testid="map-counts">
        {counts(view?.nodes.filter((node) => node.present).length ?? 0, view?.links ?? [])}
      </p>
    </div>
  );
}

/**
 * The room's map forming as people enter their neighbours' codes, with how many and how linked, and
 * buttons to spread it out and turn it to match the room. Whoever is poking is lit up. While scrubbing,
 * a mouse or a finger over it has a circle that lights up those under it, here and on their phones.
 * Someone arriving or leaving, and each new link, has the sound the emcee chose, once a press has let the
 * page play it. `quiet`, for a preview, has none.
 */
export function Front({ uuid, quiet = false }: { uuid: string; quiet?: boolean }) {
  const { id, view, status, act, sample, streams } = useRoom(seatMap, uuid, "front");
  const pokes = useStream(streams, "poke");
  const shared = useStream(streams, "pointer");
  const scrubbing = view?.scrub !== undefined;
  const sound = useSoundSwitch();
  useRoomSounds(
    view && {
      seen: {
        people: view.nodes.flatMap((node) => (node.present ? [node.id] : [])),
        links: view.links.map((link) => ({ key: linkKey(link), who: link })),
      },
      choices: view.sounds,
      on: sound.on && !quiet,
    },
  );
  const { pointer, handlers } = useScrubPointer(scrubbing, (next) => sample("pointer", next));
  // This screen's own is drawn from here, at once, rather than as it comes back from the room.
  const others = new Map([...shared].filter(([from]) => from !== id));
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout
        controls={
          <>
            {!quiet && <SoundButton {...sound} />}
            {!scrubbing && (
              <ArrangeControls
                onArrange={(action) => void act(action)}
                status={status}
                view={view}
              />
            )}
          </>
        }
        status={status}
        storageKey={`seat-map.front-qr.${uuid}`}
      >
        <div
          className={`absolute inset-0 overflow-hidden ${scrubbing ? "touch-none select-none" : ""}`}
          data-testid="stage"
          {...handlers}
        >
          {/* Absent until the first view, so links already made don't flash as new. */}
          {view && (
            <ForceGraph
              {...view}
              onFace={(corners) => void act({ type: "face", corners })}
              others={others}
              own={pointer}
              pokes={pokes}
            />
          )}
          <MapSummary view={view} />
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
    // A tap here lets this phone play a sound later, when it has nothing to tap.
    unlockAudio();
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
  const { view, status, act, sample, streams } = useRoom(seatMap, uuid, "participant", pid);
  if (view?.scrubbing) {
    return <ScrubScreen scrubbing={view.scrubbing} status={status} streams={streams} />;
  }
  return (
    <ParticipantScreen
      onEnter={(code) => void act({ type: "enter", code })}
      onPoke={(poking) => {
        unlockAudio();
        sample("poke", poking);
      }}
      status={status}
      view={view}
    />
  );
}

/** A phone's screen that only looks on: it joins as the front does, so it has no code and can't link. */
function Observer({ uuid }: { uuid: string }) {
  const { view, status } = useRoom(seatMap, uuid, "front");
  return view?.scrub ? (
    <UnlitScreen status={status} />
  ) : (
    <ParticipantScreen status={status} view={undefined} />
  );
}

/**
 * The emcee's look at a phone's screen, or at the front screen. Until they pick one, it's the front
 * while scrubbing, to scrub on, and else observing; participating, the emcee takes part as their own
 * participant, never as the person.
 */
function Preview({ uuid, pid, scrubbing }: { uuid: string; pid: string; scrubbing: boolean }) {
  const [picked, setMode] = useState<PreviewMode>();
  const mode = picked ?? (scrubbing ? "front" : "observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {mode === "front" ? (
        <Front quiet uuid={uuid} />
      ) : mode === "participate" ? (
        <Participant pid={pid} uuid={uuid} />
      ) : (
        <Observer uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

/** The step the room is in, how many are here and linked, and that step's main controls. */
function CurrentStep({
  view,
  status,
  act,
  setScrub,
}: {
  view: EmceeView;
  status: RoomStatus;
  act: (action: EmceeAction) => void;
  setScrub: (scrub: Scrub) => void;
}) {
  const scrubbing = view.step === "scrubbing";
  const needsSpread = !scrubbing && view.corners === undefined;
  return (
    <>
      <Stepper
        onGo={(step) => act({ type: "step", step })}
        steps={[
          { value: "mapping", label: STEPS.mapping },
          { value: "scrubbing", label: STEPS.scrubbing, disabled: needsSpread },
        ]}
        value={view.step}
      />
      {needsSpread && (
        <p className="text-sm text-muted-foreground">
          Spread the map out first, then you can go on to scrubbing.
        </p>
      )}
      <p className="text-2xl font-semibold tabular-nums" data-testid="emcee-counts">
        {counts(view.nodes.filter((node) => node.present).length, view.links)}
      </p>
      <p className="text-sm text-muted-foreground">
        {scrubbing
          ? "Sweep over the front’s map, with a mouse or a finger, to light up the phones under the circle. Preview has the front too."
          : "Ask everyone to enter the code of the person in front of them, then of the person beside them."}
      </p>
      {scrubbing ? (
        <ScrubControls onChange={setScrub} scrub={view.scrub} />
      ) : (
        <MappingControls act={act} status={status} view={view} />
      )}
    </>
  );
}

/** The emcee's page: the current step and its main controls, with every control of both steps in the tools drawer. */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { view, status, act } = useRoom(seatMap, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const send = (action: EmceeAction) => void act(action);
  const setScrub = (scrub: Scrub) => send({ type: "scrub", scrub });
  const scrubbing = view?.step === "scrubbing";
  return (
    <EmceeLayout
      actions={<Preview pid={pid} scrubbing={scrubbing} uuid={uuid} />}
      status={status}
      title="Emcee"
      tools={[
        {
          id: "mapping",
          label: STEPS.mapping,
          icon: <WaypointsIcon />,
          content: view ? <MappingControls act={send} status={status} view={view} /> : <Spinner />,
        },
        {
          id: "scrubbing",
          label: STEPS.scrubbing,
          icon: <CircleDotIcon />,
          content: view ? <ScrubSettings onChange={setScrub} scrub={view.scrub} /> : <Spinner />,
        },
        {
          id: "audio",
          label: "Audio",
          icon: <Volume2Icon />,
          content: view ? (
            <SoundFields
              onChange={(sounds) => send({ type: "sounds", sounds })}
              sounds={view.sounds}
            />
          ) : (
            <Spinner />
          ),
        },
      ]}
    >
      <main className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-6 overflow-y-auto p-4">
        {view ? (
          <CurrentStep act={send} setScrub={setScrub} status={status} view={view} />
        ) : (
          <Spinner className="self-center" />
        )}
      </main>
    </EmceeLayout>
  );
}
