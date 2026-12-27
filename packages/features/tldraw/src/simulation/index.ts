import { crowdsByKey, policyCrowd } from "@workspace/simulator";
import type { PolicyCrowdOptions, SimCrowd, SimSocket } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import { joinCanvas } from "../headless.ts";
import type { CanvasTarget, HeadlessCanvas, Stroke } from "../headless.ts";
import { scribbler } from "./scribbler.ts";

/** Sims on one session's canvas, each joined as a participant and following `scribbler`. */
export function scribbleCrowd({
  seed,
  ...target
}: Omit<CanvasTarget, "role"> & Pick<PolicyCrowdOptions<Stroke>, "seed">): SimCrowd {
  const canvases = new WeakMap<SimSocket, HeadlessCanvas>();
  return policyCrowd<Stroke>({
    seed,
    policy: scribbler,
    connect: (id, events) => {
      const name = `🤖 ${id.replace(/^sim-/, "").slice(0, 4)}`;
      const canvas = joinCanvas(id, name, { ...target, role: "participant" }, events);
      const socket: SimSocket = {
        get open() {
          return canvas.open;
        },
        call: () => Promise.reject(new Error("The canvas has no calls.")),
        send: () => {},
        close: canvas.close,
      };
      canvases.set(socket, canvas);
      return socket;
    },
    send: async (socket, stroke) => canvases.get(socket)?.draw(stroke),
  });
}

/** This page's sims for each session. They outlive the pane that shows them, until stopped. */
const sessionCrowd = crowdsByKey(
  "tldraw",
  (session) => scribbleCrowd({ session }),
  (crowd) => crowd.stop(),
);

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useScribblers(uuid: string) {
  const crowd = sessionCrowd(uuid);
  const state = useCrowd(crowd);
  return { ...state, start: (size: number) => crowd.start(size), stop: () => crowd.stop() };
}
