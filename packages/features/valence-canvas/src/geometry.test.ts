import { describe, expect, it } from "vite-plus/test";
import { snapPoint } from "@workspace/touch-canvas";
import {
  CORNERS,
  cornerAt,
  createValenceReader,
  pointFor,
  valenceAt,
  wordFor,
} from "./geometry.ts";

describe("valenceAt", () => {
  it("is +1, −1 and 0 at the corners, and stays there past them", () => {
    expect(valenceAt(CORNERS.positive)).toBeCloseTo(1);
    expect(valenceAt(CORNERS.negative)).toBeCloseTo(-1);
    expect(valenceAt(CORNERS.neutral)).toBeCloseTo(0);
    expect(valenceAt({ x: 1, y: 0 })).toBe(1);
    expect(valenceAt({ x: 0, y: 1 })).toBe(-1);
  });

  it("is halfway along each side of the neutral corner at ±0.5", () => {
    expect(valenceAt({ x: 0.95, y: 0.5 })).toBeCloseTo(0.5);
    expect(valenceAt({ x: 0.5, y: 0.95 })).toBeCloseTo(-0.5);
  });
});

describe("cornerAt", () => {
  it("is the corner a point is nearest", () => {
    expect(cornerAt({ x: 0.9, y: 0.1 })).toBe("positive");
    expect(cornerAt({ x: 0.1, y: 0.9 })).toBe("negative");
    expect(cornerAt({ x: 0.9, y: 0.9 })).toBe("neutral");
  });
});

describe("pointFor", () => {
  it("gives points on the canvas with the valence asked for, wherever along the line", () => {
    for (const valence of [-1, -0.6, 0, 0.25, 1]) {
      for (const along of [0, 0.5, 1]) {
        const point = pointFor(valence, along);
        expect(valenceAt(point)).toBeCloseTo(valence);
        expect(snapPoint(point).x).toBeCloseTo(point.x, 2);
        expect(snapPoint(point).y).toBeCloseTo(point.y, 2);
      }
    }
  });
});

/** What one finger sends at each place it goes, at `levels`. */
const sent = (levels: number, places: ReadonlyArray<readonly [number, number]>) => {
  const read = createValenceReader(levels);
  return places.map(([x, y]) => read({ x, y }));
};

describe("createValenceReader", () => {
  it("at three levels, counts a finger as the word it's nearest, wherever it came from", () => {
    // From pass, a little over halfway to either word.
    expect(
      sent(3, [
        [0.95, 0.95],
        [0.95, 0.45],
        [0.95, 0.95],
        [0.45, 0.95],
      ]),
    ).toEqual([0, 1, 0, -1]);
    // Straight from disagree to agree, just past the middle and back.
    expect(
      sent(3, [
        [0.2, 0.8],
        [0.45, 0.55],
        [0.55, 0.45],
        [0.45, 0.55],
      ]),
    ).toEqual([-1, -1, 1, -1]);
    // Pulled from there towards pass.
    expect(
      sent(3, [
        [0.4, 0.6],
        [0.75, 0.75],
      ]),
    ).toEqual([-1, 0]);
  });

  it("holds a word until another is clearly nearer, so a finger between two doesn't flicker", () => {
    expect(
      sent(3, [
        [0.45, 0.55],
        [0.51, 0.49],
        [0.49, 0.51],
        [0.51, 0.49],
      ]),
    ).toEqual([-1, -1, -1, -1]);
  });

  it("at two levels, splits the canvas between the ends, pass's corner too", () => {
    expect(
      sent(2, [
        [0.9, 0.7],
        [0.7, 0.9],
      ]),
    ).toEqual([1, -1]);
  });

  it("at finer levels, snaps the place's valence", () => {
    expect(sent(5, [[0.95, 0.5]])).toEqual([0.5]);
  });

  it("has none for a lifted finger, and starts afresh after it", () => {
    const read = createValenceReader(3);
    read({ x: 0.45, y: 0.55 });
    expect(read(null)).toBe(null);
    expect(read({ x: 0.51, y: 0.49 })).toBe(1);
  });
});

describe("wordFor", () => {
  it("is the word a finger counts as at a level a word, and the nearest at finer ones", () => {
    const held = { x: 0.51, y: 0.49 };
    expect(wordFor(held, -1, 3)).toBe("negative");
    expect(wordFor(held, 0.02, 201)).toBe("positive");
    expect(wordFor(null, null, 3)).toBe(null);
  });
});
