import { seededRng, TICK_MS } from "@workspace/simulator";
import type { Histories, Reading } from "../src/groups/index.ts";
import { sharedPerson, sharedScene } from "../src/simulation/sharedExperience.ts";

/**
 * `n` sims in one scene from `seed`, split into `groups`, each sending what `sharedExperience`'s
 * policy sends (its valence from when it joins, on the crowd's clock, changes only) for `runMs`.
 * `truth` is each sim's group; `historiesAt` is what the room would hand grouping at `now`.
 */
export function simulatedRoom(seed: number, n: number, groups: number, runMs: number) {
  const scene = sharedScene(seededRng(seed), { groups });
  const seeds = seededRng(seed + 1);
  const people = Array.from({ length: n }, () =>
    sharedPerson(seededRng(Math.floor(seeds() * 2 ** 32)), scene),
  );
  const sent = people.map((person) => {
    const readings: Array<Reading> = [];
    for (let t = Math.ceil(person.joinAtMs / TICK_MS) * TICK_MS; t <= runMs; t += TICK_MS) {
      const value = person.valenceAt(t);
      if (readings.at(-1)?.value !== value) {
        readings.push({ at: t, value });
      }
    }
    return readings;
  });
  const ids = people.map((_, i) => `sim-${i}`);
  const truth = new Map(ids.map((id, i) => [id, people[i].group]));
  /** Each sim's readings in the window ending at `now`, with the last one before it, which set the value it held as the window opened. */
  const historiesAt = (now: number, windowMs: number): Histories =>
    new Map(
      ids.map((id, i) => {
        const from = sent[i].findLastIndex((reading) => reading.at <= now - windowMs);
        return [id, sent[i].slice(Math.max(0, from)).filter((reading) => reading.at <= now)];
      }),
    );
  return { scene, truth, historiesAt };
}
