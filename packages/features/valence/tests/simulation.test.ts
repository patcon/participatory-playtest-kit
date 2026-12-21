import { seededRng, TICK_MS } from "@workspace/simulator";
import { CHORD_SECONDS } from "@workspace/valence-audio/settings";
import { describe, expect, it } from "vite-plus/test";
import type { Activity, Valence } from "../src/feature.ts";
import {
  DEFAULT_GROUPS,
  DEFAULT_MOMENT_GAP_MS,
  sharedExperience,
  sharedPerson,
  sharedScene,
} from "../src/simulation/sharedExperience.ts";
import type { Moment, SceneOptions, ValenceSample } from "../src/simulation/sharedExperience.ts";

const RUN_MS = 300_000;
/** Long enough after a moment for everyone to have seen it and eased most of the way there. */
const REACTED_MS = 6000;

/** `n` people in one scene from `seed` and `options`, and each one's valence every tick for RUN_MS. */
function crowd(seed: number, n = 20, options: SceneOptions = {}) {
  const scene = sharedScene(seededRng(seed), options);
  const seeds = seededRng(seed + 1);
  const people = Array.from({ length: n }, () =>
    sharedPerson(seededRng(Math.floor(seeds() * 2 ** 32)), scene),
  );
  const ticks = new Map<number, Array<Valence>>();
  for (let t = 0; t <= RUN_MS; t += TICK_MS) {
    ticks.set(
      t,
      people.map((person) => person.valenceAt(t)),
    );
  }
  /** The mean valence at `t` of those with one, of everyone or those `pick` keeps. */
  const meanAt = (t: number, pick: (i: number) => boolean = () => true) => {
    const values = ticks
      .get(Math.round(t / TICK_MS) * TICK_MS)!
      .flatMap((v, i) => (v === null || !pick(i) ? [] : [v]));
    return values.reduce((sum, v) => sum + v, 0) / values.length;
  };
  // Every moment after the first, which lands as the run starts, with time to react to it.
  const moments = new Map<number, Moment>();
  for (let t = 0; t <= RUN_MS - REACTED_MS; t += TICK_MS) {
    const moment = scene.momentAt(t);
    if (moment.i > 0) {
      moments.set(moment.i, moment);
    }
  }
  /** Person `i`'s valence at `t`. */
  const valenceAt = (i: number, t: number) => ticks.get(Math.round(t / TICK_MS) * TICK_MS)![i];
  return { people, meanAt, valenceAt, moments: [...moments.values()] };
}

function mean(xs: ReadonlyArray<number>): number {
  return xs.reduce((sum, x) => sum + x, 0) / xs.length;
}

function correlation(a: ReadonlyArray<number>, b: ReadonlyArray<number>): number {
  const [ma, mb] = [mean(a), mean(b)];
  const cov = a.reduce((sum, x, i) => sum + (x - ma) * (b[i] - mb), 0);
  const va = a.reduce((sum, x) => sum + (x - ma) ** 2, 0);
  const vb = b.reduce((sum, x) => sum + (x - mb) ** 2, 0);
  return cov / Math.sqrt(va * vb);
}

/** The lowest of each person's correlation with the moments' levels, over several seeds. */
function lowestCorrelation(groups: number): number {
  return Math.min(
    ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => {
      const { people, valenceAt, moments } = crowd(seed, 10, { groups });
      return [...people.keys()].map((i) => {
        const seen = moments.flatMap((moment) => {
          const v = valenceAt(i, moment.at + REACTED_MS);
          return v === null ? [] : [{ level: moment.level, v }];
        });
        return correlation(
          seen.map(({ level }) => level),
          seen.map(({ v }) => v),
        );
      });
    }),
  );
}

/** Everything each of `n` sims sends over RUN_MS, in order, through the policy, all on the crowd's clock. */
function samples(seed: number, n = 20): Array<Array<ValenceSample>> {
  const policy = sharedExperience(seed);
  const seeds = seededRng(seed + 1);
  return Array.from({ length: n }, (_, i) => {
    const { joinAtMs = 0, act } = policy(seededRng(Math.floor(seeds() * 2 ** 32)), `sim-${i}`);
    const out: Array<ValenceSample> = [];
    for (let t = Math.ceil(joinAtMs / TICK_MS) * TICK_MS; t <= RUN_MS; t += TICK_MS) {
      out.push(...act(t - joinAtMs, t));
    }
    return out;
  });
}

