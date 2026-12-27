import { useState } from "react";
import type { ReactNode } from "react";
import type { RoomStatus } from "@workspace/room/client";
import { EmceeLayout } from "@workspace/ui/components/emcee-layout";
import { PreviewSheet } from "@workspace/ui/components/preview-sheet";
import type { PreviewMode } from "@workspace/ui/components/preview-sheet";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import type { EmceeTool } from "@workspace/ui/components/tool-drawer";
import type { EmceeAction, EmceeView, ValenceSettings } from "../feature.ts";
import type { Streams } from "../hooks/usePhones.ts";
import { useRoomAudio } from "../hooks/useRoomAudio.ts";
import { AudioTool } from "./AudioTool.tsx";
import { FrontTool } from "./FrontTool.tsx";
import { PhoneSettings } from "./PhoneSettings.tsx";

/**
 * The emcee's look at a phone's remote, or at the front screen. It opens observing; participating,
 * the emcee takes part as their own participant, never as the person.
 */
function Preview({ screens }: { screens: Record<PreviewMode, ReactNode> }) {
  const [mode, setMode] = useState<PreviewMode>("observe");
  return (
    <PreviewSheet mode={mode} onModeChange={setMode}>
      {screens[mode]}
    </PreviewSheet>
  );
}

/**
 * The emcee's phone around its page, `children`: a preview of the remote and the front, a Phones
 * tool setting the detection and axis labels for every phone, a Front tool picking what the front
 * shows and exporting the groups, an Audio tool playing the room's mood on the front or here, then
 * any `tools` of the caller's. Played here, it plays from this page, so closing the drawer or
 * opening another tool doesn't stop it. Its caller connects it to a room.
 */
export function EmceeScreen({
  status,
  streams,
  view,
  act,
  preview,
  phoneSettings,
  tools = [],
  children,
}: {
  status: RoomStatus;
  streams: Streams;
  /** Undefined until the room's first view. */
  view: EmceeView | undefined;
  act: (action: EmceeAction) => Promise<void>;
  /** What the preview shows in each mode. `unlock` starts the emcee's own audio, from a tap on the front's sound toggle. */
  preview: (unlock: () => void) => Record<PreviewMode, ReactNode>;
  /** Which settings the Phones tool offers, for a caller whose phones don't use them all; every one by default. */
  phoneSettings?: ReadonlyArray<keyof ValenceSettings>;
  tools?: ReadonlyArray<EmceeTool>;
  children: ReactNode;
}) {
  const { running, unlock } = useRoomAudio(streams, view?.audio, "emcee");
  return (
    <EmceeLayout
      title="Emcee"
      actions={<Preview screens={preview(unlock)} />}
      status={status}
      tools={[
        {
          id: "phones",
          label: "Phones",
          content: view ? (
            <PhoneSettings
              offered={phoneSettings}
              onChange={(settings) => void act({ type: "configure", settings })}
              settings={view.settings}
            />
          ) : (
            <Spinner />
          ),
        },
        {
          id: "front",
          label: "Front",
          content: view ? (
            <FrontTool act={(action) => void act(action)} streams={streams} view={view} />
          ) : (
            <Spinner />
          ),
        },
        {
          id: "audio",
          label: "Audio",
          content: view ? (
            <AudioTool
              audio={view.audio}
              onChange={(audio) => void act({ type: "audio", audio })}
              sound={{ running, unlock }}
            />
          ) : (
            <Spinner />
          ),
        },
        ...tools,
      ]}
    >
      {children}
    </EmceeLayout>
  );
}
