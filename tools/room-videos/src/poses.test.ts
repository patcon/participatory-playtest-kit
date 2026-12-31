import { describe, expect, it } from "vite-plus/test";
import { detected } from "../../../packages/features/valence/src/remote/lib/valence.ts";
import { PLACES } from "./audience.ts";
import { poseOf, upIn } from "./poses.ts";

const SWAYS = [0, 0.2, 0.4, 0.6, 0.8];

/** What the app reads from every phone held for flipping and rolled this far, at moments all through a sway. */
const readings = (roll: number) =>
  [...PLACES.keys()].flatMap((id) =>
    SWAYS.map((sway) => {
      const up = upIn(poseOf(id, { sway, lowered: 1, flip: { roll, held: 1 } }));
      return detected("flip", up)!;
    }),
  );

describe("a phone held for flipping", () => {
  it("reads near +1 face up, in every seat", () => {
    expect(Math.min(...readings(0))).toBeGreaterThan(0.9);
  });

  it("reads near 0 on its edge, in every seat", () => {
    expect(Math.max(...readings(Math.PI / 2).map(Math.abs))).toBeLessThan(0.05);
  });

  it("reads near -1 face down, in every seat", () => {
    expect(Math.max(...readings(Math.PI))).toBeLessThan(-0.9);
  });

  it("is where the other films hold it until it's held for flipping", () => {
    for (const id of PLACES.keys()) {
      const stance = { sway: 0.3, lowered: 0.5 };
      const scanning = poseOf(id, { ...stance, flip: { roll: 2, held: 0 } });
      const { position, turn } = poseOf(id, stance);
      expect(scanning.position.distanceTo(position)).toBeCloseTo(0);
      expect(scanning.turn.angleTo(turn)).toBeCloseTo(0);
    }
  });
});