/** The valences each of `n` sims sends over RUN_MS. */
function sent(seed: number, n = 20): Array<Array<Valence>> {
  return samples(seed, n).map((run) =>
    run.flatMap((sample) => (sample.channel === "valence" ? [sample.value] : [])),
  );
}

/** The activities each of `n` sims sends over RUN_MS. */
function activities(seed: number, n = 20): Array<Array<Activity>> {
  return samples(seed, n).map((run) =>
    run.flatMap((sample) => (sample.channel === "activity" ? [sample.value] : [])),
  );
}

describe("sharedExperience", () => {
  it("moves the room's mean with each moment", () => {
    for (const seed of [1, 2, 3]) {
      const { meanAt, moments } = crowd(seed);
      const after = moments.map((moment) => meanAt(moment.at + REACTED_MS));
      const shifts = moments.map((moment, i) => Math.abs(after[i] - meanAt(moment.at - TICK_MS)));
      // The mean follows the moments' levels, and several moments move it a long way.
      expect(
        correlation(
          moments.map((moment) => moment.level),
          after,
        ),
      ).toBeGreaterThan(0.9);
      expect(shifts.filter((shift) => shift > 0.2).length).toBeGreaterThanOrEqual(5);
    }
  });

  it("moves the largest group with the scene, whichever group is contrarian", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { people, meanAt, moments } = crowd(seed);
      const largest = (i: number) => people[i].group === DEFAULT_GROUPS - 1;
      const theirs = moments.map((moment) => meanAt(moment.at + REACTED_MS, largest));
      expect(
        correlation(
          moments.map((moment) => moment.level),
          theirs,
        ),
      ).toBeGreaterThan(0.9);
    }
  });

  it("splits the crowd into the groups asked for", () => {
    for (const groups of [1, 2, 4]) {
      const { people } = crowd(1, 40, { groups });
      expect(new Set(people.map((person) => person.group)).size).toBe(groups);
    }
  });

  it("moves everyone with the scene with one group, where with more someone may go against it", () => {
    expect(lowestCorrelation(1)).toBeGreaterThan(0.5);
    expect(lowestCorrelation(3)).toBeLessThan(0);
  });

  it("lands moments a Blade Runner swell apart by default", () => {
    expect(DEFAULT_MOMENT_GAP_MS).toBe(CHORD_SECONDS * 1000);
  });

  it("lands moments about as far apart as asked", () => {
    for (const momentGapMs of [5000, 30_000]) {
      const { moments } = crowd(1, 1, { momentGapMs });
      const expected = (RUN_MS - REACTED_MS) / momentGapMs;
      expect(moments.length).toBeGreaterThan(expected * 0.7);
      expect(moments.length).toBeLessThan(expected * 1.3);
    }
  });

  it("lifts a finger now and then, sending null, then comes back", () => {
    const runs = sent(1);
    const resumed = runs.filter((values) =>
      values.some((v, i) => v === null && values.slice(i + 1).some((next) => next !== null)),
    );
    expect(resumed.length).toBeGreaterThan(0);
  });

  it("goes idle while its finger is lifted, and active again when it comes back", () => {
    const runs = samples(1);
    const lifted = runs.filter((run) =>
      run.some((s) => s.channel === "valence" && s.value === null),
    );
    expect(lifted.length).toBeGreaterThan(0);
    for (const run of runs) {
      // Its activity, as the front would have it with each valence it sends.
      let activity: Activity | undefined;
      for (const sample of run) {
        if (sample.channel === "activity") {
          activity = sample.value;
        } else {
          expect(activity).toBe(sample.value === null ? "idle" : "active");
        }
      }
    }
    expect(activities(1).some((run) => run.join().includes("active,idle,active"))).toBe(true);
  });

  it("sends only changes, each from −1 to +1 at two decimals", () => {
    for (const values of sent(2)) {
      expect(values.length).toBeGreaterThan(0);
      for (const [i, v] of values.entries()) {
        expect(v).not.toBe(values[i - 1]);
        if (v !== null) {
          expect(Math.abs(v)).toBeLessThanOrEqual(1);
          expect(Math.round(v * 100) / 100).toBe(v);
        }
      }
    }
  });

  it("sends each activity only when it changes", () => {
    for (const run of activities(2)) {
      for (const [i, activity] of run.entries()) {
        expect(activity).not.toBe(run[i - 1]);
      }
    }
  });

  it("runs the same for the same seed, and differently for another", () => {
    expect(samples(3, 5)).toEqual(samples(3, 5));
    expect(samples(3, 5)).not.toEqual(samples(4, 5));
  });
});
