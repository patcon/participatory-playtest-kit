import { seeded } from "../audience.ts";
import type { Point } from "../thumb-arc.ts";

/** Where a thumb was at one time, in seconds from the start, or that it was up. */
export type Sample = { at: number } & (Point | { up: true });

/** What's kept of one go at an ask. */
export interface Take {
  ask: string;
  /** Where in the video it began, if it was shown over it. */
  from?: number;
  seconds: number;
  samples: ReadonlyArray<Sample>;
}

/** Where a take's thumb is `at` seconds into it, or null while it's up. */
export function placeIn({ samples }: Take, at: number): Point | null {
  const i = samples.findLastIndex((sample) => sample.at <= at);
  const [a, b] = [samples[i], samples[i + 1]];
  if (!a || "up" in a) {
    return null;
  }
  if (!b || "up" in b) {
    return { x: a.x, y: a.y };
  }
  const along = (at - a.at) / (b.at - a.at);
  return { x: a.x + (b.x - a.x) * along, y: a.y + (b.y - a.y) * along };
}

const random = seeded(23);
const between = (least: number, most: number) => least + random() * (most - least);

/** How each of the others differs from the one who's shown: how late they are, and how far off, in and out of a crowd. */
const OTHERS = Array.from({ length: 27 }, () => {
  const [turn, far] = [between(0, 2 * Math.PI), Math.sqrt(random())];
  return { late: between(0, 1.4), x: 0.2 * far * Math.cos(turn), y: 0.16 * far * Math.sin(turn) };
});

const onScreen = (part: number) => Math.max(0.03, Math.min(0.97, part));

/** Everyone else, if the take is where the middle of them goes. */
export function crowdIn(take: Take, at: number): ReadonlyArray<Point> {
  return OTHERS.flatMap(({ late, x, y }) => {
    const place = placeIn(take, Math.max(take.samples[0]?.at ?? 0, at - late));
    return place ? [{ x: onScreen(place.x + x), y: onScreen(place.y + y) }] : [];
  });
}
