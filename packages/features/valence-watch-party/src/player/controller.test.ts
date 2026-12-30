import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { createController } from "./controller.ts";
import type { Controller, Wanted } from "./controller.ts";
import { fakeYouTube } from "./fakeYouTube.ts";
import type { PlayerReport } from "./report.ts";

const FILM = "aaaaaaaaaaa";
const OTHER = "bbbbbbbbbbb";
const MISSING = "ccccccccccc";

let open: Array<Controller> = [];
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const controller of open) {
    controller.dispose();
  }
  open = [];
  vi.useRealTimers();
});

const wait = (ms: number) => vi.advanceTimersByTime(ms);

/** A front with FILM, 100 s long, loaded and still, unless told otherwise. */
function front({
  clicked = true,
  startAt = 0,
  ...first
}: { clicked?: boolean; startAt?: number } & Partial<Wanted> = {}) {
  const youtube = fakeYouTube({ [FILM]: 100, [OTHER]: 50 });
  const reports: Array<PlayerReport> = [];
  let wanted: Wanted = {
    videoId: FILM,
    jumped: 0,
    captions: false,
    speed: 1,
    playing: false,
    ...first,
  };
  const controller = createController({
    wanted,
    startAt,
    onReport: (report) => reports.push(report),
  });
  open.push(controller);
  if (clicked) {
    youtube.clickPage();
  }
  youtube.load(controller.events);
  wait(100);
  return {
    youtube,
    reports,
    start: controller.start,
    want: (change: Partial<Wanted>) => {
      wanted = { ...wanted, ...change };
      controller.follow(wanted);
    },
    /** What it last reported. */
    get now() {
      return reports.at(-1);
    },
  };
}

test("loads still, plays and pauses as wanted, and reports each second", () => {
  const screen = front();
  expect(screen.reports).toEqual([
    { status: "loading", videoId: FILM },
    { status: "cued", videoId: FILM, seconds: 0, duration: 100 },
  ]);
  screen.want({ playing: true });
  wait(5500);
  expect(screen.now).toEqual({ status: "playing", videoId: FILM, seconds: 5, duration: 100 });
  const seconds = screen.reports.flatMap((r) => (r.status === "playing" ? [r.seconds] : []));
  expect(seconds).toEqual([0, 1, 2, 3, 4, 5]);
  screen.want({ playing: false });
  wait(2000);
  expect(screen.youtube.state).toBe("paused");
  expect(screen.now).toMatchObject({ status: "paused", seconds: 5 });
});

test("a blocked player says so, isn't asked again and again, and starts on a click", () => {
  const screen = front({ clicked: false, playing: true });
  wait(5000);
  expect(screen.now).toMatchObject({ status: "blocked", seconds: 0 });
  expect(screen.youtube.plays).toBe(1);
  screen.youtube.clickPage();
  screen.start();
  wait(3000);
  expect(screen.youtube.state).toBe("playing");
  expect(screen.now).toMatchObject({ status: "playing", seconds: 2 });
});

test("a click while nothing should play only clears the block", () => {
  const screen = front({ clicked: false, playing: true });
  screen.want({ playing: false });
  screen.youtube.clickPage();
  screen.start();
  wait(1000);
  expect(screen.now).toMatchObject({ status: "cued" });
  screen.want({ playing: true });
  wait(1000);
  expect(screen.youtube.state).toBe("playing");
});

test("two quick jumps while paused both count, and it stays paused", () => {
  const screen = front({ playing: true });
  wait(20_000);
  screen.want({ playing: false });
  wait(500);
  screen.want({ jumped: 10 });
  screen.want({ jumped: 20 });
  wait(2000);
  expect(screen.youtube.state).toBe("paused");
  expect(screen.youtube.at).toBeCloseTo(40, 0);
  const { seconds } = { seconds: 0, ...screen.now };
  expect(seconds).toBe(Math.floor(screen.youtube.at));
  screen.want({ playing: true });
  wait(3000);
  expect(screen.youtube.at).toBeCloseTo(43, 0);
});

test("two quick jumps while playing both count", () => {
  const screen = front({ playing: true });
  wait(20_000);
  screen.want({ jumped: 10 });
  wait(5);
  screen.want({ jumped: 20 });
  wait(2000);
  expect(screen.youtube.state).toBe("playing");
  expect(screen.youtube.at).toBeCloseTo(42, 0);
});

