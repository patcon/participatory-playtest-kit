/**
 * How well `groupPhones` recovers the sims' groups, by the adjusted Rand index against each sim's
 * true group, over settings and seeds: the measurement `tests/groups.test.ts`'s thresholds and the
 * defaults come from. Prints markdown tables.
 *
 *     vpx packages/features/valence/scripts/sweep-groups.ts [seeds] [stability]
 *
 * Each run is 20 sims (50 in one table) in one scene, clustered on the window ending at each of 60, 90, ... 300 s of
 * sim time. Runs at one time and seed share a scene, so the spread across seeds is the one that
 * counts; "batch min" is the lowest mean over 5 consecutive seeds, the statistic the test asserts.
 */
import { adjustedRandIndex } from "@workspace/clustering";
import { DEFAULT_GROUP_OPTIONS, groupPhones, resample } from "../src/groups/index.ts";
import type { GroupOptions } from "../src/groups/index.ts";
import { simulatedRoom } from "../tests/simulatedRoom.ts";

/** One line to stdout: the tables are the output. */
const print = (line: string) => process.stdout.write(`${line}\n`);

const SIMS = 20;
const RUN_MS = 300_000;
const TIMES = Array.from({ length: 9 }, (_, i) => 60_000 + i * 30_000);
const GROUPS = [2, 3, 4];
const BATCH = 5;
const seedCount = Number(process.argv[2] ?? 20);
const SEEDS = Array.from({ length: seedCount }, (_, i) => i + 1);

type Room = ReturnType<typeof simulatedRoom>;
const rooms = new Map<string, Room>();
const roomOf = (groups: number, seed: number, sims = SIMS) => {
  const key = `${sims}:${groups}:${seed}`;
  const room = rooms.get(key) ?? simulatedRoom(seed, sims, groups, RUN_MS);
  rooms.set(key, room);
  return room;
};

function score(room: Room, now: number, options: GroupOptions): number {
  const found = groupPhones(room.historiesAt(now, options.windowMs), now, options).groups;
  const ids = [...found.keys()];
  return adjustedRandIndex(
    ids.map((id) => found.get(id)!),
    ids.map((id) => room.truth.get(id)!),
  );
}

const mean = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: ReadonlyArray<number>) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
const f2 = (x: number) => x.toFixed(2);
const f3 = (x: number) => x.toFixed(3);

/** Every run's ARI for `groups` at `options`, seed by seed. */
function runs(groups: number, options: GroupOptions, sims = SIMS): Array<Array<number>> {
  return SEEDS.map((seed) => TIMES.map((now) => score(roomOf(groups, seed, sims), now, options)));
}

/** mean, sd over runs, min over runs, and the lowest mean of BATCH consecutive seeds. */
function summary(bySeed: Array<Array<number>>): string {
  const all = bySeed.flat();
  const batches: Array<number> = [];
  for (let b = 0; b + BATCH <= bySeed.length; b += BATCH) {
    batches.push(mean(bySeed.slice(b, b + BATCH).flat()));
  }
  return `${f2(mean(all))} ±${f2(sd(all))} min ${f2(Math.min(...all))} batch min ${f2(Math.min(...batches))}`;
}

function table(title: string, settings: Array<Partial<GroupOptions>>, sims = SIMS) {
  print(`\n### ${title}\n`);
  print(`| windowMs | stepMs | k | resolution | ${GROUPS.map((g) => `${g} groups`).join(" | ")} |`);
  print(`| --- | --- | --- | --- | ${GROUPS.map(() => "---").join(" | ")} |`);
  for (const setting of settings) {
    const options = { ...DEFAULT_GROUP_OPTIONS, ...setting };
    const cells = GROUPS.map((groups) => summary(runs(groups, options, sims)));
    print(
      `| ${options.windowMs} | ${options.stepMs} | ${options.k} | ${options.resolution} | ${cells.join(" | ")} |`,
    );
  }
}

/** Each sim's resampled trace and true group, in the window ending at `now`. */
function traces(room: Room, now: number, options: GroupOptions) {
  return [...room.historiesAt(now, options.windowMs)].flatMap(([id, readings]) => {
    const trace = resample(readings, now, options);
    return trace === undefined ? [] : [{ trace, group: room.truth.get(id)! }];
  });
}

const rms = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
  Math.sqrt(mean(a.map((x, s) => (x - b[s]) ** 2)));
const centre = (members: ReadonlyArray<ReadonlyArray<number>>) =>
  members[0].map((_, s) => mean(members.map((m) => m[s])));

/**
 * A ceiling no unsupervised grouping should beat by much: each sim given the true group whose mean
 * trace (without it) is nearest, as if the groups' traces were known.
 */
function nearestTrueGroup(sims: ReturnType<typeof traces>): number {
  const groups = [...new Set(sims.map((sim) => sim.group))];
  const picked = sims.map(({ trace }, i) => {
    const near = groups.flatMap((g) => {
      const others = sims.filter((sim, j) => sim.group === g && j !== i).map((sim) => sim.trace);
      return others.length === 0 ? [] : [{ g, d: rms(trace, centre(others)) }];
    });
    return near.toSorted((a, b) => a.d - b.d)[0]?.g ?? -1;
  });
  return adjustedRandIndex(
    picked,
    sims.map((sim) => sim.group),
  );
}

