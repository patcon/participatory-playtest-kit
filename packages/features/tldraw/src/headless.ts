import { TLSyncClient } from "@tldraw/sync-core";
import type {
  TLPersistentClientSocket,
  TLPresenceMode,
  TLSocketStatusChangeEvent,
} from "@tldraw/sync-core";
import {
  InstancePresenceRecordType,
  PageRecordType,
  TAB_ID,
  atom,
  b64Vecs,
  createShapeId,
  createTLStore,
  createUserId,
  getIndexAbove,
} from "tldraw";
import type { TLInstancePresence, TLRecord, TLShape, TLStore } from "tldraw";
import type { Role } from "@workspace/room";
import { tldraw } from "./feature.ts";
import { colorOf } from "./identity.ts";

/** A pen stroke so far: `points` from its start, `{ x, y }` in page units. */
export interface Stroke {
  id: string;
  x: number;
  y: number;
  points: Array<{ x: number; y: number }>;
  color: "black" | "blue" | "green" | "orange" | "red" | "violet";
  done: boolean;
}

export interface CanvasTarget {
  session: string;
  role: Role;
  /** The page's own host by default. */
  host?: string;
  protocol?: "ws" | "wss";
}

export interface CanvasEvents {
  onOpen?: () => void;
  onClose?: () => void;
}

/** A canvas with no screen, such as a sim's. */
export interface HeadlessCanvas {
  readonly open: boolean;
  shapes: () => Array<TLShape>;
  /** Puts `stroke` on the canvas, over what was there of it, with the cursor at its end. */
  draw: (stroke: Stroke) => void;
  close: () => void;
}

const PAGE = PageRecordType.createId("page");

/** tldraw's client socket over a plain WebSocket. It doesn't reconnect: once closed, it's done. */
function clientSocket(url: string): TLPersistentClientSocket {
  const ws = new WebSocket(url);
  const statusListeners = new Set<(event: TLSocketStatusChangeEvent) => void>();
  const socket: TLPersistentClientSocket = {
    connectionStatus: "offline",
    sendMessage: (message) => ws.send(JSON.stringify(message)),
    onReceiveMessage: (listener) => {
      const receive = (event: MessageEvent<string>) => {
        // The room is tldraw's own server, so its frames are what tldraw's client expects.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        listener(JSON.parse(event.data) as object);
      };
      ws.addEventListener("message", receive);
      return () => ws.removeEventListener("message", receive);
    },
    onStatusChange: (listener) => {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    restart: () => ws.close(),
    close: () => ws.close(),
  };
  const set = (status: "online" | "offline") => {
    socket.connectionStatus = status;
    for (const listener of statusListeners) {
      listener({ status });
    }
  };
  ws.addEventListener("open", () => set("online"));
  ws.addEventListener("close", () => set("offline"));
  return socket;
}

function shapesIn(store: TLStore): Array<TLShape> {
  return store.allRecords().filter((record) => record.typeName === "shape");
}

/** `stroke` as tldraw's own draw shape, above everything already there unless it has its place. */
function drawShape(store: TLStore, stroke: Stroke): TLShape {
  const id = createShapeId(stroke.id);
  const top = shapesIn(store)
    .map((shape) => shape.index)
    .toSorted()
    .at(-1);
  return {
    id,
    typeName: "shape",
    type: "draw",
    parentId: PAGE,
    index: store.get(id)?.index ?? getIndexAbove(top),
    x: stroke.x,
    y: stroke.y,
    rotation: 0,
    isLocked: false,
    opacity: 1,
    meta: {},
    props: {
      color: stroke.color,
      fill: "none",
      dash: "draw",
      size: "m",
      segments: [{ type: "free", path: b64Vecs.encodePoints(stroke.points, 2), dim: 2 }],
      isComplete: stroke.done,
      isClosed: false,
      isPen: false,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
    },
  };
}

/** Joins the session's canvas as `pid` with no screen, through tldraw's own sync client. */
export function joinCanvas(
  pid: string,
  name: string,
  { session, role, host = location.host, protocol }: CanvasTarget,
  { onOpen, onClose }: CanvasEvents = {},
): HeadlessCanvas {
  const store = createTLStore();
  const scheme = protocol ?? (location.protocol === "https:" ? "wss" : "ws");
  const query = new URLSearchParams({ role, storeId: store.id, sessionId: TAB_ID });
  const socket = clientSocket(`${scheme}://${host}/agents/${tldraw.name}/${session}?${query}`);
  const presence = atom<TLInstancePresence | null>("headless presence", null);
  let open = false;
  socket.onStatusChange(({ status }) => {
    if (status !== "online" && open) {
      open = false;
      onClose?.();
    }
  });
  const client = new TLSyncClient<TLRecord, TLStore>({
    store,
    socket,
    presence,
    // Unset, tldraw's client sends no presence, though its docs say this is the default.
    presenceMode: atom<TLPresenceMode>("headless presence mode", "full"),
    onLoad: () => {
      open = true;
      onOpen?.();
    },
    onSyncError: (reason) => {
      console.error(`${tldraw.name}: ${pid} can't sync`, reason);
      socket.close();
    },
  });
  return {
    get open() {
      return open;
    },
    shapes: () => shapesIn(store),
    draw: (stroke) => {
      store.put([drawShape(store, stroke)]);
      const tip = stroke.points.at(-1) ?? { x: 0, y: 0 };
      presence.set(
        InstancePresenceRecordType.create({
          id: InstancePresenceRecordType.createId(store.id),
          userId: createUserId(pid),
          userName: name,
          color: colorOf(pid),
          currentPageId: PAGE,
          cursor: { x: stroke.x + tip.x, y: stroke.y + tip.y, type: "default", rotation: 0 },
          lastActivityTimestamp: Date.now(),
        }),
      );
    },
    close: () => {
      client.close();
      socket.close();
    },
  };
}
