import { ACT, answerPing } from "room";
import { SimCrowd, connectAgent, crowdsByKey, randomDelay } from "simulator";
import type { AgentTarget, ConnectSim } from "simulator";
import { useCrowd } from "simulator/react";
import { counter } from "../../shared/counter.ts";
import type { CounterTypes } from "../../shared/counter.ts";

/** The longest and shortest a sim waits between taps, so the count climbs unevenly, as people's does. */
export const TAP_DELAY_MS = { min: 400, max: 3000 };

const INCREMENT: CounterTypes["actions"]["participant"] = { type: "increment" };

/** Each sim joins as a participant and taps +1 at random until stopped. It only taps while open, so every tap counted reaches the room. */
export function counterCrowd(connect: ConnectSim, random: () => number = Math.random): SimCrowd {
  return new SimCrowd((id, events) => {
    const socket = connect(id, {
      onOpen: events.opened,
      onClose: events.closed,
      onMessage: answerPing,
    });
    let timer: ReturnType<typeof setTimeout>;
    const tapLater = () => {
      timer = setTimeout(
        () => {
          if (socket.open) {
            // close() rejects calls still awaiting a reply; the tap already reached the room.
            socket.call(ACT, [INCREMENT]).catch(() => {});
            events.acted();
          }
          tapLater();
        },
        randomDelay(TAP_DELAY_MS.min, TAP_DELAY_MS.max, random),
      );
    };
    tapLater();
    return {
      dispose: () => {
        clearTimeout(timer);
        socket.close();
      },
    };
  });
}

/** Sims connect to the session's counter as /participate does, each its own participant. */
export function connectCounter(
  uuid: string,
  target: Pick<AgentTarget, "host" | "protocol"> = {},
): ConnectSim {
  return connectAgent({
    agent: counter.name,
    name: uuid,
    query: { role: "participant" },
    ...target,
  });
}

/** This page's sims for each session. They outlive the pane that shows them, until stopped. */
const sessionCrowd = crowdsByKey((uuid) => counterCrowd(connectCounter(uuid)));

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useCounterSims(uuid: string) {
  const crowd = sessionCrowd(uuid);
  const state = useCrowd(crowd);
  return { ...state, start: (size: number) => crowd.start(size), stop: () => crowd.stop() };
}
