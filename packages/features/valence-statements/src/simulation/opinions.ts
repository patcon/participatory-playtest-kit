import { seededRng } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import { phoneSim, sharedPerson } from "@workspace/valence/simulation";
import type { Moment, ValenceSample } from "@workspace/valence/simulation";

/** How a room splits on one item: the share with no strong view, and of the rest, the share for it. */
interface Split {
  neutral: number;
  agree: number;
}

function between(random: () => number, lo: number, hi: number): number {
  return lo + random() * (hi - lo);
}

/** From mostly against to mostly for, but always with people on both sides and some in the middle. */
function drawSplit(random: () => number): Split {
  return { neutral: between(random, 0.1, 0.3), agree: between(random, 0.2, 0.8) };
}

/** One person's answer, from −1 to +1: near 0 with no strong view, else mild to full on their side. */
function drawAnswer(random: () => number, { neutral, agree }: Split): number {
  if (random() < neutral) {
    return between(random, -0.15, 0.15);
  }
  const side = random() < agree ? 1 : -1;
  return side * between(random, 0.25, 1);
}

/** `make`'s value for each key, made once, so an item asked again gets the same. */
function remembered<V>(make: () => V): (key: string) => V {
  const values = new Map<string, V>();
  return (key) => {
    const value = values.get(key) ?? make();
    values.set(key, value);
    return value;
  };
}

/**
 * Sims that each answer the current item (`item()`, its id; null for none) for themselves. Every item
 * splits the room its own way, and each sim's answer is drawn apart from its others and from anyone
 * else's, so no groups form across items. Each moves to its answer in its own time, as valence's sims
 * do, and rests near 0 while nothing is asked.
 */
export function ownOpinions(
  seed: number,
  item: () => string | null | undefined,
): SimPolicy<ValenceSample> {
  const random = seededRng(seed);
  const splitOf = remembered(() => drawSplit(random));
  /** Each item as it came up, on the crowd's clock. */
  const asked: Array<{ i: number; at: number; id: string | null }> = [];
  const note = (at: number) => {
    const id = item() ?? null;
    if (asked.at(-1)?.id !== id) {
      asked.push({ i: asked.length, at, id });
    }
  };
  return (mine) => {
    const answerOf = new Map<string, number>();
    const answer = (id: string): number => {
      const drawn = answerOf.get(id) ?? drawAnswer(mine, splitOf(id));
      answerOf.set(id, drawn);
      return drawn;
    };
    const momentAt = (t: number): Moment => {
      const { i, at, id } = asked.findLast((one) => one.at <= t) ?? asked[0];
      return { i, at, level: id === null ? 0 : answer(id), hits: [1] };
    };
    const sim = phoneSim(
      sharedPerson(mine, { sizes: [1], momentAt, target: (_group, t) => momentAt(t).level }),
    );
    return {
      ...sim,
      act: (tMs, crowdMs) => {
        note(crowdMs);
        return sim.act(tMs, crowdMs);
      },
    };
  };
}