test("a jump before the first play doesn't start it, and it plays from there", () => {
  const screen = front();
  screen.want({ jumped: 30 });
  wait(1000);
  expect(screen.youtube.state).toBe("cued");
  expect(screen.now).toMatchObject({ status: "cued", seconds: 30 });
  screen.want({ playing: true });
  wait(2000);
  expect(screen.youtube.at).toBeCloseTo(32, 0);
});

test("jumps before the first play move the time at once, and never lose it", () => {
  const screen = front();
  const before = screen.reports.length;
  for (const jumped of [10, 20, 10]) {
    screen.want({ jumped });
    expect(screen.now).toEqual({ status: "cued", videoId: FILM, seconds: jumped, duration: 100 });
    wait(100);
  }
  expect(screen.reports).toHaveLength(before + 3);
});

test("a jump while the browser won't let it play is where a click starts it", () => {
  const screen = front({ clicked: false, playing: true });
  screen.want({ playing: false });
  screen.want({ jumped: 30 });
  expect(screen.now).toMatchObject({ status: "blocked", seconds: 30 });
  screen.want({ playing: true });
  wait(1000);
  expect(screen.now).toMatchObject({ status: "blocked", seconds: 30 });
  screen.youtube.clickPage();
  screen.start();
  wait(2000);
  expect(screen.youtube.at).toBeCloseTo(32, 0);
});

test("a jump to the end before the first play ends it, and one back plays from there", () => {
  const screen = front();
  screen.want({ jumped: 500 });
  expect(screen.now).toMatchObject({ status: "ended", seconds: 100 });
  screen.want({ jumped: 480, playing: true });
  wait(2000);
  expect(screen.youtube.at).toBeCloseTo(82, 0);
});

test("jumps stop at the start and at the end", () => {
  const screen = front({ playing: true });
  wait(5000);
  screen.want({ playing: false });
  screen.want({ jumped: -10 });
  expect(screen.youtube.at).toBe(0);
  screen.want({ jumped: 500 });
  expect(screen.youtube.at).toBe(100);
});

test("jumps from before it opened aren't made again", () => {
  const screen = front({ jumped: 70 });
  expect(screen.now).toMatchObject({ seconds: 0 });
  screen.want({ jumped: 80 });
  wait(100);
  expect(screen.now).toMatchObject({ seconds: 10 });
});

test("a click on the video is put back, either way", () => {
  const screen = front({ playing: true });
  wait(1000);
  screen.youtube.clickVideo();
  wait(100);
  expect(screen.youtube.state).toBe("playing");
  screen.want({ playing: false });
  screen.youtube.clickVideo();
  wait(100);
  expect(screen.youtube.state).toBe("paused");
});

test("after the end it holds still until a jump back", () => {
  const screen = front({ playing: true });
  wait(105_000);
  expect(screen.now).toMatchObject({ status: "ended", seconds: 100 });
  const { plays } = screen.youtube;
  screen.want({ playing: false });
  screen.want({ playing: true, jumped: 10 });
  wait(5000);
  expect(screen.youtube.state).toBe("ended");
  expect(screen.youtube.plays).toBe(plays);
  screen.want({ jumped: 0 });
  wait(2000);
  expect(screen.youtube.state).toBe("playing");
  expect(screen.youtube.at).toBeCloseTo(92, 0);
});

test("a jump back from the end while paused stays still", () => {
  const screen = front({ playing: true });
  wait(105_000);
  screen.want({ playing: false });
  screen.want({ jumped: -10 });
  wait(1000);
  expect(screen.now).toMatchObject({ status: "cued", seconds: 90 });
});

test("a video that won't play fails, and isn't tried again; another one plays", () => {
  const screen = front({ videoId: MISSING, playing: true });
  wait(1000);
  expect(screen.now).toEqual({ status: "failed", videoId: MISSING });
  const { plays } = screen.youtube;
  screen.want({ playing: false });
  screen.want({ playing: true, jumped: 10 });
  wait(1000);
  expect(screen.youtube.plays).toBe(plays);
  expect(screen.now).toEqual({ status: "failed", videoId: MISSING });
  screen.want({ videoId: OTHER });
  wait(2000);
  expect(screen.youtube.videoId).toBe(OTHER);
  expect(screen.now).toMatchObject({ status: "playing", videoId: OTHER, seconds: 1 });
});

