import { describe, expect, it } from "vite-plus/test";
import { ROOMS } from "../src/simulation/index.ts";
import type { RoomName } from "../src/simulation/index.ts";
import { accuracyOf, linkedRoom } from "./accuracy.ts";

/** How far off people may be drawn, in chairs' widths, on average over many such rooms: a little over what they are. */
const MOST_OFF: Record<RoomName, ReadonlyArray<readonly [empty: number, chairs: number]>> = {
  theatre: [
    [0, 0.01],
    [0.1, 0.35],
    [0.25, 0.55],
    [0.4, 0.75],
  ],
  staggered: [
    [0, 0.45],
    [0.1, 0.5],
    [0.25, 0.6],
    [0.4, 0.7],
  ],
  loose: [
    [0, 0.5],
    [0.1, 0.65],
    [0.25, 0.85],
    [0.4, 1],
  ],
};

/** A case maps 30 rooms: about a second alone, and several times that while every package's tests run at once. */
const THIRTY_ROOMS_TIMEOUT_MS = 30_000;

describe("the map of a room where each enters one in front and one on their right", () => {
  for (const [name, bounds] of Object.entries(MOST_OFF)) {
    for (const [empty, chairs] of bounds) {
      it(
        `has nearly everyone near their chair: ${name}, ${empty * 100}% empty`,
        { timeout: THIRTY_ROOMS_TIMEOUT_MS },
        () => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion
          const { layout, rows, cols } = ROOMS[name as RoomName];
          const rooms = Array.from({ length: 30 }, (_, seed) =>
            accuracyOf(linkedRoom({ layout, rows, cols, empty, seed })),
          );
          const average = (of: (room: (typeof rooms)[number]) => number) =>
            rooms.reduce((sum, room) => sum + of(room), 0) / rooms.length;
          expect(average(({ mapped }) => mapped)).toBeGreaterThan(0.95);
          expect(average(({ bunched }) => bunched)).toBeLessThan(0.04);
          expect(average(({ chairsOff }) => chairsOff)).toBeLessThan(chairs);
        },
      );
    }
  }
});
