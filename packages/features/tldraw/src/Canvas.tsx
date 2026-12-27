import { useState } from "react";
import { useSync } from "@tldraw/sync";
import type { RemoteTLStoreWithStatus } from "@tldraw/sync";
import { Tldraw, tlenv, useValue } from "tldraw";
import type { Editor, TLAssetStore, TLUiOverrides, TldrawOptions } from "tldraw";
import type { Role } from "@workspace/room";
import { Button } from "@workspace/ui/components/shadcn/button";
import { useTheme } from "@workspace/ui/components/emcee-layout";
import type { RoomStatus } from "@workspace/ui/components/emcee-layout";
import { canDraw, tldraw } from "./feature.ts";
import { createIdentity } from "./identity.ts";
import type { Identity } from "./identity.ts";
import { MINIMAL, MINIMAL_TOOLS, keepToMinimalTools } from "./minimal.tsx";
import { createOwnPointer } from "./pointer.ts";
import type { OwnPointer } from "./pointer.ts";
import { isOn } from "./settings.ts";
import { createWholeView } from "./view.ts";
import type { WholeView } from "./view.ts";
import { keepZoomLimit } from "./zoom.ts";

/** No uploads: images and videos would need somewhere to keep their files. */
const NO_ASSETS: TLAssetStore = {
  upload: () => Promise.reject(new Error("This canvas doesn't take files.")),
};
const NO_FILES: Array<string> = [];
const NO_MEDIA_TOOL: TLUiOverrides = {
  tools: (_editor, { asset: _asset, ...tools }) => tools,
  actions: (_editor, { "insert-media": _media, ...actions }) => actions,
};

/** One page, so no one can draw on another where the rest don't see it. */
const OPTIONS: Partial<TldrawOptions> = { maxPages: 1 };

const unseen = () => null;

export interface CanvasConnection {
  store: RemoteTLStoreWithStatus;
  status: RoomStatus;
  identity: Identity;
  pointer: OwnPointer;
  role: Role;
}

function statusOf(store: RemoteTLStoreWithStatus): RoomStatus {
  if (store.status === "loading") {
    return "connecting";
  }
  return store.status === "synced-remote" && store.connectionStatus === "online"
    ? "open"
    : "closed";
}

/** This screen's connection to the session's canvas. A role that can't draw isn't seen by the others. */
export function useCanvas(uuid: string, role: Role, pid: string): CanvasConnection {
  const [identity] = useState(() => createIdentity(pid));
  const [pointer] = useState(createOwnPointer);
  const store = useSync({
    uri: `${location.origin}/agents/${tldraw.name}/${uuid}?role=${role}`,
    assets: NO_ASSETS,
    users: identity.users,
    getUserPresence: canDraw(role) ? pointer.presence : unseen,
  });
  return { store, status: statusOf(store), identity, pointer, role };
}

/** The canvas, filling what holds it: with tldraw's tools to draw on, or bare and fitted to the drawing to watch, with a button to fit it again once it's zoomed or moved. */
export function Canvas({
  connection: { store, identity, pointer, role },
  onEditor,
}: {
  connection: CanvasConnection;
  onEditor?: (editor: Editor) => void;
}) {
  const drawing = canDraw(role);
  const [view] = useState(createWholeView);
  const minimal = useValue(
    "minimal tools",
    () => role === "participant" && store.store !== undefined && isOn(store.store, "minimalTools"),
    [role, store],
  );
  return (
    // Isolated, so tldraw's own z-indexes, in the hundreds, stay under dialogs such as the QR code's.
    <div className="group/canvas absolute inset-0 isolate">
      <div className="tldraw-true-scale absolute inset-0">
        <Tldraw
          acceptedImageMimeTypes={NO_FILES}
          acceptedVideoMimeTypes={NO_FILES}
          autoFocus={drawing}
          components={minimal ? MINIMAL : undefined}
          colorScheme={useTheme()?.theme ?? "light"}
          hideUi={!drawing}
          initialState={drawing ? "draw" : "hand"}
          onMount={(editor) => {
            onEditor?.(editor);
            if (!drawing) {
              // tldraw only scrolls and zooms while focused. The keyboard stays where it is.
              editor.focus({ focusContainer: false });
              return view.watch(editor);
            }
            // Everyone starts in the same place.
            editor.centerOnPoint({ x: 0, y: 0 });
            const stops = [
              pointer.watch(editor),
              keepZoomLimit(editor),
              ...(role === "participant" ? [keepToMinimalTools(editor)] : []),
            ];
            return () => {
              for (const stop of stops) {
                stop();
              }
            };
          }}
          options={OPTIONS}
          overrides={minimal ? MINIMAL_TOOLS : NO_MEDIA_TOOL}
          store={store}
          user={identity.user}
        />
      </div>
      {!drawing && <ViewControls view={view} />}
      <NoLicence />
    </div>
  );
}

/**
 * Why the canvas is gone, once tldraw takes it away: on a public site with no licence key, that's
 * after 5 seconds, leaving only a hidden element, whose test id this looks for.
 */
function NoLicence() {
  return (
    <div className="absolute inset-0 z-30 hidden flex-col items-center justify-center gap-2 bg-background p-6 text-center group-has-[[data-testid=tl-license-expired]]/canvas:flex">
      <p className="font-medium">The canvas is unavailable for now</p>
      <p className="max-w-sm text-sm text-balance text-muted-foreground">
        It&rsquo;s drawn with tldraw, which needs a licence key on public sites. We&rsquo;ve
        requested one, and the request is in process.
      </p>
    </div>
  );
}

/** Over a watched canvas: how to zoom, while a mouse is on it, and the way back to the whole drawing. */
function ViewControls({ view }: { view: WholeView }) {
  const following = useValue(view.following);
  return (
    <>
      <p className="pointer-events-none absolute inset-x-0 bottom-4 z-20 text-center text-sm text-muted-foreground opacity-0 transition-opacity group-hover/canvas:opacity-100">
        {tlenv.isDarwin ? "⌘" : "Ctrl"} + drag to zoom
      </p>
      {!following && (
        <Button
          className="absolute bottom-12 left-1/2 z-20 -translate-x-1/2 shadow-md"
          onClick={() => view.following.set(true)}
        >
          Show whole drawing
        </Button>
      )}
    </>
  );
}