test("a player that breaks down carries on from where it was, however often", () => {
  const screen = front({ playing: true });
  wait(20_000);
  for (const at of [23, 26]) {
    screen.youtube.breakDown();
    expect(screen.now).toMatchObject({ status: "loading" });
    wait(4500);
    expect(screen.youtube.state).toBe("playing");
    expect(Math.abs(screen.youtube.at - at)).toBeLessThan(2);
  }
});

test("a player that breaks down over a jump, or while paused, keeps its place", () => {
  const screen = front({ playing: true });
  wait(20_500);
  screen.want({ jumped: 20 });
  screen.youtube.breakDown();
  screen.want({ playing: false });
  wait(3000);
  expect(screen.now).toMatchObject({ status: "cued", seconds: 40 });
  screen.want({ jumped: 30 });
  screen.youtube.breakDown();
  wait(3000);
  expect(screen.now).toMatchObject({ status: "cued", seconds: 50 });
});

test("captions stay off through pauses and jumps, until they're turned on, and off again", () => {
  const screen = front({ playing: true });
  wait(2000);
  expect(screen.youtube.captions).toBe(false);
  screen.want({ playing: false });
  wait(500);
  screen.want({ playing: true, jumped: 10 });
  wait(2000);
  expect(screen.youtube.captions).toBe(false);
  screen.want({ captions: true });
  expect(screen.youtube.captions).toBe(true);
  screen.want({ jumped: 20 });
  wait(2000);
  expect(screen.youtube.captions).toBe(true);
  screen.want({ captions: false });
  expect(screen.youtube.captions).toBe(false);
});

test("the speed changes as it plays, and lasts through a jump and into the next video", () => {
  const screen = front({ playing: true });
  wait(10_000);
  screen.want({ speed: 2 });
  wait(10_000);
  expect(screen.youtube.at).toBeCloseTo(30, 0);
  screen.want({ jumped: 10 });
  wait(5000);
  expect(screen.youtube.at).toBeCloseTo(50, 0);
  screen.want({ videoId: OTHER });
  wait(5000);
  expect(screen.youtube.speed).toBe(2);
  expect(screen.youtube.at).toBeCloseTo(10, 0);
  screen.want({ speed: 1 });
  wait(5000);
  expect(screen.youtube.at).toBeCloseTo(15, 0);
});

test("a new video starts from its beginning, playing or still as the last was", () => {
  const screen = front({ playing: true });
  wait(20_000);
  screen.want({ videoId: OTHER });
  wait(2000);
  expect(screen.now).toEqual({ status: "playing", videoId: OTHER, seconds: 1, duration: 50 });
  screen.want({ playing: false });
  screen.want({ videoId: FILM });
  wait(1000);
  expect(screen.now).toEqual({ status: "cued", videoId: FILM, seconds: 0, duration: 100 });
});

test("a reload carries on from where it was, and one after the end doesn't start over", () => {
  const screen = front({ startAt: 42, playing: true });
  wait(1000);
  expect(screen.youtube.at).toBeCloseTo(43, 0);
  const ended = front({ startAt: 100, playing: true });
  wait(1000);
  expect(ended.now).toMatchObject({ status: "ended", seconds: 100 });
  expect(ended.youtube.plays).toBe(0);
});

test("what's wanted before the player has loaded is done once it has", () => {
  const youtube = fakeYouTube({ [FILM]: 100, [OTHER]: 50 });
  youtube.clickPage();
  const controller = createController({
    wanted: { videoId: FILM, jumped: 0, captions: false, speed: 1, playing: false },
    startAt: 0,
    onReport: () => {},
  });
  open.push(controller);
  controller.follow({ videoId: OTHER, jumped: 0, captions: false, speed: 1, playing: true });
  controller.follow({ videoId: OTHER, jumped: 10, captions: false, speed: 1, playing: true });
  youtube.load(controller.events);
  wait(1000);
  expect(youtube.videoId).toBe(OTHER);
  expect(youtube.at).toBeCloseTo(11, 0);
});
