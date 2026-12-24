import type { StreamSample } from "@workspace/room";
import { seededRng } from "@workspace/simulator";
import type { SimPolicy } from "@workspace/simulator";
import type { Activity, Valence, ValenceTypes } from "../feature.ts";

/** What a sim sends: its valence, or what it's doing, each on its own channel. */
export type ValenceSample = StreamSample<ValenceTypes>;

/** Groups are sized 1:2:3:5, as in the reaction canvas's valence shift; the last is the largest. */
const GROUP_SIZES = [1, 2, 3, 5];
/** The most groups a crowd splits into, one per size. */
export const MAX_GROUPS = GROUP_SIZES.length;

/** What a scene is made of: fixed for a run. */
export interface SceneOptions {
  /** How many groups the crowd splits into, from 1 to MAX_GROUPS; 3 by default. */
  groups?: number;
  /** The time between moments, on average (ms): each gap is drawn from half to one and a half times it. 8 s by default. */
  momentGapMs?: number;
}

export const DEFAULT_GROUPS = 3;
/** Blade Runner's chord length (a test keeps them equal), so moments land about a swell apart. */
export const DEFAULT_MOMENT_GAP_MS = 8000;
/** How far reactions fade back towards each group's resting opinion after a moment: 0 stays put, 1 returns all the way. */
const SETTLE = 0.45;
/** How long settling takes to mostly happen (ms). */
const SETTLE_MS = 9000;
/** The chance that one smaller group is contrarian, reacting against the scene. */
const CONTRARIAN_CHANCE = 0.25;
/** The share of people who are lively: quicker to react, quicker to move, and more restless at rest. */
const LIVELY = 0.3;
/** How often a sim misses a moment, reacting at MISSED_STRENGTH of it. */
const MISS_CHANCE = 0.12;
const MISSED_STRENGTH = 1 / 3;
/** How often a sim lifts its finger after a moment, sending null for 1.5–5 s. */
const LIFT_CHANCE = 0.07;
/** Sims join over the first few seconds. */
const JOIN_SPREAD_MS = 4000;
/** The spring's step (ms). */
const STEP_MS = 20;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));
/** Two decimals, as the remote sends. */
const round2 = (v: number) => Math.round(v * 100) / 100 || 0;

/** A random number in [lo, hi). */
function between(random: () => number, lo: number, hi: number): number {
  return lo + random() * (hi - lo);
}

function pickWeighted(weights: ReadonlyArray<number>, r: number): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = r * total;
  for (const [i, weight] of weights.entries()) {
    x -= weight;
    if (x < 0) {
      return i;
    }
  }
  return weights.length - 1;
}

/** Something that happens in the scene: when (crowd ms), how good or bad (−1 to +1), and how hard it hits each group. */
export interface Moment {
  i: number;
  at: number;
  level: number;
  hits: ReadonlyArray<number>;
}

/** Each group's resting opinion (`bias`) and how strongly, and which way, it goes with the scene (`gain`). */
interface Group {
  size: number;
  bias: number;
  gain: number;
}

export interface Scene {
  /** Each group's share of the crowd. */
  sizes: ReadonlyArray<number>;
  /** The moment in effect at crowd time `t`. */
  momentAt: (t: number) => Moment;
  /** Group `g`'s target at crowd time `t`, with the moment's strength scaled by `strength`. */
  target: (g: number, t: number, strength: number) => number;
}

/**
 * The scene everyone watches, the same for every sim, as a function of the crowd's clock. Every so
 * often a moment lands with its own level, leaning a little on the one before, so the mood has some
 * memory. The largest group always goes with the scene, so moments move the room's mean; at most
 * one smaller group is contrarian. Each moment also hits each group with its own strength, which is
 * why groups mostly move together but sometimes split.
 */
export function sharedScene(
  random: () => number,
  { groups: count = DEFAULT_GROUPS, momentGapMs = DEFAULT_MOMENT_GAP_MS }: SceneOptions = {},
): Scene {
  const contrarian =
    count > 1 && random() < CONTRARIAN_CHANCE ? Math.floor(random() * (count - 1)) : -1;
  const groups: Array<Group> = GROUP_SIZES.slice(0, count).map((size, g) => ({
    size,
    bias: between(random, -0.35, 0.35),
    gain: g === contrarian ? -between(random, 0.3, 0.8) : between(random, 0.7, 1.2),
  }));
  const hits = () => groups.map(() => between(random, 0.5, 1.2));
  const moments: Array<Moment> = [{ i: 0, at: 0, level: between(random, -0.3, 0.3), hits: hits() }];
  const momentAt = (t: number): Moment => {
    let last = moments.at(-1)!;
    while (last.at <= t) {
      const u = random() * 2 - 1;
      const fresh = Math.sign(u) * Math.abs(u) ** 0.7;
      last = {
        i: last.i + 1,
        at: last.at + momentGapMs * between(random, 0.5, 1.5),
        level: clamp(0.3 * last.level + 0.75 * fresh),
        hits: hits(),
      };
      moments.push(last);
    }
    return moments.findLast((moment) => moment.at <= t) ?? moments[0];
  };
  return {
    sizes: groups.map((group) => group.size),
    momentAt,
    target(g, t, strength) {
      const moment = momentAt(Math.max(0, t));
      const age = Math.max(0, t - moment.at);
      const effect = moment.level * (1 - SETTLE * (1 - Math.exp(-age / SETTLE_MS)));
      const group = groups[g];
      return clamp(group.bias + group.gain * moment.hits[g] * strength * effect);
    },
  };
}

