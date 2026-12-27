import { samePlace, snapPoint } from "@workspace/touch-canvas";
import type { Touch } from "@workspace/touch-canvas";
import type { Levels, ValenceTypes } from "@workspace/valence/feature";
import { createValenceReader } from "./geometry.ts";

/** What a phone sends: where its finger is, and as valence's phones do, its valence and what its holder is doing. */
export type TouchStreams = ValenceTypes["streams"] & { touch: Touch };

/**
 * What one phone has to say about each touch: the channels that changed since it last spoke, its
 * valence at the emcee's `levels`. Empty when nothing changed.
 */
export function createReporter(): (touch: Touch, levels: Levels) => Partial<TouchStreams> {
  let sent: Partial<TouchStreams> = {};
  let reader = { levels: null as Levels, read: createValenceReader(null) };
  return (at, levels) => {
    if (reader.levels !== levels) {
      reader = { levels, read: createValenceReader(levels) };
    }
    const touch = at && snapPoint(at);
    const valence = reader.read(touch);
    const activity = touch ? "active" : "idle";
    const changes: Partial<TouchStreams> = {
      ...((sent.touch === undefined || !samePlace(sent.touch, touch)) && { touch }),
      ...(sent.valence !== valence && { valence }),
      ...(sent.activity !== activity && { activity }),
    };
    sent = { ...sent, ...changes };
    return changes;
  };
}
