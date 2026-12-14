import { useMemo, useSyncExternalStore } from "react";
import { connectRoom } from "./client.ts";
import type { RoomConnection, RoomSnapshot } from "./client.ts";
import type { Feature, FeatureTypes, Role } from "./feature.ts";

type Act<T extends FeatureTypes, R extends Role> = RoomConnection<T, R>["act"];

const CONNECTING: RoomSnapshot<never> = { status: "connecting", view: undefined };

/** A room connection that opens when React subscribes and closes when it unsubscribes. */
function lazyRoom<T extends FeatureTypes, R extends Role>(
  feature: Feature<T>,
  session: string,
  role: R,
  pid: string | undefined,
) {
  let room: RoomConnection<T, R> | undefined;
  return {
    subscribe: (listener: () => void) => {
      const open = connectRoom<T, R>({ feature, session, role, pid });
      room = open;
      const unsubscribe = open.subscribe(listener);
      return () => {
        unsubscribe();
        open.close();
        room = undefined;
      };
    },
    getSnapshot: (): RoomSnapshot<T["views"][R]> => room?.getSnapshot() ?? CONNECTING,
    act: ((action) =>
      room ? room.act(action) : Promise.reject(new Error("Not connected."))) satisfies Act<T, R>,
  };
}

/**
 * This screen's view of the session's room, and its way to act. Connects while mounted, again
 * when the session, role or pid changes.
 */
export function useRoom<T extends FeatureTypes, R extends Role>(
  feature: Feature<T>,
  session: string,
  role: R,
  pid?: string,
): RoomSnapshot<T["views"][R]> & { act: Act<T, R> } {
  const room = useMemo(() => lazyRoom(feature, session, role, pid), [feature, session, role, pid]);
  const snapshot = useSyncExternalStore(room.subscribe, room.getSnapshot);
  return { ...snapshot, act: room.act };
}
