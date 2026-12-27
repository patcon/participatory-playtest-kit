import { policyCrowd } from "@workspace/simulator";
import type { ConnectSim, PolicyCrowdOptions, SimCrowd } from "@workspace/simulator";
import { roomSocket } from "./client.ts";
import type { RoomAddress } from "./client.ts";
import { ACT, answerPing, sampleFrame } from "./protocol.ts";

/** Where sims connect: the page's own host by default. */
export type SimTarget = Pick<RoomAddress, "host" | "protocol">;

/**
 * Sims connect to `feature`'s room for `session` as /participate does: each its own participant,
 * by its sim id, asking for no views unless `views` is set, when each gets its participant view
 * as /participate does. They never ask for streams: a tab of sims would get every batch once each.
 */
export function connectSims(
  feature: { name: string },
  session: string,
  { views = false, ...target }: SimTarget & { views?: boolean } = {},
): ConnectSim {
  return (id, { onOpen, onClose, onMessage }) => {
    const socket = roomSocket(
      { feature, session, id, ...target },
      { role: "participant", streams: "none", ...(!views && { views: "none" }) },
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

/**
 * A crowd of sims in a room whose policy says samples rather than actions: all a sim's samples in
 * one tick go up as one `room.sample` frame, as a participant's `samples` sends them, the last on
 * each channel, and its pings are answered. Every frame also goes to `onMessage`, such as the views
 * of sims that asked for them.
 */
export function streamCrowd<S extends { channel: string; value: unknown }>({
  onMessage,
  policy,
  ...options
}: Omit<PolicyCrowdOptions<S>, "send">): SimCrowd {
  return policyCrowd<ReadonlyArray<S>>({
    ...options,
    policy: (random, id) => {
      const sim = policy(random, id);
      return {
        ...sim,
        act: (tMs, crowdMs) => {
          const samples = sim.act(tMs, crowdMs);
          return samples.length > 0 ? [samples] : [];
        },
      };
    },
    send: async (socket, samples) =>
      socket.send(
        sampleFrame(Object.fromEntries(samples.map(({ channel, value }) => [channel, value]))),
      ),
    onMessage: (data, reply) => {
      answerPing(data, reply);
      onMessage?.(data, reply);
    },
  });
}
