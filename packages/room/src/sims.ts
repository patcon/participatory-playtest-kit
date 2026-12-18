import { policyCrowd } from "@workspace/simulator";
import type { ConnectSim, PolicyCrowdOptions, SimCrowd } from "@workspace/simulator";
import { roomSocket } from "./client.ts";
import type { RoomAddress } from "./client.ts";
import { ACT, answerPing } from "./protocol.ts";

/**
 * Sims connect to `feature`'s room for `session` as /participate does: each its own participant,
 * by its sim id, asking for no views.
 */
export function connectSims(
  feature: { name: string },
  session: string,
  target: Pick<RoomAddress, "host" | "protocol"> = {},
): ConnectSim {
  return (id, { onOpen, onClose, onMessage }) => {
    const socket = roomSocket(
      { feature, session, id, ...target },
      { role: "participant", views: "none" },
    );
    let open = false;
    socket.addEventListener("message", (event: MessageEvent) =>
      onMessage?.(event.data, (message) => socket.send(message)),
    );
    socket.addEventListener("open", () => {
      open = true;
      onOpen();
    });
    socket.addEventListener("close", () => {
      if (open) {
        open = false;
        onClose();
      }
    });
    return {
      get open() {
        return open;
      },
      call: async (method, args = []) => {
        await socket.call(method, args);
      },
      send: (message) => socket.send(message),
      close: () => socket.close(),
    };
  };
}

/** A crowd of sims in a room: each one's actions go through the room's `act`, and its pings are answered. */
export function roomCrowd<A>(options: Omit<PolicyCrowdOptions<A>, "send" | "onMessage">): SimCrowd {
  return policyCrowd({
    ...options,
    send: (socket, action) => socket.call(ACT, [action]),
    onMessage: answerPing,
  });
}
