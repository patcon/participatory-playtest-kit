import type { Link } from "@workspace/ui/lib/force-layout";
import type { ParticipantSummary } from "../feature.ts";

/**
 * A link between every two people in a group who have found each other, which draws them together
 * on the front. A group that has moved on to the activity has found each other, all of it.
 */
export function foundLinks(participants: ReadonlyArray<ParticipantSummary>): Array<Link> {
  const found = new Map<number, Array<string>>();
  for (const { id, group, status } of participants) {
    if (group !== null && (status === "found" || status === "activity")) {
      found.set(group, [...(found.get(group) ?? []), id]);
    }
  }
  return [...found.values()].flatMap((ids) =>
    ids.flatMap((a, i) => ids.slice(i + 1).map((b): Link => [a, b])),
  );
}
