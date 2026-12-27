import { createQuantizer } from "@workspace/valence/feature";
import type { Levels, ValenceTypes } from "@workspace/valence/feature";
import { snapPoint, valenceAt } from "./geometry.ts";
import type { Point } from "./geometry.ts";

/** Where a phone's finger is, or null while it's lifted. */
export type Touch = Point | null;

/** What a phone sends: where its finger is, and as valence's phones do, its valence and what its holder is doing. */
export type TouchStreams = ValenceTypes["streams"] & { touch: Touch };

function samePlace(a: Touch, b: Touch): boolean {
  return a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y);
}

/**
 * What one phone has to say about each touch: the channels that changed since it last spoke, its
 * valence snapped to the emcee's `levels`. Empty when nothing changed.
 */
export function createReporter(): (touch: Touch, levels: Levels) => Partial<TouchStreams> {
  let sent: Partial<TouchStreams> = {};
  let quantizer = { levels: null as Levels, quantize: createQuantizer(null) };
  return (at, levels) => {
    if (quantizer.levels !== levels) {
      quantizer = { levels, quantize: createQuantizer(levels) };
    }
    const touch = at && snapPoint(at);
    const valence = quantizer.quantize(touch && valenceAt(touch));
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
