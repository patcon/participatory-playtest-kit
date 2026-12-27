import { useState } from "react";
import { useSync } from "@tldraw/sync";
import type { RemoteTLStoreWithStatus } from "@tldraw/sync";
import { Tldraw, react, unsafe__withoutCapture } from "tldraw";
import type { Editor, TLAssetStore, TLComponents, TLUiOverrides, TldrawOptions } from "tldraw";
import type { Role } from "@workspace/room";
import { useTheme } from "@workspace/ui/components/emcee-layout";
import type { RoomStatus } from "@workspace/ui/components/emcee-layout";
import { BOARD_CAMERA, keepOnBoard, onBoard } from "./board.ts";
import { BOARD, canDraw, tldraw } from "./feature.ts";
import { createIdentity } from "./identity.ts";
import type { Identity } from "./identity.ts";
import { createOwnPointer } from "./pointer.ts";
import type { OwnPointer } from "./pointer.ts";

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
const DRAWING: Partial<TldrawOptions> = { ...WATCHING, camera: BOARD_CAMERA };

/** The board's edge, under the drawing. */
function BoardEdge() {
  return <div className="absolute top-0 left-0 outline-2 outline-border" style={BOARD} />;
}
const COMPONENTS: TLComponents = { OnTheCanvas: BoardEdge };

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

/** Keeps the whole drawing in view as it grows, but never more than the board. Returns how to stop. */
function followDrawing(editor: Editor): () => void {
  return react("follow the drawing", () => {
    const drawn = editor.getCurrentPageBounds();
    const bounds = drawn && onBoard(drawn);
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
  connection: { store, identity, pointer, role },
  onEditor,
}: {
  connection: CanvasConnection;
  onEditor?: (editor: Editor) => void;
}) {
  const drawing = canDraw(role);
  return (
    <div className="tldraw-true-scale absolute inset-0">
      <Tldraw
        acceptedImageMimeTypes={NO_FILES}
        acceptedVideoMimeTypes={NO_FILES}
        autoFocus={drawing}
        components={COMPONENTS}
        colorScheme={useTheme()?.theme ?? "light"}
        hideUi={!drawing}
        initialState={drawing ? "draw" : "select"}
        onMount={(editor) => {
          onEditor?.(editor);
          if (!drawing) {
            return followDrawing(editor);
          }
          // The middle of the board, where BOARD_CAMERA has its origin.
          editor.setCamera(editor.getCamera(), { reset: true });
          const stops = [keepOnBoard(editor), pointer.watch(editor)];
          return () => stops.forEach((stop) => stop());
        }}
        options={drawing ? DRAWING : WATCHING}
        overrides={NO_MEDIA_TOOL}
        store={store}
        user={identity.user}
      />
    </div>
  );
}
