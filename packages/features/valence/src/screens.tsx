import { useParticipantId, useRoom } from "@workspace/room/react";
import { EmceeScreen } from "./emcee/EmceeScreen.tsx";
import { Roster } from "./emcee/Roster.tsx";
import { valence } from "./feature.ts";
import type { ValenceSettings } from "./feature.ts";
import { FrontScreen } from "./front/FrontScreen.tsx";
import { PhoneScreen } from "./remote/PhoneScreen.tsx";

/** /front: the room's shared screen (`FrontScreen`). The emcee's preview passes `silent` and `unlock`. */
export function Front({
  uuid,
  silent,
  unlock,
}: {
  uuid: string;
  silent?: boolean;
  unlock?: () => void;
}) {
  const room = useRoom(valence, uuid, "front");
  return (
    <FrontScreen
      act={room.act}
      qrKey={`valence.front-qr.${uuid}`}
      silent={silent}
      status={room.status}
      streams={room.streams}
      unlock={unlock}
      view={room.view}
    />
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
    <PhoneScreen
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
  return <PhoneScreen onValence={() => {}} readOnly settings={settings} status={status} />;
}

/**
 * The emcee's phone (`EmceeScreen`): who's here, the room's mean and every phone's valence and
 * group, with its preview and tools.
 */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { status, streams, view, act } = useRoom(valence, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  return (
    <EmceeScreen
      act={act}
      preview={(unlock) => ({
        front: <Front silent unlock={unlock} uuid={uuid} />,
        observe: <Observer settings={view?.settings} uuid={uuid} />,
        participate: <Participate pid={pid} uuid={uuid} />,
      })}
      status={status}
      streams={streams}
      view={view}
    >
      <main className="flex min-h-0 flex-1 flex-col p-4">
        <Roster axisLabels={view?.settings.axisLabels ?? null} streams={streams} />
      </main>
    </EmceeScreen>
  );
}
