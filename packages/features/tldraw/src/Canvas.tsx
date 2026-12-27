import { useState } from "react";
import { useSync } from "@tldraw/sync";
import type { RemoteTLStoreWithStatus } from "@tldraw/sync";
import { Tldraw, react, unsafe__withoutCapture } from "tldraw";
import type { Editor, TLAssetStore, TLUiOverrides, TldrawOptions } from "tldraw";
import type { Role } from "@workspace/room";
import { useTheme } from "@workspace/ui/components/emcee-layout";
import type { RoomStatus } from "@workspace/ui/components/emcee-layout";
import { canDraw, tldraw } from "./feature.ts";
import { createIdentity } from "./identity.ts";
import type { Identity } from "./identity.ts";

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
  const store = useSync({
    uri: `${location.origin}/agents/${tldraw.name}/${uuid}?role=${role}`,
    assets: NO_ASSETS,
    users: identity.users,
    getUserPresence: canDraw(role) ? undefined : unseen,
  });
  return { store, status: statusOf(store), identity, role };
}

/** Keeps the whole drawing in view as it grows. Returns how to stop. */
function followDrawing(editor: Editor): () => void {
  return react("follow the drawing", () => {
    const bounds = editor.getCurrentPageBounds();
    // Read so a resize fits it again.
    editor.getViewportScreenBounds();
    if (bounds) {
      // Moving the camera reads it, which would run this again.
      unsafe__withoutCapture(() =>
        editor.zoomToBounds(bounds, { targetZoom: 1, animation: { duration: 200 } }),
      );
    }
  });
}

/** The canvas, filling what holds it: with tldraw's tools to draw on, or bare and fitted to the drawing to watch. */
export function Canvas({
  connection: { store, identity, role },
  onEditor,
}: {
  connection: CanvasConnection;
  onEditor?: (editor: Editor) => void;
}) {
  const drawing = canDraw(role);
  return (
    <div className="absolute inset-0">
      <Tldraw
        acceptedImageMimeTypes={NO_FILES}
        acceptedVideoMimeTypes={NO_FILES}
        autoFocus={drawing}
        colorScheme={useTheme()?.theme ?? "light"}
        hideUi={!drawing}
        initialState={drawing ? "draw" : "select"}
        onMount={(editor) => {
          onEditor?.(editor);
          return drawing ? undefined : followDrawing(editor);
        }}
        options={OPTIONS}
        overrides={NO_MEDIA_TOOL}
        store={store}
        user={identity.user}
      />
    </div>
  );
}
