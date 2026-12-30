import { expect, test } from "vite-plus/test";
import { playerNotice, touchingText } from "./wording.ts";

const videoId = "irc6creOFGs";

test("says how many are touching, and how many must", () => {
  expect(touchingText(7, 10, 80)).toBe("7 of 10 touching, needs 8");
});

test("a front is only remarked on when it isn't simply playing or paused", () => {
  const at = { videoId, seconds: 65, duration: 3725 };
  expect(playerNotice({ status: "playing", ...at }, videoId)).toBeNull();
  expect(playerNotice({ status: "paused", ...at }, videoId)).toBeNull();
  expect(playerNotice({ status: "blocked", ...at }, videoId)).toMatch(/needs a click/);
  expect(playerNotice({ status: "failed", videoId }, videoId)).toMatch(/won’t play/);
});

test("a front still on the video before is loading", () => {
  const report = { status: "playing", videoId: "aaaaaaaaaaa", seconds: 5, duration: 60 } as const;
  expect(playerNotice(report, videoId)).toBe("Loading");
});
