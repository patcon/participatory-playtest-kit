/**
 * Notes of one pentatonic scale (D major), so phones that sound together by chance are always in tune.
 * High enough for a phone's small speaker, and for ears to tell where they come from.
 */
export const CHIME_NOTES = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95].map(hzOf);
export const GLASS_NOTES = [69, 71, 74, 76, 78, 81, 83, 86].map(hzOf);

/** Lower and softer than the chimes, for the front's speakers. */
export const LINK_NOTES = [62, 64, 66, 69, 71, 74, 76, 78].map(hzOf);

/** A MIDI note's frequency. */
function hzOf(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function pick<T>(items: ReadonlyArray<T>, random = Math.random): T {
  return items[Math.floor(random() * items.length)];
}

/** Anywhere from `least` to `most`. */
export const between = (least: number, most: number, random = Math.random) =>
  least + (most - least) * random();

/** The seconds between strikes: about `edge` at the circle's rim, down to `centre` at its middle. */
export interface Pace {
  edge: number;
  centre: number;
}

/** The wait before the next strike: half to one and a half times the pace, so no beat forms. */
export function gapS({ edge, centre }: Pace, level: number, random = Math.random): number {
  return (edge + (centre - edge) * level) * between(0.5, 1.5, random);
}

/** How loud a strike is. Never too faint to hear, as it can start just as the circle arrives. */
export const strikeGain = (level: number) => 0.3 + 0.7 * level ** 2;
