import { describe, expect, it } from "vite-plus/test";
import { chordPoints, getPhases } from "../src/layout.ts";
import type { Morph } from "../src/layout.ts";

/** Values from v4.0's own `getPhases` and `chordPoints` (`v4-0/web/src/components/ChordViz.tsx`), run once. */
const PHASES: Array<[number, boolean, { p1: number; p2: number }]> = [
  [0, true, { p1: 0, p2: 0 }],
  [0, false, { p2: 0, p1: 0 }],
  [0.2, true, { p1: 0.32000000000000006, p2: 0 }],
  [0.2, false, { p2: 0, p1: 0.31999999999999984 }],
  [0.5, true, { p1: 1, p2: 0 }],
  [0.5, false, { p2: 0, p1: 1 }],
  [0.75, true, { p1: 1, p2: 0.5 }],
  [0.75, false, { p2: 0.5, p1: 1 }],
  [1, true, { p1: 1, p2: 1 }],
  [1, false, { p2: 1, p1: 1 }],
];

const POINTS: Array<[number, number, number, Morph, Array<number>]> = [
  [
    0,
    1,
    0.5,
    { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [240, 240, 239.99999999999997, 150],
  ],
  [2, 5, -0.7, { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 }, [240, 240, 240, 366]],
  [3.5, 8, 1, { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 }, [240, 240, 239.99999999999997, 60]],
  [
    7,
    20,
    0.25,
    { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [240, 240, 222.77924554357094, 198.4254210369921],
  ],
  [0, 1, 0.5, { p1: 1, p2: 1, pp1: 0, pp2: 0, lp1: 0, lp2: 0 }, [330, 240, 285, 240]],
  [
    2,
    5,
    -0.7,
    { p1: 1, p2: 1, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [267.8115294937453, 325.5950864665638, 287.27960013936695, 385.5116469931585],
  ],
  [
    3.5,
    8,
    1,
    { p1: 1, p2: 1, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [257.55812898145155, 328.27067523629074, 240, 240],
  ],
  [
    7,
    20,
    0.25,
    { p1: 1, p2: 1, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [308.43653690400276, 298.45032434971654, 291.3274026780021, 283.8377432622874],
  ],
  [
    0,
    1,
    0.5,
    { p1: 0.6799999999999999, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [240, 301.2, 240, 241.8],
  ],
  [
    2,
    5,
    -0.7,
    { p1: 0.6799999999999999, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [240, 301.2, 240, 384.36],
  ],
  [
    3.5,
    8,
    1,
    { p1: 0.6799999999999999, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [240, 301.2, 240, 182.39999999999998],
  ],
  [
    7,
    20,
    0.25,
    { p1: 0.6799999999999999, p2: 0, pp1: 0, pp2: 0, lp1: 0, lp2: 0 },
    [263.42022606074346, 296.54142738969074, 252.0545281195003, 269.10220527410553],
  ],
  [0, 1, 0.5, { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 1, lp2: 1 }, [240, 240, 240, 150]],
  [2, 5, -0.7, { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 1, lp2: 1 }, [240, 240, 240, 366]],
  [3.5, 8, 1, { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 1, lp2: 1 }, [240, 240, 240, 60]],
  [7, 20, 0.25, { p1: 0, p2: 0, pp1: 0, pp2: 0, lp1: 1, lp2: 1 }, [240, 240, 240, 195]],
  [0, 1, 0.5, { p1: 0, p2: 0, pp1: 1, pp2: 1, lp1: 0.4, lp2: 0.4 }, [240, 240, 240, 150]],
  [2, 5, -0.7, { p1: 0, p2: 0, pp1: 1, pp2: 1, lp1: 0.4, lp2: 0.4 }, [240, 240, 240, 366]],
  [3.5, 8, 1, { p1: 0, p2: 0, pp1: 1, pp2: 1, lp1: 0.4, lp2: 0.4 }, [240, 240, 240, 60]],
  [
    7,
    20,
    0.25,
    { p1: 0, p2: 0, pp1: 1, pp2: 1, lp1: 0.4, lp2: 0.4 },
    [211.57894736842107, 240, 211.57894736842107, 195],
  ],
];

describe("the morph's layout", () => {
  it.each(PHASES)("getPhases(%f, %s) is v4.0's", (mt, toRadial, expected) => {
    const phases = getPhases(mt, toRadial);
    expect(phases.p1).toBeCloseTo(expected.p1, 12);
    expect(phases.p2).toBeCloseTo(expected.p2, 12);
  });

  it.each(POINTS)("chordPoints(%f, %i, %f) is v4.0's", (i, n, v, morph, expected) => {
    const out = new Float64Array(4);
    chordPoints(i, n, v, morph, out);
    expected.forEach((value, k) => expect(out[k]).toBeCloseTo(value, 9));
  });
});
