import { SimCrowd, connectAgent, randomDelay } from "simulator";
import type { AgentTarget, ConnectSim } from "simulator";
import { useSimCrowd } from "simulator/react";
import { COUNTER_AGENT, PARTICIPANT_QUERY, answerPing } from "../../shared/counter.ts";

/** The longest and shortest a sim waits between taps, so the count climbs unevenly, as people's does. */
export const TAP_DELAY_MS = { min: 400, max: 3000 };

/** Each sim joins as a participant and taps +1 at random until stopped. It only taps while open, so every tap counted reaches the agent. */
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
            // close() rejects calls still awaiting a reply; the tap already reached the agent.
            socket.call("increment").catch(() => {});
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

/** Sims connect to the session's counter as /participate does. */
export function connectCounter(
  uuid: string,
  target: Pick<AgentTarget, "host" | "protocol"> = {},
): ConnectSim {
  return connectAgent({ agent: COUNTER_AGENT, name: uuid, query: PARTICIPANT_QUERY, ...target });
}

/** The session's sims, for as long as the calling component is mounted. */
export function useCounterSims(uuid: string) {
  const { crowd, state } = useSimCrowd(() => counterCrowd(connectCounter(uuid)));
  return { ...state, start: (size: number) => crowd.start(size), stop: () => crowd.stop() };
}
