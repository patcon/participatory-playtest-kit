import { shuffle } from "@workspace/datasets";
import type { Rng } from "@workspace/datasets";

/** The `random` algorithm: any order is as good as another, so groups are whoever lands together. */
export function random(ids: ReadonlyArray<string>, rng: Rng): Array<string> {
  return shuffle(ids, rng);
}
