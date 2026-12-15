import { describe, expect, it } from "vite-plus/test";
import { seededRng } from "../src/matching/rng.ts";
import { AVATAR_STYLES, avatarAssigner } from "../src/cues/avatar/avatarCue.ts";

const assignAvatars = avatarAssigner(AVATAR_STYLES);

describe("avatarAssigner", () => {
  it("gives every group a different avatar, however many groups there are", () => {
    const avatars = assignAvatars(50, seededRng(1));
    expect(new Set(avatars.map((a) => `${a.style}/${a.seed}`)).size).toBe(50);
  });

  it("sticks to one style when given one", () => {
    const styles = new Set(avatarAssigner(["shapes"])(10, seededRng(1)).map((a) => a.style));
    expect(styles).toEqual(new Set(["shapes"]));
  });

  it("alternates styles, so neighbouring groups look different", () => {
    const [first, second] = assignAvatars(2, seededRng(1));
    expect(first?.style).not.toBe(second?.style);
  });

  it("can start on any style, so a one-group round is not always the same one", () => {
    const styles = new Set(
      Array.from({ length: 20 }, (_, seed) => assignAvatars(1, seededRng(seed))[0]?.style),
    );
    expect(styles.size).toBe(AVATAR_STYLES.length);
  });

  it("gives different seeds in different rounds", () => {
    expect(assignAvatars(1, seededRng(1))).not.toEqual(assignAvatars(1, seededRng(2)));
  });
});
