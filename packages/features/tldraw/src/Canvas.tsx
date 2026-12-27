import { useState } from "react";
import { useSync } from "@tldraw/sync";
import type { RemoteTLStoreWithStatus } from "@tldraw/sync";
import { Tldraw, useValue } from "tldraw";
import type { Editor, TLAssetStore, TLUiOverrides, TldrawOptions } from "tldraw";
import type { Role } from "@workspace/room";
import { Button } from "@workspace/ui/components/shadcn/button";
import { useTheme } from "@workspace/ui/components/emcee-layout";
import type { RoomStatus } from "@workspace/ui/components/emcee-layout";
import { canDraw, tldraw } from "./feature.ts";
import { createIdentity } from "./identity.ts";
import type { Identity } from "./identity.ts";
import { createOwnPointer } from "./pointer.ts";
import type { OwnPointer } from "./pointer.ts";
import { createWholeView } from "./view.ts";
import type { WholeView } from "./view.ts";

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
const WATCHING: Partial<TldrawOptions> = { maxPages: 1 };

/** How far people drawing can zoom out and in. A stroke is at most a screen long, so the least zoom limits its size. */
const ZOOM_STEPS = [0.5, 1, 2, 4];
const DRAWING: Partial<TldrawOptions> = { ...WATCHING, camera: { zoomSteps: ZOOM_STEPS } };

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
  return (
    <>
      <div className="tldraw-true-scale absolute inset-0">
        <Tldraw
          acceptedImageMimeTypes={NO_FILES}
          acceptedVideoMimeTypes={NO_FILES}
          autoFocus={drawing}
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
            return pointer.watch(editor);
          }}
          options={drawing ? DRAWING : WATCHING}
          overrides={NO_MEDIA_TOOL}
          store={store}
          user={identity.user}
        />
      </div>
      {!drawing && <ShowAll view={view} />}
    </>
  );
}

function ShowAll({ view }: { view: WholeView }) {
  const following = useValue(view.following);
  return (
    !following && (
      <Button
        className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2 shadow-md"
        onClick={() => view.following.set(true)}
      >
        Show whole drawing
      </Button>
    )
  );
}