/**
 * What limits the score: per run, how far apart the true groups' mean traces are (the closest
 * pair, RMS) against how far members stray from their own group's (RMS, averaged), and the ARI
 * in each quarter of runs by that ratio; and the nearest-true-group ceiling beside the score.
 */
function limits(options: GroupOptions) {
  print(`\n### What limits it, at the defaults\n`);
  print(
    `| groups | runs | mean ARI | nearest true group | ARI by quarter of separation (ratio range) |`,
  );
  print(`| --- | --- | --- | --- | --- |`);
  for (const groups of GROUPS) {
    const points = SEEDS.flatMap((seed) =>
      TIMES.map((now) => {
        const room = roomOf(groups, seed);
        const sims = traces(room, now, options);
        const centres = new Map(
          [...new Set(sims.map((sim) => sim.group))].map((g) => [
            g,
            centre(sims.filter((sim) => sim.group === g).map((sim) => sim.trace)),
          ]),
        );
        const within = mean(sims.map((sim) => rms(sim.trace, centres.get(sim.group)!)));
        const cs = [...centres.values()];
        const between = Math.min(...cs.flatMap((a, i) => cs.slice(i + 1).map((b) => rms(a, b))));
        return {
          ratio: between / within,
          ari: score(room, now, options),
          ceiling: nearestTrueGroup(sims),
        };
      }),
    ).toSorted((a, b) => a.ratio - b.ratio);
    const quarters = [0, 1, 2, 3].map((q) => {
      const part = points.slice((q * points.length) / 4, ((q + 1) * points.length) / 4);
      return `${f2(mean(part.map((p) => p.ari)))} (${f2(part[0].ratio)}–${f2(part.at(-1)!.ratio)})`;
    });
    print(
      `| ${groups} | ${points.length} | ${f2(mean(points.map((p) => p.ari)))} | ${f2(mean(points.map((p) => p.ceiling)))} | ${quarters.join(", ")} |`,
    );
  }
}

/** Runs at each of `times` on one room, each handed the last one's codes: their ARI, and each one's flicker after the first. */
function runsInTurn(room: Room, times: ReadonlyArray<number>, options: GroupOptions) {
  const aris: Array<number> = [];
  const flickers: Array<number> = [];
  let previous: ReadonlyMap<string, number> = new Map();
  for (const now of times) {
    const found = groupPhones(
      room.historiesAt(now, options.windowMs),
      now,
      options,
      previous,
    ).groups;
    const ids = [...found.keys()];
    aris.push(
      adjustedRandIndex(
        ids.map((id) => found.get(id)!),
        ids.map((id) => room.truth.get(id)!),
      ),
    );
    if (previous.size > 0) {
      flickers.push(ids.filter((id) => previous.get(id) !== found.get(id)).length / ids.length);
    }
    previous = found;
  }
  return { aris, flickers };
}

/**
 * What starting Leiden from the last run's groups does, as the room runs it: every 2 s from 30 s to
 * 300 s of sim time, each run handed the last one's codes. Flicker is the share of phones whose code
 * changed from the run before; ARI is against the true groups, as above.
 */
function stability() {
  print(`\n### Runs every 2 s, each from the last one's groups or not\n`);
  print(`| groups | warm start | runs | mean ARI | mean flicker | runs with any flicker |`);
  print(`| --- | --- | --- | --- | --- | --- |`);
  const times = Array.from({ length: 136 }, (_, i) => 30_000 + i * 2000);
  for (const groups of GROUPS) {
    for (const warmStart of [false, true]) {
      const options = { ...DEFAULT_GROUP_OPTIONS, warmStart };
      const runs = SEEDS.map((seed) => runsInTurn(roomOf(groups, seed), times, options));
      const aris = runs.flatMap((run) => run.aris);
      const flickers = runs.flatMap((run) => run.flickers);
      const anyFlicker = flickers.filter((f) => f > 0).length / flickers.length;
      print(
        `| ${groups} | ${warmStart ? "yes" : "no"} | ${aris.length} | ${f3(mean(aris))} | ${f3(mean(flickers))} | ${f3(anyFlicker)} |`,
      );
    }
  }
}

if (process.argv[3] === "stability") {
  stability();
  process.exit(0);
}

print(
  `${SIMS} sims, ${SEEDS.length} seeds × ${TIMES.length} times = ${SEEDS.length * TIMES.length} runs per cell. Cells: mean ±sd, min, batch min.`,
);
table(
  "k and resolution, at a 30 s window sampled every 500 ms",
  [3, 4, 5, 6, 8, 10].flatMap((k) =>
    [0.25, 0.5, 0.75, 1, 1.5].map((resolution) => ({ k, resolution })),
  ),
);
table(
  "window and resample step, at the default k and resolution",
  [15_000, 30_000, 45_000, 60_000].flatMap((windowMs) =>
    [100, 250, 500, 1000, 2000].map((stepMs) => ({ windowMs, stepMs })),
  ),
);
table(
  "k and resolution with 50 sims (the Simulator's most), at a 30 s window sampled every 500 ms",
  [5, 8, 10, 15].flatMap((k) => [0.5, 1].map((resolution) => ({ k, resolution }))),
  50,
);
limits(DEFAULT_GROUP_OPTIONS);
stability();
