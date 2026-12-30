import { expect, test } from "vite-plus/test";
import { playerText, touchingText } from "./wording.ts";

const videoId = "irc6creOFGs";

test("says how many are touching, and how many must", () => {
  expect(touchingText(7, 10, 80)).toBe("7 of 10 touching, needs 8");
});

test("says where the front's player is", () => {
  const at = { videoId, seconds: 65, duration: 3725 };
  expect(playerText({ status: "playing", ...at }, videoId)).toBe("Playing · 1:05 / 1:02:05");
});

test("a front still on the video before is loading", () => {
  const report = { status: "playing", videoId: "aaaaaaaaaaa", seconds: 5, duration: 60 } as const;
  expect(playerText(report, videoId)).toBe("Loading");
});
