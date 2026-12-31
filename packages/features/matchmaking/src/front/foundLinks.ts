import type { SeenLink } from "@workspace/room-sounds";
import type { Link } from "@workspace/ui/lib/force-layout";
import type { ParticipantSummary } from "../feature.ts";

/** Each group's people who have found each other. A group that has moved on to the activity has, all of it. */
function foundByGroup(
  participants: ReadonlyArray<ParticipantSummary>,
): ReadonlyMap<number, ReadonlyArray<string>> {
  const found = new Map<number, Array<string>>();
  for (const { id, group, status } of participants) {
    if (group !== null && (status === "found" || status === "activity")) {
      found.set(group, [...(found.get(group) ?? []), id]);
    }
  }
  return found;
}

/**
 * A link between every two people in a group who have found each other, which draws them together
 * on the front.
 */
export function foundLinks(participants: ReadonlyArray<ParticipantSummary>): Array<Link> {
  return [...foundByGroup(participants).values()].flatMap((ids) =>
    ids.flatMap((a, i) => ids.slice(i + 1).map((b): Link => [a, b])),
  );
}

/**
 * What the front has a sound for: one link for each person, to those of their group found, once there
 * are any, not one for every two. The first two to find each other link at the same moment, so they
 * have one sound between them.
 */
export function joinings(participants: ReadonlyArray<ParticipantSummary>): Array<SeenLink> {
  return [...foundByGroup(participants)].flatMap(([group, ids]) =>
    ids.length < 2
      ? []
      : ids.map((id) => ({
          key: `${group}|${id}`,
          who: [id, ...ids.filter((other) => other !== id)],
        })),
  );
}
