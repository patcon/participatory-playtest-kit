import { useState } from "react";
import { useParticipantId, useRoom } from "@workspace/room/react";
import { SoundButton, SoundFields, useRoomSounds, useSoundSwitch } from "@workspace/room-sounds";
import { EmceeLayout } from "@workspace/ui/components/emcee-layout";
import { FrontLayout } from "@workspace/ui/components/front-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import { Configuration } from "./emcee/Configuration.tsx";
import { EmceePane } from "./emcee/EmceePane.tsx";
import { FrontPanel } from "./emcee/FrontPanel.tsx";
import { matchmaking } from "./feature.ts";
import type { EmceeAction } from "./feature.ts";
import { DataLegend } from "@workspace/ui/components/data-legend";
import { frontColours } from "./front/frontColours.ts";
import { FoundField } from "./front/FoundField.tsx";
import { joinings } from "./front/foundLinks.ts";
import { ObserverPhone, PhoneFlow } from "./participant/PhoneFlow.tsx";

/**
 * The room for everyone to see: a dot per person, the dots of a group drawn together as its people
 * find each other, coloured by a data column if the emcee picked one, with its legend in the bottom right corner, clear of the QR code's bottom left.
 * Someone arriving, leaving or joining their group has the sound the emcee chose, once a press has let the
 * page play it. `quiet`, for a preview, has none.
 */
export function Front({ uuid, quiet = false }: { uuid: string; quiet?: boolean }) {
  const { view, status } = useRoom(matchmaking, uuid, "front");
  const colours = view && frontColours(view);
  const sound = useSoundSwitch();
  useRoomSounds(
    view && {
      seen: {
        people: view.participants.map(({ id }) => id),
        links: joinings(view.participants),
      },
      choices: view.sounds,
      on: sound.on && !quiet,
    },
  );
  return (
    <div className="grid min-h-64 place-self-stretch">
      <FrontLayout
        controls={!quiet && <SoundButton {...sound} />}
        status={status}
        storageKey={`matchmaking.front-qr.${uuid}`}
      >
        <div className="absolute inset-0 overflow-hidden">
          {/* Absent until the first view, so the people already here appear in place rather than fly in. */}
          {view && <FoundField fills={colours?.fills} participants={view.participants} />}
        </div>
        {colours && (
          <div className="pointer-events-none absolute right-2 bottom-2 rounded-lg bg-background/80 px-2 py-1.5 backdrop-blur-sm">
            <DataLegend colours={colours} />
          </div>
        )}
      </FrontLayout>
    </div>
  );
}

/** /participate. `pid` says who it is, such as the demo's person; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  return <Participant pid={useParticipantId("participate", pid)} uuid={uuid} />;
}

function Participant({ uuid, pid }: { uuid: string; pid: string }) {
  const { view, status, act } = useRoom(matchmaking, uuid, "participant", pid);
  const ready = () => act({ type: "ready" });
  const found = (next: boolean) => void act({ type: "found", found: next });
  return <PhoneFlow found={found} ready={ready} status={status} view={view} />;
}

/** A phone's screen that only looks on: it joins as the front does, so it's in no group and can't act. */
function Observer({ uuid }: { uuid: string }) {
  const { view, status } = useRoom(matchmaking, uuid, "front");
  return <ObserverPhone snapshot={view} status={status} />;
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
        <Front quiet uuid={uuid} />
      ) : mode === "participate" ? (
        <Participant pid={pid} uuid={uuid} />
      ) : (
        <Observer uuid={uuid} />
      )}
    </PreviewSheet>
  );
}

export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { view, status, act } = useRoom(matchmaking, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const send = (action: EmceeAction) => void act(action);
  return (
    <EmceeLayout
      actions={<Preview pid={pid} uuid={uuid} />}
      status={status}
      title="Emcee"
      tools={[
        {
          id: "configuration",
          label: "Configuration",
          content: view ? <Configuration act={send} snapshot={view} /> : <Spinner />,
        },
        {
          id: "front",
          label: "Front",
          content: view ? <FrontPanel act={send} snapshot={view} /> : <Spinner />,
        },
        {
          id: "audio",
          label: "Audio",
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
      <main className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col overflow-y-auto p-4">
        {view ? <EmceePane act={send} snapshot={view} /> : <Spinner className="self-center" />}
      </main>
    </EmceeLayout>
  );
}
