import { shuffle } from "@workspace/datasets";
import { place, runs } from "./groups.ts";
import type { Matcher } from "./groups.ts";

/** The `random` algorithm: any order is as good as another, so groups are whoever lands together. */
export const random: Matcher = (ids, sizes, rng) =>
  place(shuffle(ids, rng), runs(sizes), sizes.length);
