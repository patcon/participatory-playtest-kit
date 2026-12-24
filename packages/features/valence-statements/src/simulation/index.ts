import { crowdsByKey } from "@workspace/simulator";
import { useCrowd } from "@workspace/simulator/react";
import type { SimTarget } from "@workspace/room/sims";
import { phoneCrowd } from "@workspace/valence/simulation";
import { ParticipantViewSchema, valenceStatements } from "../feature.ts";
import { ownOpinions } from "./opinions.ts";

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** Sims for session `uuid`'s room, each with its own answer to every item. Each start draws new ones. */
export function opinionCrowd(uuid: string, target: SimTarget = {}) {
  let item: string | null | undefined;
  const policy = () => ownOpinions(newSeed(), () => item);
  let current = policy();
  const crowd = phoneCrowd(uuid, (random, id) => current(random, id), {
    ...target,
    feature: valenceStatements,
    onView: (view) => {
      const parsed = ParticipantViewSchema.safeParse(view);
      item = parsed.success ? parsed.data.item : item;
    },
  });
  return {
    crowd,
    start(size: number) {
      current = policy();
      crowd.start(size);
    },
  };
}

/** This page's sims for each session. They outlive the pane that shows them, until stopped. */
const sessionCrowd = crowdsByKey(
  "valence-statements",
  (uuid) => opinionCrowd(uuid),
  ({ crowd }) => crowd.stop(),
);

/** The session's sims: reading them doesn't own them, so hiding the pane leaves them running. */
export function useOpinionSims(uuid: string) {
  const session = sessionCrowd(uuid);
  const state = useCrowd(session.crowd);
  return {
    ...state,
    start: (size: number) => session.start(size),
    stop: () => session.crowd.stop(),
  };
}
