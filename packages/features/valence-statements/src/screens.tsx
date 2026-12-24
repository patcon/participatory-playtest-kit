import { useParticipantId, useRoom } from "@workspace/room/react";
import { useElementSize } from "@workspace/ui/hooks/use-element-size";
import { EmceeScreen, FrontScreen, PhoneScreen, Roster } from "@workspace/valence/parts";
import type { ValenceSettings } from "@workspace/valence/feature";
import { CaptureBar } from "./emcee/CaptureBar.tsx";
import { ExportResponses } from "./emcee/ExportResponses.tsx";
import { Playlist } from "./emcee/Playlist.tsx";
import { valenceStatements } from "./feature.ts";
import { Flash } from "./front/Flash.tsx";
import { CurrentText } from "./front/CurrentText.tsx";
import { beforeAt } from "./playlist.ts";
import type { Place } from "./playlist.ts";
import { useEditing } from "./hooks/useEditing.ts";
import { withResponses } from "./responses.ts";

/**
 * /front: valence's front, with the current item's text near the top, over whichever display the emcee
 * picks, the countdown to its capture, and a flash as it's taken. The emcee's preview passes
 * `silent` and `unlock`, as valence's does.
 */
export function Front({
  uuid,
  silent,
  unlock,
}: {
  uuid: string;
  silent?: boolean;
  unlock?: () => void;
}) {
  const { status, streams, view, act } = useRoom(valenceStatements, uuid, "front");
  const [textBox, { height }] = useElementSize();
  const text = view?.text ?? null;
  return (
    <FrontScreen
      act={act}
      clearTop={text === null ? 0 : height}
      qrKey={`valence-statements.front-qr.${uuid}`}
      silent={silent}
      status={status}
      streams={streams}
      unlock={unlock}
      view={view?.valence}
    >
      <CurrentText captureMs={view?.captureMs ?? null} ref={textBox} text={text} />
      <Flash captures={status === "open" && view ? view.captures : null} />
    </FrontScreen>
  );
}

/** /participate: this phone as a valence remote, as in valence. `pid` says who it is; this tab's own id by default. */
export function Participate({ uuid, pid }: { uuid: string; pid?: string }) {
  const { status, sample, view } = useRoom(
    valenceStatements,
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

/** The remote, only looking on: not counted, so it joins as the front does. */
function Observer({ uuid, settings }: { uuid: string; settings: ValenceSettings | undefined }) {
  const { status } = useRoom(valenceStatements, uuid, "front");
  return <PhoneScreen onValence={() => {}} readOnly settings={settings} status={status} />;
}

/**
 * The emcee's phone: the playlist over a bar to add and capture them, with valence's
 * preview and tools, its roster as a tool beside them, and one exporting the responses.
 */
export function Emcee({ uuid, previewPid }: { uuid: string; previewPid?: string }) {
  const { status, streams, view, act } = useRoom(valenceStatements, uuid, "emcee");
  const pid = useParticipantId("emcee", previewPid);
  const items = view?.items ?? [];
  const settings = view?.valence.settings;
  const { editing, pick, done } = useEditing(items, act);
  const add = (texts: Array<string>, place: Place) => {
    // Each before the same one, so a list keeps its order and its last line is never on the front.
    const before = beforeAt(items, place);
    for (const text of texts) {
      void act({ type: "add", id: crypto.randomUUID(), text, before });
    }
  };
  return (
    <EmceeScreen
      act={act}
      preview={(unlock) => ({
        front: <Front silent unlock={unlock} uuid={uuid} />,
        observe: <Observer settings={settings} uuid={uuid} />,
        participate: <Participate pid={pid} uuid={uuid} />,
      })}
      status={status}
      streams={streams}
      tools={[
        {
          id: "roster",
          label: "Roster",
          content: <Roster axisLabels={settings?.axisLabels ?? null} streams={streams} />,
        },
        { id: "responses", label: "Responses", content: <ExportResponses items={items} /> },
      ]}
      view={view && { ...view.valence, inputs: withResponses(view.valence.inputs, view.items) }}
    >
      <main className="flex min-h-0 flex-1 flex-col">
        <Playlist editing={editing} items={items} onEdit={act} onPick={pick} streams={streams} />
        <CaptureBar
          act={act}
          canCapture={items.some((item) => item.saved === null)}
          captureMs={view?.captureMs ?? null}
          captures={items.filter((item) => item.saved !== null).length}
          connected={status === "open"}
          editing={editing}
          onAdd={add}
          onEdited={done}
          streams={streams}
        />
      </main>
    </EmceeScreen>
  );
}
