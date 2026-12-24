import { TICK_MS, seededRng } from "@workspace/simulator";
import { describe, expect, it } from "vite-plus/test";
import { ownOpinions } from "../src/simulation/opinions.ts";

/** Long enough for everyone to have joined, read an item and moved to their answer. */
const ANSWERED_MS = 12_000;
const SIMS = 40;
const ITEMS = ["a", "b", "c", "d", "e", "f"];

/** Each sim's valence once it has answered each of `items` in turn. */
function answers(seed: number, items: ReadonlyArray<string | null>) {
  let item: string | null = null;
  const policy = ownOpinions(seed, () => item);
  const seeds = seededRng(seed + 1);
  const sims = Array.from({ length: SIMS }, (_, i) =>
    policy(seededRng(Math.floor(seeds() * 2 ** 32)), `sim-${i}`),
  );
  const now: Array<number | null> = sims.map(() => null);
  let t = 0;
  return items.map((next) => {
    item = next;
    for (const end = t + ANSWERED_MS; t < end; t += TICK_MS) {
      for (const [i, sim] of sims.entries()) {
        for (const sample of sim.act(t, t)) {
          if (sample.channel === "valence") {
            now[i] = sample.value;
          }
        }
      }
    }
    return [...now];
  });
}

const mean = (xs: ReadonlyArray<number>) => xs.reduce((sum, x) => sum + x, 0) / xs.length;

/** The root of the summed squares from `m`. */
const spread = (xs: ReadonlyArray<number>, m: number) =>
  Math.sqrt(xs.reduce((sum, x) => sum + (x - m) ** 2, 0));

function correlation(a: ReadonlyArray<number>, b: ReadonlyArray<number>): number {
  const [ma, mb] = [mean(a), mean(b)];
  const dot = a.reduce((sum, x, i) => sum + (x - ma) * (b[i] - mb), 0);
  return dot / (spread(a, ma) * spread(b, mb));
}

const SEEDS = [1, 2, 3, 4, 5];

describe("sims with opinions of their own", () => {
  it("spread over every item: some for, some against, some in the middle", () => {
    for (const seed of SEEDS) {
      for (const votes of answers(seed, ITEMS)) {
        const values = votes.flatMap((v) => (v === null ? [] : [v]));
        expect(values.filter((v) => v > 0.3).length).toBeGreaterThanOrEqual(3);
        expect(values.filter((v) => v < -0.3).length).toBeGreaterThanOrEqual(3);
        expect(values.filter((v) => Math.abs(v) <= 0.3).length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("split differently from item to item", () => {
    const means = SEEDS.flatMap((seed) =>
      answers(seed, ITEMS).map((votes) => mean(votes.map((v) => v ?? 0))),
    );
    expect(Math.max(...means)).toBeGreaterThan(0.2);
    expect(Math.min(...means)).toBeLessThan(-0.2);
  });

  it("form no groups: how two sims answer some items says nothing about the rest", () => {
    const pairs = SEEDS.flatMap((seed) => {
      const rounds = answers(seed, ITEMS).map((votes) => votes.map((v) => v ?? 0));
      return rounds.slice(1).map((votes, i) => Math.abs(correlation(rounds[i], votes)));
    });
    expect(mean(pairs)).toBeLessThan(0.25);
  });

  it("answer an item the same when it comes up again", () => {
    const [first, , again] = answers(1, ["a", "b", "a"]);
    const same = first.filter((v, i) => Math.abs((v ?? 0) - (again[i] ?? 0)) < 0.4);
    expect(same.length).toBeGreaterThan(SIMS * 0.8);
  });

  it("rest near 0 with nothing to answer", () => {
    const [none] = answers(1, [null]);
    expect(none.every((v) => Math.abs(v ?? 0) < 0.4)).toBe(true);
  });
});