/** How one sim takes a moment: a nudge to its lean, whether it half-missed it, and how long it lifts its finger after (0 for not at all). */
interface Take {
  nudge: number;
  strength: number;
  liftMs: number;
}

export interface Person {
  group: number;
  joinAtMs: number;
  /** Its valence at crowd time `t`, or null while its finger is lifted. Call it with times that only go forward. */
  valenceAt: (t: number) => Valence;
}

/**
 * One person in the scene, drawing everything from its own `random`: its group, a reaction delay,
 * a spring it eases in on rather than jumping, a lean that never changes plus a nudge re-rolled at
 * each moment, a wobble while resting, a missed moment now and then, and a lifted finger.
 */
export function sharedPerson(random: () => number, scene: Scene): Person {
  const group = pickWeighted(scene.sizes, random());
  const lively = random() < LIVELY;
  const latency = lively ? between(random, 250, 1150) : between(random, 700, 3000);
  const travel = lively ? between(random, 600, 1200) : between(random, 1200, 2500);
  const omega = 4.5 / (travel / 1000);
  const lean = between(random, -0.15, 0.15);
  const wobble = {
    amp: lively ? between(random, 0.05, 0.1) : between(random, 0.015, 0.04),
    f: [0.07, 0.19, 0.41].map((f) => f * between(random, 0.7, 1.3)),
    p: [0, 1, 2].map(() => random() * 2 * Math.PI),
  };
  const joinAtMs = random() * JOIN_SPREAD_MS;
  const takes: Array<Take> = [];
  const take = (moment: Moment): Take => {
    while (takes.length <= moment.i) {
      const missed = random() < MISS_CHANCE;
      const liftMs = random() < LIFT_CHANCE ? between(random, 1500, 5000) : 0;
      takes.push({
        nudge: between(random, -0.08, 0.08),
        strength: missed ? MISSED_STRENGTH : 1,
        liftMs,
      });
    }
    return takes[moment.i];
  };
  /** Where it's heading at `t`: the scene as it saw it `latency` ago. */
  const goal = (t: number) => {
    const seen = t - latency;
    const moment = scene.momentAt(Math.max(0, seen));
    const mine = take(moment);
    return { moment, mine, y: scene.target(group, seen, mine.strength) + lean + mine.nudge };
  };
  let x: number | undefined;
  let speed = 0;
  let at = 0;
  return {
    group,
    joinAtMs,
    valenceAt(t) {
      if (x === undefined) {
        at = t;
        x = goal(t).y;
      }
      while (at + STEP_MS <= t) {
        at += STEP_MS;
        const dt = STEP_MS / 1000;
        speed += (omega * omega * (goal(at).y - x) - 2 * omega * speed) * dt;
        x += speed * dt;
      }
      const { moment, mine } = goal(t);
      const sinceSeen = t - latency - moment.at;
      if (mine.liftMs > 0 && sinceSeen > 0 && sinceSeen < mine.liftMs) {
        return null;
      }
      const s = t / 1000;
      const w =
        wobble.amp *
        (Math.sin(2 * Math.PI * wobble.f[0] * s + wobble.p[0]) * 0.6 +
          Math.sin(2 * Math.PI * wobble.f[1] * s + wobble.p[1]) * 0.3 +
          Math.sin(2 * Math.PI * wobble.f[2] * s + wobble.p[2]) * 0.1);
      return round2(clamp(x + w));
    },
  };
}

/**
 * `person` as a sim's phone. It sends its valence only when it changes, at two decimals, null
 * included; and its activity only when that changes, as touch mode has it: idle while its finger is
 * lifted, active while it has a value.
 */
export function phoneSim(person: Person): ReturnType<SimPolicy<ValenceSample>> {
  let sent: Valence | undefined;
  let was: Activity | undefined;
  return {
    joinAtMs: person.joinAtMs,
    act: (_tMs, crowdMs) => {
      const value = person.valenceAt(crowdMs);
      if (value === sent) {
        return [];
      }
      sent = value;
      const activity = value === null ? "idle" : "active";
      const samples: Array<ValenceSample> = [];
      if (activity !== was) {
        was = activity;
        samples.push({ channel: "activity", value: activity });
      }
      samples.push({ channel: "valence", value });
      return samples;
    },
  };
}

/**
 * Sims watching one shared scene, built once from `seed` and `options`: moments on the crowd's
 * clock that everyone reacts to, in groups, each person in their own time.
 */
export function sharedExperience(
  seed: number,
  options: SceneOptions = {},
): SimPolicy<ValenceSample> {
  const scene = sharedScene(seededRng(seed), options);
  return (random) => phoneSim(sharedPerson(random, scene));
}
