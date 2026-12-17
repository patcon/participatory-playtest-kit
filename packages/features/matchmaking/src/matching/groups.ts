import type { Rng } from "@workspace/datasets";

/** Each ready person's vector from the picked columns, or null for someone missing a value. */
export type Vectors = ReadonlyMap<string, ReadonlyArray<number> | null>;

/** An algorithm: puts `ids` into groups of exactly `sizes`. */
export type Matcher = (
  ids: ReadonlyArray<string>,
  sizes: ReadonlyArray<number>,
  rng: Rng,
  vectors: Vectors,
) => Array<Array<string>>;

/** Every place in the groups, by group, filling each group before the next: 2·3 is 0 0 1 1 1. */
export function runs(sizes: ReadonlyArray<number>): Array<number> {
  return sizes.flatMap((size, g) => Array.from({ length: size }, () => g));
}

/** Every place in the groups, dealt back and forth (0…G−1, G−1…0), skipping full groups: 3·3·3 is 0 1 2 2 1 0 0 1 2. */
export function snake(sizes: ReadonlyArray<number>): Array<number> {
  const left = [...sizes];
  const pass = [...sizes.keys(), ...[...sizes.keys()].toReversed()];
  const total = sizes.reduce((a, b) => a + b, 0);
  const out: Array<number> = [];
  for (let turn = 0; out.length < total; turn += 1) {
    const g = pass[turn % pass.length] ?? 0;
    if ((left[g] ?? 0) > 0) {
      left[g] = (left[g] ?? 0) - 1;
      out.push(g);
    }
  }
  return out;
}

/** The groups made by putting each of `people`, in order, in the group of the next place in `places`. */
export function place(
  people: ReadonlyArray<string>,
  places: ReadonlyArray<number>,
  groupCount: number,
): Array<Array<string>> {
  const groups = Array.from({ length: groupCount }, (): Array<string> => []);
  people.forEach((id, i) => groups[places[i] ?? 0]?.push(id));
  return groups;
}
