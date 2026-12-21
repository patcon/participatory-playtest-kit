import { describe, expect, it } from "vite-plus/test";
import { chordAt, layerAt, motionStep, STILL, thirdAt, topAt } from "../src/blade-runner/score.ts";

const TICK = 0.05;

/** The stir `k` and direction at each 50 ms tick, the valence at each tick given. */
function feed(values: ReadonlyArray<number | null>) {
  let motion = STILL;
  return values.map((valence, i) => {
    const step = motionStep(motion, valence, (i + 1) * TICK);
    motion = step.motion;
    return { k: step.k, dir: step.dir };
  });
}

const ks = (values: ReadonlyArray<number | null>) => feed(values).map((s) => s.k);
const mean = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0) / xs.length;
const hold = (valence: number, ticks: number) => Array<number>(ticks).fill(valence);
const toTwo = (x: number) => Math.round(x * 100) / 100;

/** A steady drift of `perSecond`, as phones send it: in 0.01 steps. */
const drift = (from: number, perSecond: number, ticks: number) =>
  Array.from({ length: ticks }, (_, i) => toTwo(from + perSecond * TICK * i));

/**
 * The same drift as batches arriving every 50 ms, beating against the tick: each tick sees 0, 1 or 2
 * of them, ten in every ten ticks.
 */
const BATCHES_PER_TICK = [1, 2, 0, 1, 1, 2, 0, 2, 0, 1];
function batched(from: number, perSecond: number, ticks: number) {
  let batches = 0;
  return Array.from({ length: ticks }, (_, i) => {
    batches += BATCHES_PER_TICK[i % BATCHES_PER_TICK.length];
    return toTwo(from + perSecond * TICK * batches);
  });
}

describe("Blade Runner's chords", () => {
  it("run i – ♭VI – iv – ♭II on D at the darkest", () => {
    const dark = [0, 1, 2, 3].map((i) => chordAt(-1, i));
    expect(dark[0].band).toBe("i – ♭VI – iv – ♭II");
    // D minor: D2, D3, A3, F4.
    expect(dark[0].notes).toEqual([38, 50, 57, 65]);
    // Roots D, B♭ (below), G, E♭.
    expect(dark.map((c) => c.notes[0])).toEqual([38, 34, 43, 39]);
  });

  it("run I – IV – II – I at the brightest, with an added ninth on the tonic", () => {
    const bright = chordAt(1, 0);
    expect(bright.band).toBe("I – IV – II – I");
    expect(bright.notes).toEqual([38, 50, 57, 66, 64]);
    expect(chordAt(1, 2).notes[0]).toBe(40);
  });

  it("cycle through four chords", () => {
    expect(chordAt(0.2, 5)).toEqual(chordAt(0.2, 1));
  });

  it("open brighter and add a lead line only above neutral", () => {
    expect(chordAt(-1, 0).peakHz).toBe(900);
    expect(chordAt(1, 0).peakHz).toBe(3800);
    expect(chordAt(0, 0).lead).toBeNull();
    expect(chordAt(-0.6, 0).lead).toBeNull();
    expect(chordAt(1, 0).lead).toEqual({ note: 38 + 36 + 4, level: 0.035 });
  });
});

describe("Blade Runner's held layer", () => {
  it("holds a minor third at −1 and a major third at +1", () => {
    expect(thirdAt(-1)).toBe(3);
    expect(thirdAt(1)).toBe(4);
    const bending = thirdAt(0.1);
    expect(bending).toBeGreaterThan(3);
    expect(bending).toBeLessThan(4);
  });

  it("tops it with a ♭9 at −1, a 9 at neutral and a ♯11 at +1", () => {
    expect(topAt(-1)).toBe(13);
    expect(topAt(0)).toBe(14);
    expect(topAt(1)).toBe(18);
  });

  it("is silent when still, and pans toward the side valence moves to", () => {
    expect(layerAt(0, 1, 0.5).gain).toBe(0);
    expect(layerAt(0.8, 1, 0).pan).toBeGreaterThan(0);
    expect(layerAt(0.8, -1, 0).pan).toBeLessThan(0);
    expect(layerAt(1, 1, 0).gain).toBeGreaterThan(layerAt(0.5, 1, 0).gain);
  });
});

describe("Blade Runner's motion", () => {
  it("stays still while valence holds", () => {
    expect(Math.max(...ks(hold(0.3, 40)))).toBe(0);
  });

  it("stirs fully in a fast sweep, toward the side it moves to", () => {
    const up = feed([...hold(-1, 10), ...drift(-1, 2, 21)]);
    expect(Math.max(...up.map((s) => s.k))).toBeGreaterThan(0.95);
    expect(up.at(-1)!.dir).toBe(1);
    const down = feed([...hold(1, 10), ...drift(1, -2, 21)]);
    expect(down.at(-1)!.dir).toBe(-1);
  });

  it("reads a slow drift as the artifact's slider did: 0.2 a second stirs to about 0.2 / 0.9", () => {
    const steady = ks(drift(-0.8, 0.2, 200)).slice(40, 160);
    expect(mean(steady)).toBeCloseTo(0.2 / 0.9, 1);
  });

  it("reads the same slow drift the same whether it arrives tick by tick or in uneven batches", () => {
    for (const perSecond of [0.1, 0.2, 0.4]) {
      const smooth = mean(ks(drift(-0.8, perSecond, 200)).slice(40, 160));
      const uneven = mean(ks(batched(-0.8, perSecond, 200)).slice(40, 160));
      expect(uneven / smooth).toBeGreaterThan(0.75);
      expect(uneven / smooth).toBeLessThan(1.25);
    }
  });

  it("dies away within a second and a half of stopping", () => {
    const sweep = drift(-1, 2, 21);
    const after = ks([...sweep, ...hold(1, 40)]);
    expect(after[sweep.length - 1 + 30]).toBeLessThan(0.05);
  });

  it("starts still when valence comes back after none, however far it lands", () => {
    const back = ks([...hold(-0.9, 20), null, null, null, ...hold(0.9, 20)]);
    expect(Math.max(...back)).toBe(0);
  });
});
