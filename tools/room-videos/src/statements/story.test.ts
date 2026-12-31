import { describe, expect, it, vi } from "vite-plus/test";
import { Matrix4, Vector3 } from "three";
import { OBB } from "three/addons/math/OBB.js";
import { createActivityTracker } from "../../../../packages/features/valence/src/remote/lib/activity.ts";
import { PEOPLE } from "../audience.ts";
import { poseOf, scaleOf, upIn } from "../poses.ts";
import { ASKED, splitOf } from "./answers.ts";
import type { Answer } from "./answers.ts";

// Only the code on the front is drawn with one.
vi.stubGlobal("Path2D", class {});
const { SECONDS, STATEMENTS, TICKS_PER_SECOND, rowsAt, storyAt } = await import("./story.ts");

/** What a valence says: a pass is held about on edge, and a side well clear of it. */
function answerOf(valence: number | null): Answer | "unclear" {
  if (valence === null) {
    return "unclear";
  }
  if (Math.abs(valence) < 0.15) {
    return "pass";
  }
  if (Math.abs(valence) < 0.3) {
    return "unclear";
  }
  return valence > 0 ? "agree" : "disagree";
}

const heldAt = (now: number) =>
  new Map(rowsAt(Math.round(now * TICKS_PER_SECOND)).map(({ id, v }) => [id, answerOf(v)]));

describe("the room's answers", () => {
  it("share 30 people out as the votes were", () => {
    expect(ASKED.map(({ split }) => [split.agree, split.disagree, split.pass])).toEqual([
      [23, 5, 2],
      [14, 10, 6],
      [21, 5, 4],
      [8, 19, 3],
    ]);
  });

  it("give whoever's left over to the answers cut off the most", () => {
    expect(splitOf({ agree: 1, disagree: 1, pass: 1 }, 4)).toEqual({
      agree: 2,
      disagree: 1,
      pass: 1,
    });
  });

  it("are what the phones read at each capture", () => {
    for (const [i, { captured }] of STATEMENTS.entries()) {
      expect(heldAt(captured)).toEqual(
        new Map([...heldAt(captured).keys()].map((id) => [id, ASKED[i].answers.get(id)!])),
      );
      expect(heldAt(captured).size).toBe(PEOPLE.length);
    }
  });

  it("don't change once they've settled", () => {
    for (const { captured } of STATEMENTS) {
      for (let before = 0; before < 0.7; before += 0.1) {
        expect(heldAt(captured - before)).toEqual(heldAt(captured));
      }
    }
  });
});

describe("a phone that's held still", () => {
  it("never looks put down to the app", () => {
    for (const { id } of PEOPLE) {
      const tracker = createActivityTracker();
      const from = STATEMENTS[0].captured - 6;
      tracker.poke(from * 1000);
      for (let now = from; now < SECONDS; now += 0.1) {
        const { sway, lowered, phoneOf } = storyAt(now);
        const { flip } = phoneOf(id);
        tracker.tilt(upIn(poseOf(id, { sway, lowered, flip })), now * 1000);
        expect(tracker.at(now * 1000)).toBe("active");
      }
    }
  });
});

/** Half a phone's sides, in its own axes. */
const HALF_SIZE = new Vector3(0.0383, 0.0783, 0.0045);

describe("the crowd's phones", () => {
  it("never pass through each other", () => {
    const touching = new Set<string>();
    for (let now = 0; now < SECONDS; now += 0.05) {
      const { sway, lowered, phoneOf } = storyAt(now);
      const boxes = PEOPLE.map(({ id }) => {
        const { position, turn } = poseOf(id, { sway, lowered, flip: phoneOf(id).flip });
        const size = HALF_SIZE.clone().multiplyScalar(scaleOf(id));
        const box = new OBB(new Vector3(), size);
        return {
          id,
          box: box.applyMatrix4(new Matrix4().compose(position, turn, new Vector3(1, 1, 1))),
        };
      });
      for (const [i, { id, box }] of boxes.entries()) {
        for (const other of boxes.slice(i + 1)) {
          if (box.intersectsOBB(other.box)) {
            touching.add(`${id} and ${other.id}`);
          }
        }
      }
    }
    expect([...touching]).toEqual([]);
  });
});
